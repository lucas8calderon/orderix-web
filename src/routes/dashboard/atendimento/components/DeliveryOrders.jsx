import * as React from 'react';
import { useEffect, useState } from 'react';
import { Box, Button, Card, CardActionArea, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid, Typography } from '@mui/material';
import { ScheduledOrderNotice } from '../../../../commons/components/ScheduledOrderNotice';
import { matchesScheduleFilter, ScheduleFilter, upcomingLast } from '../../encomendas/ScheduleFilter';
import { EmptyState } from '../../../../commons/components/EmptyState';
import { Loading } from '../../../../commons/components/Loading';
import { formatCurrency } from '../../../../services/accessControl';
import { formatApiDateTime } from '../../../../services/apiDateTime';
import { formatOrderDisplayCode } from '../../../../services/salesChannel';
import { confirmManualPix, discardUnpaidOrder, finishDeliveryOrder, listDeliveryOrders } from '../service/deliveryOrderService';
import {
  canDiscardUnpaidOnlineOrder,
  canFinishPaidDelivery,
  deliveryChargeParts,
  deliveryOrderTotal,
  deliveryPaymentLabel,
  fulfillmentLabel,
  isAwaitingOnlinePayment,
  isOpenDeliveryOrder,
  isPendingStoreCharge,
  isPickupOrder,
  isUnconfirmedManualPix,
  manualPixFinancialLabel,
  kitchenStatusLabel,
  promoDiscountLabel,
  summarizeOrderItems,
} from '../utils/deliveryOrderView';
import { fetchIfoodEntregaAvailability } from '../../../../services/ifoodEntrega';
import { IfoodEntregaAction } from './IfoodEntregaAction';

function formatReportedAt(value) {
  return formatApiDateTime(value, { dateStyle: 'short', timeStyle: 'short' });
}

export function DeliveryOrders({ onOpenAccount, onCountChange, floorVersion = 0 }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');
  const [finishingId, setFinishingId] = useState(null);
  const [finishError, setFinishError] = useState(null);
  const [unpaidAction, setUnpaidAction] = useState(null);
  const [discardBusy, setDiscardBusy] = useState(false);
  const [discardError, setDiscardError] = useState('');
  const [scheduleFilter, setScheduleFilter] = useState('ALL');
  const [ifoodEntrega, setIfoodEntrega] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchIfoodEntregaAvailability()
      .then((enabled) => { if (!cancelled) setIfoodEntrega(enabled); })
      .catch(() => { if (!cancelled) setIfoodEntrega(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listDeliveryOrders()
      .then((response) => {
        if (cancelled) return;
        const list = Array.isArray(response.data) ? response.data : [];
        const open = list.filter(isOpenDeliveryOrder);
        setOrders(open);
        onCountChange?.(open.filter(isPendingStoreCharge).length);
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setOrders([]);
        setError(err?.response?.data?.message || 'Não foi possível carregar os pedidos de delivery.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [floorVersion]);

  const submitManualPix = async () => {
    if (!confirming || confirmBusy) return;
    setConfirmBusy(true);
    setConfirmError('');
    try {
      const response = await confirmManualPix(confirming.id);
      setOrders((prev) => {
        const next = prev.map((item) => (
          item.id === confirming.id
            ? { ...item, ...response.data, products: item.products }
            : item
        ));
        onCountChange?.(next.filter(isPendingStoreCharge).length);
        return next;
      });
      setConfirming(null);
    } catch (err) {
      setConfirmError(err?.response?.data?.message || 'Não foi possível confirmar o recebimento.');
    } finally {
      setConfirmBusy(false);
    }
  };

  const finishOrder = async (order) => {
    if (finishingId != null) return;
    setFinishingId(order.id);
    setFinishError(null);
    try {
      await finishDeliveryOrder(order.id);
      setOrders((prev) => prev.filter((item) => item.id !== order.id));
    } catch (err) {
      setFinishError({
        id: order.id,
        message: err?.response?.data?.message || 'Não foi possível finalizar o pedido.',
      });
    } finally {
      setFinishingId(null);
    }
  };

  const openAccount = (order) => onOpenAccount?.({
    kind: 'delivery',
    id: order.id,
    number: formatOrderDisplayCode(order) || order.id,
    customerName: order.customerName,
    fulfillment: isPickupOrder(order) ? 'PICKUP' : 'DELIVERY',
  });

  const askUnpaidAction = (type, order) => {
    setDiscardError('');
    setUnpaidAction({ type, order });
  };

  const confirmUnpaidAction = async () => {
    if (!unpaidAction || discardBusy) return;
    const { type, order } = unpaidAction;
    if (type === 'receive') {
      setUnpaidAction(null);
      openAccount(order);
      return;
    }
    setDiscardBusy(true);
    setDiscardError('');
    try {
      await discardUnpaidOrder(order.id);
      setOrders((prev) => prev.filter((item) => item.id !== order.id));
      setUnpaidAction(null);
    } catch (err) {
      setDiscardError(err?.response?.status === 403
        ? 'Seu usuário não pode descartar pedidos. Peça ao gerente da loja.'
        : err?.response?.data?.message || 'Não foi possível descartar o pedido.');
    } finally {
      setDiscardBusy(false);
    }
  };

  if (loading && orders.length === 0) {
    return <Loading loadingMessage="Carregando pedidos de delivery..." />;
  }

  const unpaidOrders = orders.filter(isAwaitingOnlinePayment);
  const paidOrOpen = orders.filter((order) => !isAwaitingOnlinePayment(order));
  const hasScheduled = paidOrOpen.some((order) => order.scheduledFor);
  const activeScheduleFilter = hasScheduled ? scheduleFilter : 'ALL';
  const storeOrders = upcomingLast(paidOrOpen.filter((order) => matchesScheduleFilter(order, activeScheduleFilter)));
  const receivingUnpaid = unpaidAction?.type === 'receive';

  const renderOrder = (order) => {
    const code = formatOrderDisplayCode(order);
    const pending = isPendingStoreCharge(order);
    const manualPending = isUnconfirmedManualPix(order);
    const lines = summarizeOrderItems(order);
    const parts = deliveryChargeParts(order);
    const total = deliveryOrderTotal(order);
    const content = (
      <CardContent>
        <Box display="flex" justifyContent="space-between" alignItems="flex-start" gap={1}>
          <Typography variant="h6">#{code}</Typography>
          <Chip
            size="small"
            label={fulfillmentLabel(order)}
            sx={{
              backgroundColor: 'var(--color-primary)',
              color: '#fff',
              fontWeight: 700,
            }}
          />
        </Box>
        <Typography color="text.secondary">
          {order.customerName || 'Cliente'}
        </Typography>
        {order.customerPhone ? (
          <Typography variant="body2" color="text.secondary">
            {order.customerPhone}
          </Typography>
        ) : null}
        <ScheduledOrderNotice order={order} pickup={isPickupOrder(order)} compact />
        <Box sx={{ mt: 1 }}>
          {lines.length ? lines.map((line, index) => (
            <Typography key={`${order.id}-${index}`} variant="body2">
              {line}
            </Typography>
          )) : (
            <Typography variant="body2" color="text.secondary">Sem itens</Typography>
          )}
        </Box>
        <Typography sx={{ mt: 1 }}>
          {formatCurrency(total)}
        </Typography>
        {parts.promo > 0 ? (
          <Typography variant="body2" color="text.secondary">
            {promoDiscountLabel(order)} − {formatCurrency(parts.promo)}
          </Typography>
        ) : null}
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {kitchenStatusLabel(order)}
          {' · '}
          {deliveryPaymentLabel(order)}
        </Typography>
        {order.manualPix ? (
          <Box sx={{ mt: 0.5 }}>
            <Typography variant="body2">Forma de pagamento: Pix manual</Typography>
            <Typography variant="body2" color="text.secondary">
              Status financeiro: {manualPixFinancialLabel(order)}
            </Typography>
            {order.manualPixReportedAt ? (
              <Typography variant="body2" color="text.secondary">
                Cliente informou o pagamento em {formatReportedAt(order.manualPixReportedAt)}
              </Typography>
            ) : null}
          </Box>
        ) : null}
      </CardContent>
    );

    const awaitingOnline = isAwaitingOnlinePayment(order);
    const receive = () => openAccount(order);
    return (
      <Grid item key={order.id} xs={12} sm={6} md={4} lg={3}>
        <Card elevation={0} sx={{ height: '100%', display: 'flex', flexDirection: 'column', borderRadius: '16px', border: '1px solid var(--color-border)', borderTop: '4px solid', borderTopColor: pending || awaitingOnline ? 'var(--status-warning-text, #b45309)' : 'var(--color-success)' }}>
          {pending ? (
            <>
              <CardActionArea
                onClick={manualPending ? () => { setConfirmError(''); setConfirming(order); } : receive}
                sx={{ flex: 1, display: 'flex', alignItems: 'stretch', justifyContent: 'flex-start' }}
                aria-label={manualPending
                  ? `Confirmar recebimento do pedido ${code}`
                  : `Receber pagamento do pedido ${code} de ${order.customerName || 'cliente'}`}
              >
                {content}
              </CardActionArea>
              <Box sx={{ px: 1, py: 0.75, borderTop: '1px solid', borderColor: 'divider' }}>
                <Button
                  fullWidth
                  variant="contained"
                  disableElevation
                  onClick={manualPending ? () => { setConfirmError(''); setConfirming(order); } : receive}
                  sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px' }}
                >
                  {manualPending ? 'Confirmar recebimento' : 'Receber e finalizar'}
                </Button>
              </Box>
            </>
          ) : (
            <>
              {content}
              {awaitingOnline ? (
                <Box sx={{ mt: 'auto', px: 1, py: 0.75, borderTop: '1px solid', borderColor: 'divider' }}>
                  {canDiscardUnpaidOnlineOrder(order) ? (
                    <Button
                      fullWidth
                      variant="outlined"
                      aria-label={`Descartar pedido ${code}`}
                      onClick={() => askUnpaidAction('discard', order)}
                      sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px' }}
                    >
                      Descartar pedido
                    </Button>
                  ) : (
                    <Typography variant="body2" color="text.secondary" sx={{ px: 1, py: 0.5 }}>
                      O cliente ainda pode pagar.
                    </Typography>
                  )}
                  <Button
                    fullWidth
                    size="small"
                    aria-label={`Recebi por fora o pedido ${code}`}
                    onClick={() => askUnpaidAction('receive', order)}
                    sx={{ mt: 0.5, textTransform: 'none' }}
                  >
                    Recebi por fora
                  </Button>
                </Box>
              ) : null}
              {canFinishPaidDelivery(order) ? (
                <Box sx={{ mt: 'auto', px: 1, py: 0.75, borderTop: '1px solid', borderColor: 'divider' }}>
                  {finishError?.id === order.id ? (
                    <Typography role="alert" color="error" variant="body2" sx={{ mb: 0.75 }}>
                      {finishError.message}
                    </Typography>
                  ) : null}
                  <Button
                    fullWidth
                    variant="contained"
                    disableElevation
                    disabled={finishingId != null}
                    aria-label={`Finalizar pedido ${code}`}
                    onClick={() => finishOrder(order)}
                    sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px' }}
                  >
                    {finishingId === order.id ? 'Finalizando...' : 'Finalizar pedido'}
                  </Button>
                </Box>
              ) : null}
            </>
          )}
          {ifoodEntrega && !awaitingOnline && !isPickupOrder(order)
            && (!order.origin || String(order.origin).toUpperCase() === 'WEPER') ? (
              <IfoodEntregaAction order={order} refreshKey={floorVersion} />
            ) : null}
        </Card>
      </Grid>
    );
  };

  return (
    <>
      <Box className="atendimento-section-header">
        <Typography variant="h5" component="h2" className="atendimento-section-title">
          Delivery
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Entregas e retiradas em aberto. Na retirada, receba o pagamento e feche o pedido.
        </Typography>
      </Box>
      {error ? (
        <EmptyState title="Não foi possível carregar o delivery" description={error} />
      ) : null}
      {!error && orders.length === 0 ? (
        <EmptyState
          title="Nenhum pedido de delivery em aberto"
          description="Pedidos de entrega e retirada ainda em produção aparecem aqui para cobrança na retirada."
        />
      ) : null}
      {hasScheduled ? (
        <Box sx={{ mb: 2 }}>
          <ScheduleFilter value={activeScheduleFilter} onChange={setScheduleFilter} />
          {storeOrders.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>Nenhum pedido com esse filtro.</Typography>
          ) : null}
        </Box>
      ) : null}
      <Grid container spacing={2}>
        {storeOrders.map(renderOrder)}
      </Grid>
      {!error && unpaidOrders.length > 0 ? (
        <Box component="section" aria-label="Aguardando pagamento online" sx={{ mt: storeOrders.length ? 4 : 0 }}>
          <Typography variant="h6" component="h3">Aguardando pagamento online</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            O pagamento ainda não foi aprovado, então estes pedidos não foram para a cozinha nem entram no faturamento.
          </Typography>
          <Grid container spacing={2}>
            {unpaidOrders.map(renderOrder)}
          </Grid>
        </Box>
      ) : null}
      <Dialog open={Boolean(confirming)} onClose={() => { if (!confirmBusy) setConfirming(null); }} fullWidth maxWidth="xs">
        <DialogTitle>Confirmar recebimento do Pix</DialogTitle>
        <DialogContent>
          <Typography>
            Você verificou o recebimento de {formatCurrency(confirming ? deliveryOrderTotal(confirming) : 0)} na conta bancária do estabelecimento?
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Confirme somente após verificar que o valor foi efetivamente recebido.
          </Typography>
          {confirmError ? (
            <Typography color="error" variant="body2" sx={{ mt: 1 }}>{confirmError}</Typography>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(null)} disabled={confirmBusy}>Cancelar</Button>
          <Button variant="contained" onClick={submitManualPix} disabled={confirmBusy}>
            {confirmBusy ? 'Confirmando...' : 'Confirmar recebimento'}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(unpaidAction)} onClose={() => { if (!discardBusy) setUnpaidAction(null); }} fullWidth maxWidth="xs">
        <DialogTitle>
          {receivingUnpaid ? 'Receber por fora' : 'Descartar pedido'}
          {unpaidAction ? ` #${formatOrderDisplayCode(unpaidAction.order)}` : ''}
        </DialogTitle>
        <DialogContent>
          <Typography>
            {receivingUnpaid
              ? `O pagamento online não foi aprovado. ${unpaidAction.order.customerName || 'O cliente'} já pagou ${formatCurrency(deliveryOrderTotal(unpaidAction.order))} direto para a loja?`
              : 'O pagamento online não foi aprovado. O pedido será cancelado e não entra no faturamento.'}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {receivingUnpaid
              ? 'Ao receber, o valor entra no faturamento. Confira antes se o cliente não fez outro pedido igual e já pago.'
              : 'Não dá para desfazer.'}
          </Typography>
          {discardError ? (
            <Typography role="alert" color="error" variant="body2" sx={{ mt: 1 }}>{discardError}</Typography>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUnpaidAction(null)} disabled={discardBusy}>Voltar</Button>
          <Button variant="contained" color={receivingUnpaid ? 'primary' : 'warning'} onClick={confirmUnpaidAction} disabled={discardBusy}>
            {receivingUnpaid ? 'Sim, já recebi' : (discardBusy ? 'Descartando...' : 'Descartar')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
