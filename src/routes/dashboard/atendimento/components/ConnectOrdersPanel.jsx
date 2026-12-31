import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { EmptyState } from '../../../../commons/components/EmptyState';
import { ThermalPrintPanel } from '../../../../printing/ThermalPrintPanel';
import { thermalEnabled } from '../../../../printing/thermalPrint';
import { formatCurrency } from '../../../../services/accessControl';
import {
  IFOOD_ACTION_LABELS,
  connectErrorMessage,
  deliveryModeLabel,
  getIfoodCancellationReasons,
  getIfoodConnection,
  isIfoodConnected,
  isIfoodOrder,
  listConnectOrders,
  orderStatusLabel,
  paymentSituationLabel,
  postIfoodOrderAction,
  showSimulatedBadge,
  syncFeedback,
  visibleOrderActions,
} from '../../../../services/ifoodConnect';
import {
  FOOD99_OTHER_REASON,
  food99ConcludeLabel,
  getFood99CancellationReasons,
  isFood99Order,
  postFood99OrderAction,
} from '../../../../services/food99Connect';
import {
  awaitingKeetaPickup,
  countOrdersByChannel,
  isKeetaOrder,
  postKeetaOrderAction,
} from '../../../../services/keetaConnect';
import { publishConnectOrdersReload, subscribeConnectOrdersReload } from '../../newOrderAlert/storeOrderSync';
import { IfoodDisputeBox } from '../../connect/IfoodDisputeBox';
import { Food99Mark } from '../../connect/food99Ui';
import { IfoodMark, IfoodTestNotice } from '../../connect/ifoodUi';
import { KeetaMark } from '../../connect/keetaUi';
import { fetchIfoodEntregaAvailability, isShippingActive } from '../../../../services/ifoodEntrega';
import { IfoodEntregaAction } from './IfoodEntregaAction';
import { marketplaceDetailLines } from '../../../../services/marketplaceOrderDetails';

const ORIGINS = [
  { id: 'ALL', label: 'Todos' },
  { id: 'WEPER', label: 'Weper' },
  { id: 'IFOOD', label: 'iFood' },
  { id: 'FOOD99', label: '99Food' },
  { id: 'KEETA', label: 'Keeta' },
];

const KEETA_ACTION_LABELS = {
  confirm: 'Confirmar',
  startPreparation: 'Iniciar preparo',
  ready: 'Pedido pronto',
  dispatch: 'Despachar',
  cancel: 'Cancelar pedido',
};

function formatWhen(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function textValue(value) {
  if (value == null) return '';
  const text = String(value).trim();
  if (!text || text === 'null' || text === 'undefined') return '';
  return text;
}

export function buildConnectPrintAccount(order) {
  if (!order) return null;
  if (isKeetaOrder(order)) return { orders: [{ ...order, origin: 'KEETA' }] };
  if (isFood99Order(order)) return { orders: [{ ...order, origin: 'FOOD99' }] };
  if (isIfoodOrder(order)) return { orders: [{ ...order, origin: 'IFOOD' }] };
  return null;
}

function OrderFeedback({ feedback }) {
  if (!feedback) return null;
  if (feedback.phase === 'sending') {
    return <Typography sx={{ mt: 1.5, fontWeight: 700 }}>Enviando...</Typography>;
  }
  if (feedback.phase !== 'done') return null;
  const tone = feedback.severity === 'success'
    ? 'var(--color-primary)'
    : feedback.severity === 'error'
      ? '#b45309'
      : 'inherit';
  return (
    <Typography sx={{ mt: 1.5, fontWeight: 700, color: tone }} role="status">
      {feedback.label}{feedback.message ? `. ${feedback.message}` : ''}
    </Typography>
  );
}

/** Entregador iFood só faz sentido enquanto a loja ainda não confirmou a saída do pedido. */
const DRIVER_SYNC_STATES = ['CONFIRMED', 'PREPARING', 'READY'];

function ConnectOrderCard({ order, feedback, busy, onAction, onCancel, ifoodEntrega, refreshKey }) {
  const [shipping, setShipping] = useState(null);
  const lastShipping = useRef(null);
  const handleShipping = useCallback((next) => {
    const previous = lastShipping.current;
    lastShipping.current = next;
    setShipping(next);
    // O entregador mudou de etapa: o pedido também pode ter saído, sido entregue ou cancelado.
    if (isShippingActive(previous) && next?.status !== previous.status) publishConnectOrdersReload();
  }, []);
  const ifood = isIfoodOrder(order);
  const food99 = isFood99Order(order);
  const keeta = isKeetaOrder(order);
  const actions = (ifood || food99 || keeta
    ? visibleOrderActions(order)
    : []
  ).filter((action) => !(action === 'dispatch'
    && (order.deliveryMode === 'PLATFORM' || isShippingActive(shipping))));
  const channelName = keeta ? 'Keeta' : food99 ? '99Food' : ifood ? 'iFood' : 'Weper';
  const actionLabels = keeta
    ? KEETA_ACTION_LABELS
    : { ...IFOOD_ACTION_LABELS, conclude: food99ConcludeLabel(order) };
  const code = textValue(order.externalDisplayCode);
  const when = formatWhen(order.receivedAt || order.createdAt);
  const printAccount = buildConnectPrintAccount(order);
  const canPrint = Boolean(printAccount) && thermalEnabled();
  const items = Array.isArray(order.items) ? order.items : [];

  return (
    <Box
      component="article"
      sx={{
        p: { xs: 1.5, sm: 2 },
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2,
        backgroundColor: 'var(--color-surface)',
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, alignItems: 'flex-start' }}>
        <Box sx={{ display: 'flex', gap: 1.25, minWidth: 0 }}>
          {keeta ? <KeetaMark /> : null}
          {food99 ? <Food99Mark /> : null}
          {ifood ? <IfoodMark /> : null}
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 700 }}>
              {channelName}
              {code ? ` #${code}` : order.id != null ? ` #${order.id}` : ''}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {[channelName, when].filter(Boolean).join(' · ')}
            </Typography>
            {textValue(order.customerName) ? (
              <Typography variant="body2">{order.customerName}</Typography>
            ) : null}
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {showSimulatedBadge(order) ? <Chip size="small" variant="outlined" label="Simulado" /> : null}
          {order.scheduled === true ? <Chip size="small" variant="outlined" label="Agendado" /> : null}
          {textValue(order.status) ? <Chip size="small" label={orderStatusLabel(order.status)} /> : null}
        </Box>
      </Box>

      <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
        {items.map((item, index) => (
          <Box key={`${item.name || 'item'}-${index}`}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
              <Typography sx={{ fontWeight: 600 }}>
                {item.quantity || 1}× {item.name}
              </Typography>
              {item.totalPrice != null ? (
                <Typography>{formatCurrency(item.totalPrice)}</Typography>
              ) : null}
            </Box>
            {textValue(item.optionsText) ? (
              <Typography variant="body2" color="text.secondary">{item.optionsText}</Typography>
            ) : null}
            {textValue(item.observation) ? (
              <Typography variant="body2">Obs.: {item.observation}</Typography>
            ) : null}
          </Box>
        ))}
      </Box>

      {textValue(order.notes) ? (
        <Typography variant="body2" sx={{ mt: 1.5 }}>Obs. do pedido: {order.notes}</Typography>
      ) : null}

      {ifood && order.dispute ? (
        <IfoodDisputeBox dispute={order.dispute} onAnswered={publishConnectOrdersReload} />
      ) : null}

      <Box sx={{ mt: 2, display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Box>
          {paymentSituationLabel(order) ? (
            <Typography variant="body2">{paymentSituationLabel(order)}</Typography>
          ) : null}
          {deliveryModeLabel(order) ? (
            <Typography variant="body2" color="text.secondary">{deliveryModeLabel(order)}</Typography>
          ) : null}
          {marketplaceDetailLines(order).map((detail) => (
            <Typography
              key={detail.key}
              variant="body2"
              sx={['pickupCode', 'locator', 'cancelReason'].includes(detail.key) ? { fontWeight: 700 } : undefined}
            >
              {detail.label}: {detail.value}
            </Typography>
          ))}
          {keeta && awaitingKeetaPickup(order) ? (
            <Typography variant="body2" sx={{ fontWeight: 700 }}>Aguardando coleta</Typography>
          ) : null}
          {textValue(order.externalStatus) ? (
            <Typography variant="caption" color="text.secondary" display="block">
              Status externo: {orderStatusLabel(order.externalStatus)}
            </Typography>
          ) : null}
        </Box>
        <Typography sx={{ fontWeight: 800, fontSize: 22 }}>{formatCurrency(order.total)}</Typography>
      </Box>

      <OrderFeedback feedback={feedback} />

      {ifoodEntrega && ifood && order.deliveryMode === 'MERCHANT'
        && (order.syncState === 'DISPATCHED' || DRIVER_SYNC_STATES.includes(order.syncState)) ? (
        <Box sx={{ mt: 2 }}>
          <IfoodEntregaAction
            order={order}
            fromIfood
            canRequest={DRIVER_SYNC_STATES.includes(order.syncState)}
            refreshKey={refreshKey}
            onChange={handleShipping}
          />
        </Box>
      ) : null}

      {(actions.length > 0 || canPrint) ? (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 2, alignItems: 'center' }}>
          {actions.map((action) => (
            <Button
              key={action}
              variant={action === 'confirm' ? 'contained' : 'outlined'}
              color={action === 'cancel' ? 'warning' : 'primary'}
              disabled={busy}
              onClick={() => (action === 'cancel' ? onCancel(order) : onAction(order, action))}
              sx={{ textTransform: 'none' }}
            >
              {busy ? 'Enviando...' : actionLabels[action]}
            </Button>
          ))}
          {canPrint ? (
            <Box>
              <ThermalPrintPanel account={printAccount} placeLabel={code ? `${channelName} #${code}` : channelName} />
              <Typography variant="caption" color="text.secondary" display="block">
                A impressão só acontece no clique. Pedido simulado não imprime sozinho.
              </Typography>
            </Box>
          ) : null}
        </Box>
      ) : null}
    </Box>
  );
}

export function ConnectOrdersPanel({ refreshKey = 0 }) {
  const [origin, setOrigin] = useState('ALL');
  const [orders, setOrders] = useState([]);
  const [channelCounts, setChannelCounts] = useState({ real: {}, simulated: {} });
  const [connection, setConnection] = useState(null);
  const [ifoodEntrega, setIfoodEntrega] = useState(false);
  const [reloads, setReloads] = useState(0);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [feedbackById, setFeedbackById] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  // iFood e 99Food: { loading, list, error }. Nulo na Keeta (motivo em texto livre).
  const [reasons, setReasons] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelReasonText, setCancelReasonText] = useState('');

  useEffect(() => {
    let active = true;
    getIfoodConnection()
      .then((data) => {
        if (active) setConnection(data || null);
      })
      .catch(() => {
        if (active) setConnection(null);
      });
    fetchIfoodEntregaAvailability()
      .then((enabled) => {
        if (active) setIfoodEntrega(enabled);
      })
      .catch(() => {
        if (active) setIfoodEntrega(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  useEffect(() => {
    let active = true;
    const run = () => {
      const requests = origin === 'ALL'
        ? [listConnectOrders('ALL')]
        : [listConnectOrders(origin), listConnectOrders('ALL')];
      Promise.all(requests)
        .then(([rows, allRows]) => {
          if (!active) return;
          const visible = Array.isArray(rows) ? rows : [];
          setOrders(visible);
          setChannelCounts(countOrdersByChannel(Array.isArray(allRows) ? allRows : visible));
          setListError('');
        })
        .catch((error) => {
          if (!active) return;
          setOrders([]);
          setListError(connectErrorMessage(error, 'Não foi possível carregar os pedidos.'));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    };
    setLoading(true);
    run();
    const unsubscribe = subscribeConnectOrdersReload(() => {
      if (!active) return;
      setReloads((value) => value + 1);
      run();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [origin, refreshKey]);

  const runAction = async (order, action, body) => {
    setBusyId(order.id);
    setFeedbackById((current) => ({
      ...current,
      [order.id]: { phase: 'sending' },
    }));
    try {
      const postAction = isKeetaOrder(order)
        ? postKeetaOrderAction
        : isFood99Order(order)
          ? postFood99OrderAction
          : postIfoodOrderAction;
      const response = await postAction(order.id, action, body);
      const feedback = syncFeedback(response);
      setFeedbackById((current) => ({
        ...current,
        [order.id]: {
          phase: 'done',
          ...feedback,
          message: response?.message || '',
        },
      }));
    } catch (error) {
      setFeedbackById((current) => ({
        ...current,
        [order.id]: {
          phase: 'done',
          outcome: 'failed',
          severity: 'error',
          label: 'Falha na sincronização',
          message: connectErrorMessage(error, 'Não foi possível concluir a ação.'),
        },
      }));
    } finally {
      setBusyId(null);
      setCancelTarget(null);
      try {
        const rows = await listConnectOrders(origin);
        const visible = Array.isArray(rows) ? rows : [];
        setOrders(visible);
        if (origin === 'ALL') setChannelCounts(countOrdersByChannel(visible));
      } catch (error) {
        setListError(connectErrorMessage(error, 'Não foi possível atualizar os pedidos.'));
      }
    }
  };

  const cancelFood99 = isFood99Order(cancelTarget);
  const cancelChannel = cancelFood99 ? '99Food' : 'iFood';
  const detailRequired = cancelFood99 && cancelReason === FOOD99_OTHER_REASON;
  const cancelReady = Boolean(cancelReason.trim()) && (!detailRequired || Boolean(cancelReasonText.trim()));

  const confirmCancel = () => {
    if (!cancelTarget || !cancelReady) return;
    const reason = cancelReason.trim();
    runAction(cancelTarget, 'cancel', { reason, reasonText: cancelReasonText.trim() });
  };

  // Sem o iFood conectado, nada dele aparece. Pedido iFood antigo continua na lista "Todos".
  const ifoodConnected = isIfoodConnected(connection);
  const origins = ORIGINS.filter((item) => item.id !== 'IFOOD' || ifoodConnected);

  useEffect(() => {
    if (origin === 'IFOOD' && connection && !ifoodConnected) setOrigin('ALL');
  }, [origin, connection, ifoodConnected]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <Box>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <Typography component="h2" sx={{ fontWeight: 700, fontSize: 20 }}>Pedidos</Typography>
            {ifoodConnected && connection.mode === 'MOCK' ? <Chip size="small" variant="outlined" label="Homologação" /> : null}
          </Box>
          <Typography variant="body2" color="text.secondary">Gerenciamento multicanal</Typography>
        </Box>
      </Box>
      {ifoodConnected && connection.mode !== 'PRODUCTION' ? <IfoodTestNotice /> : null}
      <Box aria-label="contagem por canal" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {origins.filter((item) => item.id !== 'ALL').map((item) => (
          <Chip
            key={item.id}
            label={`${item.label} · reais ${channelCounts.real[item.id] || 0} · simulados ${channelCounts.simulated[item.id] || 0}`}
            size="small"
            sx={item.id === 'KEETA' ? { backgroundColor: '#F5C518', color: '#1A1A1A', fontWeight: 700 } : undefined}
          />
        ))}
      </Box>
      <Box role="group" aria-label="origem dos pedidos" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {origins.map((item) => (
          <Button
            key={item.id}
            aria-pressed={origin === item.id}
            variant={origin === item.id ? 'contained' : 'outlined'}
            onClick={() => setOrigin(item.id)}
            sx={{ textTransform: 'none', borderRadius: 999 }}
          >
            {item.label}
          </Button>
        ))}
      </Box>
      {listError ? <Alert severity="error">{listError}</Alert> : null}
      {loading && orders.length === 0 ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress size={28} />
        </Box>
      ) : null}
      {!loading && !listError && orders.length === 0 ? (
        <EmptyState
          title="Nenhum pedido neste filtro"
          description="Quando um pedido chegar, ele aparece aqui."
        />
      ) : null}
      {orders.map((order) => (
        <ConnectOrderCard
          key={order.id}
          order={order}
          feedback={feedbackById[order.id]}
          busy={busyId === order.id}
          ifoodEntrega={ifoodConnected && ifoodEntrega}
          refreshKey={refreshKey + reloads}
          onAction={runAction}
          onCancel={(target) => {
            setCancelTarget(target);
            setCancelReason('');
            setCancelReasonText('');
            const food99 = isFood99Order(target);
            if ((!isIfoodOrder(target) && !food99) || isKeetaOrder(target)) {
              setReasons(null);
              return;
            }
            setReasons({ loading: true, list: [], error: '' });
            (food99 ? getFood99CancellationReasons : getIfoodCancellationReasons)(target.id)
              .then((list) => setReasons({ loading: false, list, error: '' }))
              .catch((error) => setReasons({
                loading: false,
                list: [],
                error: connectErrorMessage(error, food99
                  ? 'Não foi possível buscar os motivos da 99Food.'
                  : 'Não foi possível buscar os motivos no iFood.'),
              }));
          }}
        />
      ))}
      <Dialog open={Boolean(cancelTarget)} onClose={() => { if (busyId == null) setCancelTarget(null); }} fullWidth maxWidth="xs">
        <DialogTitle>Cancelar pedido</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '8px !important' }}>
          {reasons?.loading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CircularProgress size={18} />
              <Typography variant="body2">Buscando os motivos aceitos {cancelFood99 ? 'pela' : 'pelo'} {cancelChannel}...</Typography>
            </Box>
          ) : null}
          {reasons?.error ? <Alert severity="error">{reasons.error}</Alert> : null}
          {reasons && !reasons.loading && !reasons.error && reasons.list.length === 0 ? (
            <Alert severity="info">{cancelFood99 ? 'A' : 'O'} {cancelChannel} não permite cancelar este pedido agora pela integração.</Alert>
          ) : null}
          {reasons && reasons.list.length > 0 ? (
            <TextField
              select
              autoFocus
              label="Motivo"
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              fullWidth
            >
              {reasons.list.map((reason) => (
                <MenuItem key={reason.code} value={reason.code}>
                  {!reason.description
                    ? reason.code
                    : cancelFood99 ? reason.description : `${reason.code} · ${reason.description}`}
                </MenuItem>
              ))}
            </TextField>
          ) : null}
          {reasons ? null : (
            <TextField
              autoFocus
              label="Motivo"
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              fullWidth
            />
          )}
          {reasons ? (
            <Typography variant="caption" color="text.secondary">
              {cancelFood99
                ? 'Se a 99Food recusar, o pedido continua aberto aqui e lá.'
                : 'Cancelar muitos pedidos pode gerar penalidade no iFood. O pedido só sai da fila quando o iFood confirmar.'}
            </Typography>
          ) : null}
          <TextField
            label={detailRequired ? 'Detalhe (obrigatório)' : 'Detalhe'}
            value={cancelReasonText}
            onChange={(event) => setCancelReasonText(event.target.value)}
            fullWidth
            multiline
            minRows={2}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancelTarget(null)} disabled={busyId != null}>Voltar</Button>
          <Button color="warning" variant="contained" onClick={confirmCancel} disabled={busyId != null || !cancelReady}>
            {busyId != null ? 'Enviando...' : 'Confirmar cancelamento'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
