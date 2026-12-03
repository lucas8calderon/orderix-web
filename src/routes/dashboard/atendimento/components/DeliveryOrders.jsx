import * as React from 'react';
import { useEffect, useState } from 'react';
import { Box, Button, Card, CardActionArea, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid, Typography } from '@mui/material';
import { EmptyState } from '../../../../commons/components/EmptyState';
import { Loading } from '../../../../commons/components/Loading';
import { formatCurrency } from '../../../../services/accessControl';
import { formatOrderDisplayCode } from '../../../../services/salesChannel';
import { confirmManualPix, listDeliveryOrders } from '../service/deliveryOrderService';
import {
  deliveryChargeParts,
  deliveryOrderTotal,
  deliveryPaymentLabel,
  fulfillmentLabel,
  isOpenDeliveryOrder,
  isPendingStoreCharge,
  isPickupOrder,
  isUnconfirmedManualPix,
  manualPixFinancialLabel,
  kitchenStatusLabel,
  promoDiscountLabel,
  summarizeOrderItems,
} from '../utils/deliveryOrderView';

function formatReportedAt(value) {
  if (!value) return '';
  const date = Array.isArray(value)
    ? new Date(value[0], (value[1] || 1) - 1, value[2] || 1, value[3] || 0, value[4] || 0, value[5] || 0)
    : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

export function DeliveryOrders({ onOpenAccount, onCountChange, floorVersion = 0 }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');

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

  if (loading && orders.length === 0) {
    return <Loading loadingMessage="Carregando pedidos de delivery..." />;
  }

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
      <Grid container spacing={2}>
        {orders.map((order) => {
          const code = formatOrderDisplayCode(order);
          const pending = isPendingStoreCharge(order);
          const manualPending = isUnconfirmedManualPix(order);
          const pickup = isPickupOrder(order);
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

          const receive = () => onOpenAccount?.({
            kind: 'delivery',
            id: order.id,
            number: code || order.id,
            customerName: order.customerName,
            fulfillment: pickup ? 'PICKUP' : 'DELIVERY',
          });
          return (
            <Grid item key={order.id} xs={12} sm={6} md={4} lg={3}>
              <Card elevation={0} sx={{ height: '100%', display: 'flex', flexDirection: 'column', borderRadius: '16px', border: '1px solid var(--color-border)', borderTop: '4px solid', borderTopColor: pending ? 'var(--status-warning-text, #b45309)' : 'var(--color-success)' }}>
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
                ) : content}
              </Card>
            </Grid>
          );
        })}
      </Grid>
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
    </>
  );
}
