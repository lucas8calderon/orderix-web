import RefreshIcon from '@mui/icons-material/Refresh';
import { Box, IconButton, Tooltip } from '@mui/material';
import * as React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Tables } from '../tables/Tables';
import { Comandas } from '../comandas/Comandas';
import { CounterSales } from './components/CounterSales';
import { CustomerOrders } from './components/CustomerOrders';
import { DeliveryOrders } from './components/DeliveryOrders';
import { ConnectOrdersPanel } from './components/ConnectOrdersPanel';
import { CheckoutDialog } from './components/CheckoutDialog';
import { PlaceOrderDialog } from './components/PlaceOrderDialog';
import { CashBar } from './cash/CashBar';
import { CashHistory } from './cash/CashHistory';
import './Atendimento.css';
import { ShellHeaderPortal } from '../../../commons/components/ShellHeaderSlot';
import { PosPreferencesMenu } from './pos/PosPreferencesMenu';
import { usePosPreferences } from './pos/posPreferences';
import { PageTabs } from '../../../commons/components/PageTabs';
import { isCashier } from '../../../services/accessControl';
import { getCurrentUser } from '../../../services/session';
import { SHOW_OPEN_ORDERS_EVENT, takeOpenOrdersRequest } from '../newOrderAlert/openNewOrderDestination';

function tabLabel(label, count) {
  if (!count) return label;
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
      {label}
      <Box component="span" className="atendimento-tab-count" aria-label={`${count} pendentes`}>{count}</Box>
    </Box>
  );
}

export function Atendimento() {
  const [tab, setTab] = useState('counter');
  const [counts, setCounts] = useState({ counter: 0, customer: 0, delivery: 0 });
  const countSetter = (key) => (value) => setCounts((current) => (
    current[key] === value ? current : { ...current, [key]: value }
  ));
  const [accountTarget, setAccountTarget] = useState(null);
  const [orderTarget, setOrderTarget] = useState(null);
  const [accountRefresh, setAccountRefresh] = useState(0);
  const [floorVersion, setFloorVersion] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [cashState, setCashState] = useState({ known: false, open: false, openedAt: null, version: 0 });
  const [openOrdersToken, setOpenOrdersToken] = useState(0);
  const refreshTimerRef = useRef(null);
  // Densidade e demais preferências visuais deste aparelho (só a tela de Atendimento usa).
  const posPrefs = usePosPreferences({ applyDensity: true });
  // Usuário de caixa só lança produtos com o caixa aberto (o backend também valida).
  const cashBlocked = isCashier(getCurrentUser()) && cashState.known && !cashState.open;
  const handleCashChange = useCallback((session) => {
    setCashState((current) => ({
      known: true,
      open: Boolean(session),
      openedAt: session?.openedAt || null,
      version: current.version + 1,
    }));
  }, []);

  useEffect(() => () => {
    if (refreshTimerRef.current) {
      window.clearTimeout(refreshTimerRef.current);
    }
  }, []);

  useEffect(() => {
    const openOrders = () => {
      const tab = takeOpenOrdersRequest();
      if (tab === 'orders') {
        setTab('orders');
        return;
      }
      if (tab !== 'counter') return;
      setTab('counter');
      setOpenOrdersToken((value) => value + 1);
    };
    openOrders();
    window.addEventListener(SHOW_OPEN_ORDERS_EVENT, openOrders);
    return () => window.removeEventListener(SHOW_OPEN_ORDERS_EVENT, openOrders);
  }, []);

  const handlePaid = () => {
    setAccountTarget(null);
    setFloorVersion((version) => version + 1);
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    setFloorVersion((version) => version + 1);
    window.clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = window.setTimeout(() => setIsRefreshing(false), 800);
  };

  return (
    <Box className="atendimento-container is-pos-layout">
      <ShellHeaderPortal>
        <Box className="atendimento-topbar">
          <PageTabs
            className="atendimento-modes"
            id="service"
            label="Tipo de atendimento"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'counter', label: tabLabel('Balcão', counts.counter) },
              { value: 'tables', label: 'Mesas' },
              { value: 'tabs', label: 'Comandas' },
              { value: 'customer', label: tabLabel('Cliente', counts.customer) },
              { value: 'delivery', label: tabLabel('Delivery', counts.delivery) },
              { value: 'orders', label: 'Pedidos' },
              { value: 'cash', label: 'Caixa' },
            ]}
          />
          <Box className="atendimento-topbar__actions">
            <CashBar compact floorVersion={floorVersion} onChange={handleCashChange} />
            <Tooltip title={isRefreshing ? 'Atualizando...' : 'Atualizar'}>
              <span>
                <IconButton
                  aria-label={isRefreshing ? 'Atualizando...' : 'Atualizar'}
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                  className="atendimento-topbar__icon"
                >
                  <RefreshIcon fontSize="small" className={isRefreshing ? 'atendimento-refresh-icon' : ''} />
                </IconButton>
              </span>
            </Tooltip>
            <PosPreferencesMenu prefs={posPrefs.prefs} onChange={posPrefs.update} onReset={posPrefs.reset} />
          </Box>
        </Box>
      </ShellHeaderPortal>

        <div role="tabpanel" id="service-panel-tables" aria-labelledby="service-tab-tables" hidden={tab !== 'tables'} className="atendimento-section">
          <Tables onOpenAccount={setAccountTarget} onPlaceOrder={setOrderTarget} floorVersion={floorVersion} />
        </div>

        <div role="tabpanel" id="service-panel-tabs" aria-labelledby="service-tab-tabs" hidden={tab !== 'tabs'} className="atendimento-section">
          <Comandas onOpenAccount={setAccountTarget} onPlaceOrder={setOrderTarget} floorVersion={floorVersion} />
        </div>

        <div role="tabpanel" id="service-panel-counter" aria-labelledby="service-tab-counter" hidden={tab !== 'counter'} className="atendimento-section atendimento-section--pos">
          <CounterSales active={tab === 'counter'} cashClosed={cashState.known && !cashState.open} cashBlocked={cashBlocked} cashOpenedAt={cashState.openedAt} onOpenAccount={setAccountTarget} onCountChange={countSetter('counter')} floorVersion={floorVersion} openOrdersToken={openOrdersToken} />
        </div>

        <div role="tabpanel" id="service-panel-customer" aria-labelledby="service-tab-customer" hidden={tab !== 'customer'} className="atendimento-section">
          <CustomerOrders onOpenAccount={setAccountTarget} onPlaceOrder={setOrderTarget} onCountChange={countSetter('customer')} floorVersion={floorVersion} />
        </div>

        <div role="tabpanel" id="service-panel-cash" aria-labelledby="service-tab-cash" hidden={tab !== 'cash'} className="atendimento-section">
          <CashHistory visible={tab === 'cash'} floorVersion={floorVersion} refreshKey={cashState.version} />
        </div>

        <div role="tabpanel" id="service-panel-delivery" aria-labelledby="service-tab-delivery" hidden={tab !== 'delivery'} className="atendimento-section">
          <DeliveryOrders active={tab === 'delivery'} onOpenAccount={setAccountTarget} onCountChange={countSetter('delivery')} floorVersion={floorVersion} />
        </div>

        <div role="tabpanel" id="service-panel-orders" aria-labelledby="service-tab-orders" hidden={tab !== 'orders'} className="atendimento-section">
          <ConnectOrdersPanel refreshKey={floorVersion} />
        </div>

      <CheckoutDialog
        open={Boolean(accountTarget)}
        target={accountTarget}
        refreshKey={accountRefresh}
        onClose={() => setAccountTarget(null)}
        onPaid={handlePaid}
        onAddProducts={(target) => setOrderTarget(
          target.kind === 'counter'
            ? { kind: 'counter' }
            : target.kind === 'customer'
              ? {
                kind: 'customer',
                id: target.id,
                number: target.number,
                customerName: target.customerName,
              }
              : target,
        )}
      />
      <PlaceOrderDialog
        open={Boolean(orderTarget)}
        target={orderTarget}
        launchBlocked={cashBlocked}
        onClose={() => setOrderTarget(null)}
        onPlaced={() => {
          setOrderTarget(null);
          setFloorVersion((version) => version + 1);
          setAccountRefresh((version) => version + 1);
        }}
      />
    </Box>
  );
}
