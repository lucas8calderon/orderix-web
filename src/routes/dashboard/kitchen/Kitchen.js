import { PageHeader } from '../../../commons/components/PageHeader';
import React, { useState, useEffect, useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import {
    Box,
    Typography,
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Snackbar,
    Alert,
    FormControl,
    Select,
    MenuItem,
    FormControlLabel,
    Switch,
    ToggleButton,
    ToggleButtonGroup
} from '@mui/material';
import { Refresh as RefreshIcon, Tv as TvIcon } from '@mui/icons-material';
import { PATHS } from '../../../services/accessControl';
import { DragDropContext, Droppable } from 'react-beautiful-dnd';
import './Kitchen.css';
import {
    cancelKitchenOrder,
    getKitchenOrders,
    getKitchenSettings,
    KDS_CARD_DISPLAY_MODES,
    updateKitchenOrderStatus,
} from './kitchenService';
import { clearKitchenFocusId, FOCUS_NEW_ORDER_EVENT, peekKitchenFocusId } from '../newOrderAlert/openNewOrderDestination';
import { canFinalizeDeliveryOrder, mapKitchenOrder, sortKitchenOrdersNewestFirst } from './kitchenOrderMap';
import {
    connectErrorMessage,
    ifoodActionForKitchenStatus,
    postIfoodOrderAction,
    syncFeedback,
} from '../../../services/ifoodConnect';
import { postFood99OrderAction } from '../../../services/food99Connect';
import { postKeetaOrderAction } from '../../../services/keetaConnect';

import { useOrderClock } from './hooks/useOrderClock';
import { playSlaDeadlineBeep } from '../newOrderAlert/orderAlertSound';
import {
    collectNewSlaAlerts,
    orderNow,
    rememberServerDate,
    resolveSlaColumnOrder,
    seedSlaAlerts,
} from '../../../services/orderSla';
import {
    SALES_CHANNEL_FILTERS,
} from '../../../services/salesChannel';
import {
    applyKitchenFilterClick,
    createKitchenFilterState,
    filterKitchenOrders,
    kitchenFilterSelection,
} from './kitchenFilters';
import { KitchenOrderCard } from './components/KitchenOrderCard';
import { KitchenOrderDialog } from './components/KitchenOrderDialog';
import { matchesScheduleFilter, ScheduleFilter, upcomingLast } from '../encomendas/ScheduleFilter';
import {
    DEFAULT_KITCHEN_PERIOD,
    isKitchenPeriod,
    isWithinKitchenPeriod,
    KITCHEN_PERIODS,
} from './utils/kitchenPeriod';
import { reconcileKitchenOrders } from './utils/kitchenReconcile';
import { startAdaptivePoll } from '../../../services/storeSyncSocket';

const MARKETPLACE_NAMES = { ifood: 'iFood', food99: '99Food', keeta: 'Keeta' };
const MARKETPLACE_ACTIONS = {
    ifood: postIfoodOrderAction,
    food99: postFood99OrderAction,
    keeta: postKeetaOrderAction,
};

const KITCHEN_FILTERS = [
    ...SALES_CHANNEL_FILTERS,
    { id: 'atrasados', label: 'Atrasados' },
];

const UI_TO_KITCHEN = {
    novo: 'NEW',
    em_producao: 'IN_PREPARATION',
    feito: 'READY',
    entregue: 'DELIVERED',
    finalizado: 'FINALIZED',
};

const STATUS_LABELS = {
    novo: 'Novo',
    em_producao: 'Em Produção',
    feito: 'Feito',
    entregue: 'Entregue',
    finalizado: 'Finalizado',
};

const KITCHEN_COLUMNS = [
    { key: 'novo', title: STATUS_LABELS.novo },
    { key: 'em_producao', title: STATUS_LABELS.em_producao },
    { key: 'feito', title: STATUS_LABELS.feito },
    { key: 'entregue', title: STATUS_LABELS.entregue },
    { key: 'finalizado', title: STATUS_LABELS.finalizado },
];

const SHOW_FINALIZED_KEY = 'kitchen.showFinalizedColumn';
const PERIOD_KEY = 'kitchen.period';
const POLL_MS = 12000;
const SETTINGS_REFRESH_MS = 60000;
const BOARD_MIN_HEIGHT = 420;

function readShowFinalizedPref() {
    try {
        return window.localStorage.getItem(SHOW_FINALIZED_KEY) === 'true';
    } catch (error) {
        return false;
    }
}

function readPeriodPref() {
    try {
        const stored = window.localStorage.getItem(PERIOD_KEY);
        return isKitchenPeriod(stored) ? stored : DEFAULT_KITCHEN_PERIOD;
    } catch (error) {
        return DEFAULT_KITCHEN_PERIOD;
    }
}

const STATUS_FLOW = ['novo', 'em_producao', 'feito', 'entregue'];

/** Entrega da loja pela 99Food: o último passo avisa a 99 de que o pedido foi entregue. */
function concludesOnFood99(order) {
    return order?.orderType === 'food99' && order.status === 'entregue' && order.deliveredBy === 'MERCHANT';
}

function nextStatusOf(order) {
    const status = order?.status;
    const index = STATUS_FLOW.indexOf(status);
    if (index >= 0 && index < STATUS_FLOW.length - 1) {
        return STATUS_FLOW[index + 1];
    }
    if (status === 'entregue' && (canFinalizeDeliveryOrder(order) || concludesOnFood99(order))) {
        return 'finalizado';
    }
    return null;
}

function canAdvanceOrder(order) {
    if (!order || order.status === 'finalizado') return false;
    if (order.status === 'entregue') return canFinalizeDeliveryOrder(order) || concludesOnFood99(order);
    return true;
}

/** Altura útil do quadro: do topo das colunas até o fim da janela. */
function useBoardHeight(boardRef, deps) {
    const [height, setHeight] = useState(null);
    useLayoutEffect(() => {
        const measure = () => {
            const node = boardRef.current;
            if (!node || typeof node.getBoundingClientRect !== 'function') return;
            const top = node.getBoundingClientRect().top + window.scrollY;
            const available = Math.floor(window.innerHeight - top - 16);
            setHeight(Math.max(BOARD_MIN_HEIGHT, available));
        };
        measure();
        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
    return height;
}

export function Kitchen({ initialFilter }) {
    const [orders, setOrders] = useState([]);
    const [loadError, setLoadError] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [selectedOrderId, setSelectedOrderId] = useState(null);
    const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });
    const [cancelTarget, setCancelTarget] = useState(null);
    const [cancelReason, setCancelReason] = useState('');
    const [cancelling, setCancelling] = useState(false);
    const [filterState, setFilterState] = useState(() => createKitchenFilterState(initialFilter));
    const [showFinalized, setShowFinalized] = useState(readShowFinalizedPref);
    const [period, setPeriod] = useState(readPeriodPref);
    const [scheduleFilter, setScheduleFilter] = useState('ALL');
    const [displayMode, setDisplayMode] = useState(KDS_CARD_DISPLAY_MODES.COMPACT);
    const [slaPrefs, setSlaPrefs] = useState({
        monitoring: true,
        border: true,
        sound: false,
        prioritize: false,
        pulse: false,
    });
    const [slaDragging, setSlaDragging] = useState(false);
    const slaMinute = useOrderClock();
    const groupedRef = useRef(null);
    const slaSeen = useRef(new Set());
    const slaSeeded = useRef(false);
    const [pulseOrderId, setPulseOrderId] = useState(null);
    const pendingFocusId = useRef(null);
    const ordersRef = useRef(orders);
    const periodRef = useRef(period);
    const inFlightStatus = useRef(new Map());
    const boardRef = useRef(null);

    ordersRef.current = orders;
    periodRef.current = period;

    useEffect(() => {
        if (initialFilter) {
            setFilterState(createKitchenFilterState(initialFilter));
        }
    }, [initialFilter]);

    const showToastMessage = useCallback((message, severity = 'success') => {
        setToast({ open: true, message, severity });
    }, []);

    const loadOrders = useCallback(() => {
        const requestedPeriod = periodRef.current;
        return getKitchenOrders({ period: requestedPeriod })
            .then((response) => {
                if (requestedPeriod !== periodRef.current) return false;
                rememberServerDate(response.headers?.date);
                const data = Array.isArray(response.data) ? response.data : [];
                const pending = inFlightStatus.current;
                const next = data.map((raw) => {
                    const mapped = mapKitchenOrder(raw);
                    const optimistic = pending.get(String(mapped.id));
                    return optimistic ? { ...mapped, status: optimistic } : mapped;
                });
                setOrders((prev) => reconcileKitchenOrders(prev, next));
                setLoadError(false);
                return true;
            })
            .catch(() => {
                setLoadError(true);
                return false;
            });
    }, []);

    const focusKitchenOrder = useCallback((orderId) => {
        if (orderId == null || orderId === '') return;
        const id = String(orderId);
        pendingFocusId.current = id;
        const node = document.getElementById(`kitchen-order-${id}`);
        if (!node) return;
        pendingFocusId.current = null;
        clearKitchenFocusId(id);
        if (typeof node.scrollIntoView === 'function') {
            node.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
        if (typeof node.focus === 'function') node.focus();
        setPulseOrderId(id);
    }, []);

    useEffect(() => {
        const queued = peekKitchenFocusId() || pendingFocusId.current;
        if (queued != null) focusKitchenOrder(queued);
    }, [orders, focusKitchenOrder]);

    useEffect(() => {
        const onFocus = (event) => {
            const id = event.detail?.orderId ?? peekKitchenFocusId();
            focusKitchenOrder(id);
            if (pendingFocusId.current != null) loadOrders();
        };
        window.addEventListener(FOCUS_NEW_ORDER_EVENT, onFocus);
        return () => window.removeEventListener(FOCUS_NEW_ORDER_EVENT, onFocus);
    }, [focusKitchenOrder, loadOrders]);

    useEffect(() => {
        if (!pulseOrderId) return undefined;
        const timer = window.setTimeout(() => setPulseOrderId(null), 2500);
        return () => window.clearTimeout(timer);
    }, [pulseOrderId]);

    // Recarrega a cada aviso do WebSocket /ws/sync (pedido novo, status, pagamento). Sem ele, poll
    // de 12 s como antes; com ele conectado, só uma conferência a cada 60 s.
    useEffect(() => {
        loadOrders();
        return startAdaptivePoll(loadOrders, { fastMs: POLL_MS });
    }, [loadOrders, period]);

    useEffect(() => {
        let active = true;
        const loadSettings = () => getKitchenSettings()
            .then((settings) => {
                if (!active) return;
                setDisplayMode(settings.cardDisplayMode);
                if (settings.sla) setSlaPrefs(settings.sla);
            })
            .catch(() => {});
        loadSettings();
        const timer = setInterval(loadSettings, SETTINGS_REFRESH_MS);
        return () => {
            active = false;
            clearInterval(timer);
        };
    }, []);

    const selectedFilters = kitchenFilterSelection(filterState);
    // Sem encomenda no quadro, o filtro some e a tela é a de sempre.
    const hasScheduled = orders.some((order) => order.scheduledFor);
    const activeScheduleFilter = hasScheduled ? scheduleFilter : 'ALL';

    const ordersByStatus = useMemo(() => {
        if (slaDragging && groupedRef.current) return groupedRef.current;
        const now = orderNow();
        const visible = filterKitchenOrders(orders, filterState, now)
            .filter((order) => isWithinKitchenPeriod(order, period, now))
            .filter((order) => matchesScheduleFilter(order, activeScheduleFilter, now));
        const grouped = {};
        KITCHEN_COLUMNS.forEach((column) => {
            const list = visible.filter((order) => order.status === column.key);
            const bySla = resolveSlaColumnOrder(list, now, { prioritize: slaPrefs.prioritize });
            grouped[column.key] = upcomingLast(bySla || sortKitchenOrdersNewestFirst(list), now);
        });
        groupedRef.current = grouped;
        return grouped;
    }, [orders, filterState, activeScheduleFilter, period, slaPrefs.prioritize, slaDragging, slaMinute]);

    useEffect(() => {
        if (!slaPrefs.sound) {
            slaSeeded.current = false;
            return undefined;
        }
        const now = orderNow();
        if (!slaSeeded.current) {
            slaSeen.current = seedSlaAlerts(orders, now);
            slaSeeded.current = true;
            return undefined;
        }
        const fresh = collectNewSlaAlerts(orders, now, slaSeen.current);
        if (!fresh.length) return undefined;
        fresh.forEach((id) => slaSeen.current.add(id));
        playSlaDeadlineBeep();
        return undefined;
    }, [orders, slaMinute, slaPrefs.sound]);

    const finalizedCount = ordersByStatus.finalizado.length;
    const showFinalizedColumn = showFinalized && finalizedCount > 0;
    // Lojas com aceite automático mandam tudo direto para Em Produção: sem pedido novo, a
    // coluna Novo some e as outras ganham espaço; volta sozinha quando chega um pedido.
    const showNewColumn = ordersByStatus.novo.length > 0;
    const columns = KITCHEN_COLUMNS.filter((column) => {
        if (column.key === 'finalizado') return showFinalizedColumn;
        if (column.key === 'novo') return showNewColumn;
        return true;
    });

    const boardHeight = useBoardHeight(boardRef, [loadError, showFinalized && finalizedCount === 0]);

    const handleShowFinalizedChange = (event) => {
        const checked = event.target.checked;
        setShowFinalized(checked);
        try {
            window.localStorage.setItem(SHOW_FINALIZED_KEY, String(checked));
        } catch (error) {
            // ignore storage errors
        }
    };

    const handlePeriodChange = (event) => {
        const next = event.target.value;
        if (!isKitchenPeriod(next)) return;
        setPeriod(next);
        try {
            window.localStorage.setItem(PERIOD_KEY, next);
        } catch (error) {
            // ignore storage errors
        }
    };

    const setOrderStatus = useCallback((orderId, status) => {
        setOrders((prev) => prev.map((order) => (
            String(order.id) === String(orderId) && order.status !== status ? { ...order, status } : order
        )));
    }, []);

    /**
     * Pedido de marketplace avança pela API do Connect (preparo, pronto, despacho). A confirmação
     * fica no atendimento; a entrega da plataforma não é despachada pela loja.
     */
    const persistMarketplace = useCallback((order, uiStatus, previousStatus) => {
        const name = MARKETPLACE_NAMES[order.orderType] || 'marketplace';
        const action = order.orderType === 'food99' && uiStatus === 'finalizado'
            ? 'conclude'
            : ifoodActionForKitchenStatus(uiStatus);
        const revert = (message, severity = 'info') => {
            if (previousStatus) setOrderStatus(order.id, previousStatus);
            showToastMessage(message, severity);
            loadOrders();
        };
        if (!action) {
            revert(`Pedidos ${name} avançam por preparo, pronto e despacho. A confirmação fica no atendimento.`);
            return;
        }
        if (action === 'dispatch' && order.deliveredBy && order.deliveredBy !== 'MERCHANT') {
            revert(`Aguardando a coleta. A entrega do ${name} não é despachada pela loja.`);
            return;
        }
        const post = MARKETPLACE_ACTIONS[order.orderType] || postIfoodOrderAction;
        const key = String(order.id);
        inFlightStatus.current.set(key, uiStatus);
        post(order.id, action)
            .then((response) => {
                const feedback = syncFeedback(response);
                showToastMessage(response?.message || feedback.label, feedback.severity);
            })
            .catch((error) => {
                if (previousStatus) setOrderStatus(order.id, previousStatus);
                showToastMessage(connectErrorMessage(error, `Não foi possível atualizar o pedido ${name}.`), 'error');
            })
            .finally(() => {
                inFlightStatus.current.delete(key);
                loadOrders();
            });
    }, [loadOrders, setOrderStatus, showToastMessage]);

    const persistStatus = useCallback((orderId, uiStatus, previousStatus) => {
        const current = ordersRef.current.find((order) => order.id === orderId);
        if (current?.marketplace && (uiStatus !== 'finalizado' || current.orderType === 'food99')) {
            persistMarketplace(current, uiStatus, previousStatus);
            return;
        }
        if (uiStatus === 'finalizado' && !canFinalizeDeliveryOrder(current)) {
            if (current?.orderStatus !== 'CLOSED') {
                showToastMessage('Finalizado são pedidos já pagos. Feche a conta no atendimento.');
            }
            loadOrders();
            return;
        }
        const kitchenStatus = UI_TO_KITCHEN[uiStatus];
        if (!kitchenStatus) return;
        if (current?.orderStatus === 'CLOSED') {
            loadOrders();
            return;
        }
        const key = String(orderId);
        inFlightStatus.current.set(key, uiStatus);
        updateKitchenOrderStatus(orderId, kitchenStatus)
            .then(() => {
                inFlightStatus.current.delete(key);
                return loadOrders();
            })
            .catch((error) => {
                inFlightStatus.current.delete(key);
                if (previousStatus) setOrderStatus(orderId, previousStatus);
                const message = error?.response?.data?.message;
                showToastMessage(
                    typeof message === 'string' && message
                        ? `Não foi possível mover o pedido: ${message}`
                        : 'Não foi possível atualizar o status do pedido. Ele voltou para a etapa anterior.',
                    'error'
                );
                loadOrders();
            });
    }, [loadOrders, persistMarketplace, setOrderStatus, showToastMessage]);

    const handleStatusChange = useCallback((orderId) => {
        const current = ordersRef.current.find((order) => order.id === orderId);
        if (!current) return;
        const nextStatus = nextStatusOf(current);
        if (!nextStatus) return;
        setOrderStatus(orderId, nextStatus);
        persistStatus(orderId, nextStatus, current.status);
        showToastMessage(`Pedido ${current.orderNumber} movido para ${STATUS_LABELS[nextStatus]}`);
    }, [persistStatus, setOrderStatus, showToastMessage]);

    const handleDragStart = useCallback(() => setSlaDragging(true), []);

    const handleDragEnd = useCallback((result) => {
        setSlaDragging(false);
        const { destination, source, draggableId } = result;
        if (!destination) return;
        if (destination.droppableId === source.droppableId) {
            return;
        }
        const newStatus = destination.droppableId;
        const order = ordersRef.current.find((item) => item.id.toString() === draggableId);
        if (!order) return;
        if (newStatus === 'finalizado' && order.orderStatus !== 'CLOSED' && !canFinalizeDeliveryOrder(order)) {
            showToastMessage('Finalizado são pedidos já pagos. Feche a conta no atendimento.');
            return;
        }
        if (order.orderStatus === 'CLOSED' && newStatus !== 'finalizado') {
            showToastMessage('Pedido já pago não pode voltar para a cozinha.');
            return;
        }
        showToastMessage(`Pedido ${order.orderNumber} movido para ${STATUS_LABELS[newStatus] || newStatus}`);
        setOrderStatus(order.id, newStatus);
        persistStatus(order.id, newStatus, order.status);
    }, [persistStatus, setOrderStatus, showToastMessage]);

    const handleRefresh = () => {
        setIsRefreshing(true);
        loadOrders()
            .then((updated) => {
                if (updated) {
                    showToastMessage('Pedidos atualizados com sucesso!');
                }
            })
            .finally(() => {
                setIsRefreshing(false);
            });
    };

    const handleOpenOrder = useCallback((order) => {
        setSelectedOrderId(order?.id ?? null);
    }, []);

    const handleCloseModal = useCallback(() => {
        setSelectedOrderId(null);
    }, []);

    const selectedOrder = selectedOrderId == null
        ? null
        : orders.find((order) => order.id === selectedOrderId) || null;

    const openCancelDialog = (order) => {
        setCancelTarget(order);
        setCancelReason('');
    };

    const handleCancelOrder = () => {
        if (!cancelTarget || cancelling) {
            return;
        }
        const reason = cancelReason.trim();
        if (!reason) {
            showToastMessage('Informe o motivo do cancelamento.', 'error');
            return;
        }
        setCancelling(true);
        cancelKitchenOrder(cancelTarget.id, reason)
            .then(() => {
                showToastMessage(`Pedido ${cancelTarget.orderNumber} cancelado.`);
                setCancelTarget(null);
                setCancelReason('');
                handleCloseModal();
                return loadOrders();
            })
            .catch((error) => {
                const message = error?.response?.data?.message;
                showToastMessage(
                    typeof message === 'string' && message
                        ? message
                        : 'Não foi possível cancelar o pedido.',
                    'error'
                );
            })
            .finally(() => setCancelling(false));
    };

    return (
        <Box className="kitchen-container">
            <PageHeader title="Cozinha" description="Acompanhe os pedidos e avance cada etapa do preparo." actions={<Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignSelf: 'flex-start' }}><Button
                    variant="outlined"
                    startIcon={<TvIcon />}
                    component="a"
                    href={PATHS.APP_PAINEL_MOTOBOY}
                    target="_blank"
                    rel="noopener"
                    sx={{ borderColor: 'var(--color-primary)', color: 'var(--color-primary)', textTransform: 'none' }}
                >
                    Painel do motoboy (TV)
                </Button><Button
                    variant="outlined"
                    startIcon={<RefreshIcon className={isRefreshing ? 'refreshing' : ''} />}
                    onClick={handleRefresh}
                    disabled={isRefreshing}
                    className="kitchen-refresh-btn"
                    sx={{
                        borderColor: 'var(--color-primary)',
                        color: 'var(--color-primary)',
                        textTransform: 'none',
                        alignSelf: 'flex-start',
                        '&:hover': {
                            borderColor: 'var(--color-primary-dark)',
                            backgroundColor: 'rgba(37, 99, 235, 0.08)',
                        },
                    }}
                >
                    {isRefreshing ? 'Atualizando...' : 'Atualizar'}
                </Button></Box>} />

            {loadError && <Alert severity="warning" sx={{ mb: 2 }}>Não foi possível atualizar os pedidos. As informações abaixo podem estar desatualizadas. Use Atualizar para tentar novamente.</Alert>}

            <Box className="filter-section kds-filters">
                <ToggleButtonGroup
                    value={selectedFilters}
                    onChange={(event, nextValue) => {
                        setFilterState((current) => applyKitchenFilterClick(current, nextValue));
                    }}
                    aria-label="tipo de pedido"
                    className="kds-filters__chips"
                >
                    {KITCHEN_FILTERS.map((filter) => (
                        <ToggleButton key={filter.id} value={filter.id} aria-label={filter.label}>
                            {filter.label}
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>
                <div className="kds-filters__side">
                    {hasScheduled ? (
                        <ScheduleFilter value={activeScheduleFilter} onChange={setScheduleFilter} className="kds-filters__period" />
                    ) : null}
                    <FormControl size="small" className="kds-filters__period">
                        <Select
                            value={period}
                            onChange={handlePeriodChange}
                            inputProps={{ 'aria-label': 'Período dos pedidos concluídos' }}
                        >
                            {KITCHEN_PERIODS.map((option) => (
                                <MenuItem key={option.id} value={option.id}>{option.label}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                    <FormControlLabel
                        className="kds-filters__switch"
                        control={
                            <Switch
                                checked={showFinalized}
                                onChange={handleShowFinalizedChange}
                                color="primary"
                                size="small"
                            />
                        }
                        label={
                            finalizedCount > 0
                                ? `Mostrar finalizados (${finalizedCount})`
                                : 'Mostrar finalizados'
                        }
                    />
                </div>
                {showFinalized && finalizedCount === 0 ? (
                    <Typography variant="caption" color="text.secondary" display="block" className="kds-filters__hint">
                        A coluna fica oculta enquanto não houver pedidos pagos.
                    </Typography>
                ) : null}
            </Box>

            <DragDropContext onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
                <div
                    ref={boardRef}
                    className={`kanban-board kds-board kds-board--${displayMode === KDS_CARD_DISPLAY_MODES.DETAILED ? 'detailed' : 'compact'}`}
                    style={boardHeight ? { '--kds-board-height': `${boardHeight}px` } : undefined}
                >
                    {columns.map((column) => {
                        const columnOrders = ordersByStatus[column.key];
                        return (
                            <section key={column.key} className={`kds-column kds-column--${column.key}`} aria-label={column.title}>
                                <header className="kds-column__header">
                                    <span className={`kds-column__dot kds-column__dot--${column.key}`} aria-hidden />
                                    <h2 className="kds-column__title">{column.title}</h2>
                                    <span className="kds-column__count" aria-label={`${columnOrders.length} pedidos`}>
                                        {columnOrders.length}
                                    </span>
                                </header>
                                <Droppable droppableId={column.key}>
                                    {(provided, snapshot) => (
                                        <div
                                            ref={provided.innerRef}
                                            {...provided.droppableProps}
                                            className={`orders-container kds-column__list${snapshot.isDraggingOver ? ' is-drop-target' : ''}`}
                                        >
                                            {columnOrders.map((order, index) => (
                                                <KitchenOrderCard
                                                    key={order.id}
                                                    order={order}
                                                    index={index}
                                                    displayMode={displayMode}
                                                    focused={String(pulseOrderId) === String(order.id)}
                                                    canAdvance={canAdvanceOrder(order)}
                                                    nextStatusLabel={STATUS_LABELS[nextStatusOf(order)] || ''}
                                                    onOpen={handleOpenOrder}
                                                    onAdvance={handleStatusChange}
                                                    slaMonitoring={slaPrefs.monitoring}
                                                    slaBorder={slaPrefs.border}
                                                    slaPulse={slaPrefs.pulse}
                                                />
                                            ))}
                                            {columnOrders.length === 0 && !snapshot.isDraggingOver ? (
                                                <p className="kds-column__empty">Nenhum pedido nesta etapa.</p>
                                            ) : null}
                                            {provided.placeholder}
                                        </div>
                                    )}
                                </Droppable>
                            </section>
                        );
                    })}
                </div>
            </DragDropContext>

            <KitchenOrderDialog
                order={selectedOrder}
                statusLabel={selectedOrder ? STATUS_LABELS[selectedOrder.status] : ''}
                nextStatusLabel={selectedOrder ? STATUS_LABELS[nextStatusOf(selectedOrder)] || '' : ''}
                canAdvance={canAdvanceOrder(selectedOrder)}
                canCancel={Boolean(selectedOrder) && selectedOrder.orderStatus !== 'CLOSED' && selectedOrder.orderStatus !== 'CANCELLED'}
                cancelling={cancelling}
                onClose={handleCloseModal}
                onAdvance={(orderId) => {
                    handleStatusChange(orderId);
                    handleCloseModal();
                }}
                onCancel={openCancelDialog}
            />

            <Dialog
                open={Boolean(cancelTarget)}
                onClose={() => { if (!cancelling) setCancelTarget(null); }}
                fullWidth
                maxWidth="xs"
            >
                <DialogTitle>Cancelar {cancelTarget?.orderNumber}</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        O motivo aparece no acompanhamento do cliente e nos pedidos em aberto.
                    </Typography>
                    <TextField
                        autoFocus
                        fullWidth
                        multiline
                        minRows={3}
                        label="Motivo"
                        value={cancelReason}
                        onChange={(event) => setCancelReason(event.target.value)}
                        inputProps={{ maxLength: 240 }}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setCancelTarget(null)} disabled={cancelling}>Voltar</Button>
                    <Button color="warning" variant="contained" onClick={handleCancelOrder} disabled={cancelling}>
                        {cancelling ? 'Cancelando...' : 'Confirmar cancelamento'}
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={toast.open}
                autoHideDuration={3000}
                onClose={() => setToast((current) => ({ ...current, open: false }))}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setToast((current) => ({ ...current, open: false }))}
                    severity={toast.severity}
                    sx={{ width: '100%' }}
                >
                    {toast.message}
                </Alert>
            </Snackbar>
        </Box>
    );
}
