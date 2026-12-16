import React, { forwardRef, useEffect, useMemo, useState } from 'react';
import { ThermalPrintPanel } from '../../../../printing/ThermalPrintPanel';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Slide,
  Snackbar,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { StatusBadge } from '../../../../commons/components/StatusBadge';
import { useDialogResponsiveProps, useIsMobile } from '../../../../commons/hooks/useResponsive';
import { formatCurrency } from '../../../../services/accessControl';
import {
  channelPaymentMode,
  confirmExternalPayment,
  getStorePaymentConfig,
  isSettledPaymentStatus,
  PAYMENT_METHOD_LABELS,
  paymentMethodsFromConfig,
} from '../../../../services/paymentConfigService';
import {
  closeCustomerOrder,
  getCustomerOrder,
} from '../service/customerOrderService';
import { listDeliveryOrders } from '../service/deliveryOrderService';
import { counterPaymentLabel } from '../pos/counterOrders';
import { useOperationGuard } from '../../../../desktop/operationGuard';
import { orderNumberLabel } from '../../../../services/salesChannel';
import { deliveryChargeParts, promoDiscountLabel } from '../utils/deliveryOrderView';
import {
  closeComandaAccount,
  closeCounterOrder,
  closeTableAccount,
  getComandaAccount,
  getTableAccount,
} from '../service/accountService';
import {
  accountSubtotal,
  countAccountItems,
  productLineTotal,
  resolveMandatorySelections,
} from '../utils/accountTotals';

const FALLBACK_PAYMENT_METHODS = [
  { id: 'PIX', label: 'PIX' },
  { id: 'DEBIT', label: 'Cartão de Débito' },
  { id: 'CREDIT', label: 'Cartão de Crédito' },
  { id: 'CASH', label: 'Dinheiro' },
  { id: 'VOUCHER', label: 'Vale' },
];

function apiErrorMessage(error, fallback) {
  return error?.response?.data?.message || fallback;
}

export function cashChange(total, received) {
  const value = Number(String(received ?? '').replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0) return null;
  const diff = Math.round((value - total) * 100) / 100;
  return diff >= 0 ? { change: diff, missing: 0 } : { change: 0, missing: -diff };
}

function isEmptyAccountError(error) {
  const status = error?.response?.status;
  return status === 404;
}

function newUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

const Transition = forwardRef((props, ref) => (
  <Slide direction="up" ref={ref} {...props} />
));

const confirmPaperSx = {
  maxWidth: 480,
  backgroundColor: 'var(--color-surface)',
  color: 'var(--color-text-primary)',
  backgroundImage: 'none',
  border: '1px solid var(--color-border)',
  borderRadius: { xs: '16px', sm: '20px' },
};

export function getCloseAccountConfirmCopy(target, options = {}) {
  const isDelivery = target?.kind === 'delivery';
  const isComanda = target?.kind === 'comanda';
  const isCustomer = target?.kind === 'customer';
  const isCounter = target?.kind === 'counter' || isCustomer || isDelivery;
  const pickup = String(target?.fulfillment || 'PICKUP').toUpperCase() !== 'DELIVERY';
  const number = target?.number != null && String(target.number).trim() !== ''
    ? String(target.number).trim()
    : '';
  const noun = isDelivery
    ? (pickup ? 'pedido de retirada' : 'pedido de entrega')
    : isCustomer
      ? 'pedido por cliente'
      : isCounter
        ? 'pedido de balcão'
        : isComanda
          ? 'comanda'
          : 'mesa';
  const subject = number ? `${noun} ${number}` : noun;
  const article = isCounter ? 'o' : 'a';
  const mode = options.paymentMode || 'MANUAL_CONFIRMATION';
  const totalLabel = options.totalLabel || '';
  const releaseVerb = isCounter ? 'fechado' : 'liberada';
  const methodNote = options.methodLabel ? ` Forma de pagamento: ${options.methodLabel}.` : '';

  if (mode === 'ORDER_ONLY') {
    return {
      title: isCounter ? 'Finalizar pedido?' : isComanda ? 'Finalizar comanda?' : 'Finalizar mesa?',
      description: `${totalLabel ? `Total ${totalLabel}.` : ''}${methodNote} Ao confirmar, ${article} ${subject} será ${releaseVerb}. Esta ação não pode ser desfeita.`.trim(),
    };
  }
  if (mode === 'INTEGRATED_PAYMENT') {
    return {
      title: isDelivery
        ? (pickup ? 'Fechar pedido de retirada?' : 'Fechar pedido de entrega?')
        : isCustomer
          ? 'Fechar pedido por cliente?'
          : isCounter
            ? 'Fechar pedido de balcão?'
            : isComanda
              ? 'Fechar comanda?'
              : 'Fechar mesa?',
      description: `Só feche se o pagamento já foi aprovado no terminal. ${article === 'o' ? 'O' : 'A'} ${subject} será ${releaseVerb} e os dados desta conta serão limpos.`,
    };
  }

  return {
    title: 'Confirma que o pagamento foi realizado?',
    description: `Confirma que o pagamento de ${totalLabel || 'R$ 0,00'} foi realizado fora do Weper?${methodNote} ${article === 'o' ? 'O' : 'A'} ${subject} será ${releaseVerb}. O Weper não processou esta transação.`,
  };
}

function CounterPaymentBadge({ order }) {
  const payment = counterPaymentLabel(order);
  return <StatusBadge label={payment.label} tone={payment.tone} />;
}

export function CheckoutDialog({ open, target, refreshKey = 0, onClose, onPaid, onAddProducts }) {
  useOperationGuard('payment', open);
  const dialogProps = useDialogResponsiveProps({
    paperSx: {
      maxWidth: 640,
      backgroundColor: 'var(--color-surface)',
      color: 'var(--color-text-primary)',
      backgroundImage: 'none',
      border: '1px solid var(--color-border)',
      borderRadius: { xs: 0, sm: '20px' },
    },
  });
  const [loading, setLoading] = useState(false);
  const [closing, setClosing] = useState(false);
  const [account, setAccount] = useState(null);
  const [empty, setEmpty] = useState(false);
  const [error, setError] = useState('');
  // Sem forma pré-selecionada: o caixa precisa escolher, para não fechar no meio errado.
  const [paymentMethod, setPaymentMethod] = useState('');
  const [paymentMethods, setPaymentMethods] = useState(FALLBACK_PAYMENT_METHODS);
  const [serviceFeeRate, setServiceFeeRate] = useState(0.1);
  const [applyServiceTax, setApplyServiceTax] = useState(false);
  const [discount, setDiscount] = useState('0');
  const [received, setReceived] = useState('');
  const isMobile = useIsMobile();
  const [toast, setToast] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [paymentMode, setPaymentMode] = useState('MANUAL_CONFIRMATION');
  const confirmDialogProps = useDialogResponsiveProps({
    fullScreenOnMobile: false,
    paperSx: confirmPaperSx,
  });
  const isDelivery = target?.kind === 'delivery';
  const deliveryPickup = String(target?.fulfillment || '').toUpperCase() !== 'DELIVERY';
  const kindLabel = isDelivery
    ? (deliveryPickup ? 'Retirada' : 'Entrega')
    : target?.kind === 'comanda'
      ? 'Comanda'
      : target?.kind === 'customer'
        ? `#${target.number ?? ''} — ${target.customerName || 'Cliente'}`
        : target?.kind === 'counter'
          ? 'Pedido'
          : 'Mesa';
  const title = isDelivery
    ? `${kindLabel} #${target?.number ?? ''} — ${target?.customerName || 'Cliente'}`
    : target?.kind === 'customer'
      ? kindLabel
      : (target ? `${kindLabel} ${target.number ?? ''}` : '');

  useEffect(() => {
    if (!open || !target?.id) {
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setAccount(null);
    setEmpty(false);
    setError('');
    setApplyServiceTax(false);
    setDiscount('0');
    setReceived('');
    setPaymentMethod('');
    setPaymentStatus('');

    const request =
      target.kind === 'comanda'
        ? getComandaAccount(target.id)
        : target.kind === 'customer'
          ? getCustomerOrder(target.id)
          : target.kind === 'delivery'
            ? listDeliveryOrders()
            : getTableAccount(target.kind === 'counter' ? 999 : target.id);

    request
      .then((response) => {
        if (cancelled) return;
        if (target.kind === 'delivery') {
          const list = Array.isArray(response.data) ? response.data : [];
          const order = list.find((item) => Number(item.id) === Number(target.id));
          const status = String(order?.status || '').toUpperCase();
          const unavailable = !order || status === 'CLOSED' || status === 'CANCELLED';
          setAccount({ orders: unavailable ? [] : [order], groupOrderId: null, status: order?.status });
          setEmpty(unavailable);
          return;
        }
        if (target.kind === 'customer') {
          const order = response.data || {};
          const closed = String(order.status || '').toUpperCase() === 'CLOSED';
          const data = { orders: closed ? [] : [order], groupOrderId: null, status: order.status };
          if (closed || !order.id) {
            setEmpty(true);
            setAccount(data);
            return;
          }
          setAccount(data);
          return;
        }
        const data = response.data || {};
        const orders = target.kind === 'counter'
          ? (data.orders || []).filter((order) => Number(order.id) === Number(target.id) && String(order.status || 'ACTIVE').toUpperCase() !== 'CLOSED')
          : (data.orders || []);
        const closed = target.kind === 'counter'
          ? orders.length === 0
          : String(data.status || '').toUpperCase() === 'CLOSED';
        if (target.kind === 'counter') {
          data.orders = orders;
          data.groupOrderId = null;
        }
        if (closed || orders.length === 0) {
          setEmpty(true);
          setAccount(data);
          return;
        }
        setAccount(data);
      })
      .catch((err) => {
        if (cancelled) return;
        if (isEmptyAccountError(err)) {
          setEmpty(true);
          setError('');
          return;
        }
        setError(apiErrorMessage(err, 'Não foi possível carregar os pedidos.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, target, refreshKey]);

  useEffect(() => {
    if (!open) {
      setConfirmOpen(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    let cancelled = false;
    getStorePaymentConfig()
      .then((response) => {
        if (cancelled) return;
        const dto = response.data || {};
        const methods = paymentMethodsFromConfig(dto);
        const nextMethods = methods.length ? methods : FALLBACK_PAYMENT_METHODS;
        setPaymentMethods(nextMethods);
        setPaymentMethod((current) => (
          nextMethods.some((method) => method.id === current) ? current : ''
        ));
        const rate = Number(dto.serviceFeePercent);
        setServiceFeeRate(Number.isFinite(rate) && rate >= 0 && rate <= 1 ? rate : 0.1);
        const channel = target?.kind === 'comanda'
          ? 'comanda'
          : (target?.kind === 'counter' || target?.kind === 'customer' || target?.kind === 'delivery')
            ? 'counter'
            : 'table';
        setPaymentMode(channelPaymentMode(dto, channel));
      })
      .catch(() => {
        if (cancelled) return;
        setPaymentMethods(FALLBACK_PAYMENT_METHODS);
        setServiceFeeRate(0.1);
      });

    return () => {
      cancelled = true;
    };
  }, [open, target]);

  const deliveryParts = useMemo(() => {
    if (target?.kind !== 'delivery') return null;
    return (account?.orders || []).reduce((acc, order) => {
      const parts = deliveryChargeParts(order);
      let promoLabel = acc.promoLabel;
      if (parts.promo > 0) {
        const next = promoDiscountLabel(order);
        promoLabel = promoLabel && promoLabel !== next ? 'Desconto promocional' : next;
      }
      return {
        items: acc.items + parts.items,
        fee: acc.fee + parts.fee,
        promo: acc.promo + parts.promo,
        promoLabel,
      };
    }, { items: 0, fee: 0, promo: 0, promoLabel: '' });
  }, [account, target]);
  const subtotal = useMemo(
    () => (deliveryParts ? deliveryParts.items : accountSubtotal(account)),
    [account, deliveryParts],
  );
  const deliveryFee = deliveryParts ? deliveryParts.fee : 0;
  const promoDiscount = deliveryParts ? deliveryParts.promo : 0;
  const promoLabel = deliveryParts?.promoLabel || 'Desconto promocional';
  const discountValue = Math.max(0, Number(discount) || 0);
  const serviceFeePercentLabel = Math.round(serviceFeeRate * 100);
  const serviceTax = applyServiceTax ? subtotal * serviceFeeRate : 0;
  const total = Math.max(0, subtotal + serviceTax - discountValue - promoDiscount + deliveryFee);
  const itemCount = useMemo(() => countAccountItems(account), [account]);
  // A forma de pagamento é sempre registrada, inclusive em "Somente lançar", para o caixa e o dashboard.
  const canClose = !loading && !empty && itemCount > 0 && Boolean(paymentMethod);
  const methodLabel = paymentMethods.find((method) => method.id === paymentMethod)?.label
    || PAYMENT_METHOD_LABELS[paymentMethod]
    || '';
  const change = paymentMethod === 'CASH' ? cashChange(total, received) : null;
  const confirmCopy = getCloseAccountConfirmCopy(target, {
    paymentMode,
    totalLabel: formatCurrency(total),
    methodLabel,
  });

  const handleAskConfirm = () => {
    if (!canClose || !target?.id || closing) return;
    setConfirmOpen(true);
  };

  const handleCancelConfirm = () => {
    if (closing) return;
    setConfirmOpen(false);
  };

  const handleConfirm = () => {
    if (!canClose || !target?.id || closing) return;
    setConfirmOpen(false);
    setClosing(true);
    setError('');
    setPaymentStatus('PROCESSING');
    const payload = {
      paymentMethod: paymentMethod || 'OTHER',
      applyServiceTax,
      discount: discountValue,
    };
    const groupOrderId = account?.groupOrderId;
    const orderId = groupOrderId ? undefined : account?.orders?.[0]?.id;
    const clientPaymentId = newUuid();
    const intentKey = newUuid();
    const closeKey = newUuid();

    const closeAccount = () => {
      if (target.kind === 'comanda') {
        return closeComandaAccount(target.id, payload, closeKey);
      }
      if (target.kind === 'counter' || target.kind === 'delivery') {
        return closeCounterOrder(target.id, payload, closeKey);
      }
      if (target.kind === 'customer') {
        return closeCustomerOrder(target.id, payload, closeKey);
      }
      return closeTableAccount(target.id, payload, closeKey);
    };

    const settle = () => {
      if (paymentMode === 'ORDER_ONLY') {
        return Promise.resolve({ status: 'NOT_REQUIRED' });
      }
      const body = {
        clientPaymentId,
        paymentMethod: payload.paymentMethod,
        applyServiceTax,
        discount: discountValue,
      };
      if (groupOrderId) body.groupOrderId = groupOrderId;
      else if (orderId) body.orderId = orderId;
      if (paymentMode === 'INTEGRATED_PAYMENT') {
        return Promise.resolve({ status: 'CLOSE_ONLY' });
      }
      return confirmExternalPayment(body, intentKey).then((response) => response.data || {});
    };

    settle()
      .then((approved) => {
        if (paymentMode === 'MANUAL_CONFIRMATION' && !isSettledPaymentStatus(approved?.status)) {
          const held = target.kind === 'counter' || target.kind === 'delivery'
            ? 'O pedido não foi fechado.'
            : 'A conta não foi liberada.';
          throw new Error(`Pagamento não confirmado. ${held}`);
        }
        setPaymentStatus(
          paymentMode === 'ORDER_ONLY'
            ? 'NOT_REQUIRED'
            : paymentMode === 'MANUAL_CONFIRMATION'
              ? 'PAID_EXTERNALLY'
              : 'APPROVED',
        );
        return closeAccount();
      })
      .then(() => {
        setToast('Conta fechada com sucesso!');
        onPaid?.();
      })
      .catch((err) => {
        setPaymentStatus('');
        setError(apiErrorMessage(err, err?.message || 'Erro ao registrar o pagamento. A mesa não foi liberada.'));
      })
      .finally(() => setClosing(false));
  };

  return (
    <>
      <Dialog
        {...dialogProps}
        className="checkout-dialog"
        open={open}
        onClose={closing ? undefined : onClose}
        TransitionComponent={Transition}
        maxWidth="sm"
      >
        <DialogTitle className="checkout-dialog-title" sx={{ pr: 6 }}>
          <Typography variant="h5" component="span" fontWeight="bold" sx={{ color: 'var(--color-primary)' }}>
            {title}
          </Typography>
          <IconButton
            aria-label="Fechar"
            onClick={onClose}
            disabled={closing}
            sx={{
              position: 'absolute',
              right: 8,
              top: 8,
              color: 'var(--color-text-secondary)',
            }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent className="checkout-dialog-content" dividers>
          {loading && (
            <Box display="flex" justifyContent="center" py={6}>
              <CircularProgress />
            </Box>
          )}

          {!loading && error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {!loading && empty && (
            <Typography sx={{ py: 3, textAlign: 'center', color: 'var(--color-text-secondary)' }}>
              {target?.kind === 'delivery'
                ? 'Este pedido não está mais em aberto.'
                : `Nenhum pedido encontrado. ${kindLabel} liberada.`}
            </Typography>
          )}

          {!loading && account && !empty && (
            <>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 2 }}>
                <Chip
                  label={kindLabel}
                  size="small"
                  sx={{
                    backgroundColor: 'var(--color-primary)',
                    color: 'var(--color-on-primary)',
                    fontWeight: 'bold',
                  }}
                />
                {target?.kind === 'counter' && account.orders?.[0] ? (
                  <CounterPaymentBadge order={account.orders[0]} />
                ) : null}
                <Typography variant="body2" sx={{ color: 'var(--color-text-secondary)', flex: 1 }}>
                  {itemCount} {itemCount === 1 ? 'item' : 'itens'}
                  {(account.orders || []).length > 1 ? ` em ${(account.orders || []).length} pedidos` : ''}
                </Typography>
                <ThermalPrintPanel key={`${target?.kind}-${target?.id}`} account={account} placeLabel={title} />
              </Box>

              <Accordion
                key={`items-${target?.kind}-${target?.id}-${isMobile}`}
                defaultExpanded={!isMobile}
                disableGutters
                elevation={0}
                className="checkout-items"
              >
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography fontWeight="bold">Itens do pedido</Typography>
                </AccordionSummary>
                <AccordionDetails sx={{ pt: 0 }}>
                {(account.orders || []).map((order) => (
                  <Box key={order.id} className="checkout-order-block">
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
                      <Typography variant="body2" fontWeight="bold">
                        Pedido #{orderNumberLabel(order)}
                        {order.customerName ? ` · ${order.customerName}` : ''}
                      </Typography>
                      {target?.kind === 'counter' ? <CounterPaymentBadge order={order} /> : null}
                    </Box>
                    {(order.products || []).map((product, index) => {
                      const quantity = Number(product.quantity) > 0 ? Number(product.quantity) : 1;
                      const selections = resolveMandatorySelections(product);
                      return (
                        <Box key={`${order.id}-${product.id}-${index}`} className="checkout-item">
                          <Box display="flex" justifyContent="space-between" gap={2}>
                            <Typography variant="body1">
                              {quantity}x {product.name}
                            </Typography>
                            <Typography variant="body1" fontWeight="bold">
                              {formatCurrency(productLineTotal(product))}
                            </Typography>
                          </Box>
                          {selections.map((selection, selectionIndex) => (
                            <Typography
                              key={`${selection.groupName}-${selection.itemName}-${selectionIndex}`}
                              variant="body2"
                              sx={{ color: 'var(--color-text-secondary)' }}
                            >
                              {selection.groupName}: {Number(selection.quantity) > 1 ? `${selection.quantity}x ` : ''}{selection.itemName}
                              {selection.price > 0 ? ` (+${formatCurrency(selection.price)})` : ''}
                            </Typography>
                          ))}
                          {(product.extras || []).map((extra) => (
                            <Typography
                              key={extra.productExtraId || extra.name}
                              variant="body2"
                              sx={{ color: 'var(--color-text-secondary)' }}
                            >
                              Extra: {extra.name}
                              {extra.quantity > 1 ? ` x${extra.quantity}` : ''}
                              {extra.price > 0 ? ` (+${formatCurrency(extra.price)})` : ''}
                            </Typography>
                          ))}
                          {product.observation && (
                            <Typography className="checkout-item-obs" variant="body2">
                              Obs.: {product.observation}
                            </Typography>
                          )}
                        </Box>
                      );
                    })}
                    {order.observation && (
                      <Typography className="checkout-item-obs" variant="body2" sx={{ mt: 0.5 }}>
                        Observação do pedido: {order.observation}
                      </Typography>
                    )}
                    {String(order.status || '').toUpperCase() === 'CANCELLED' ? (
                      <Typography className="checkout-item-obs" variant="body2" sx={{ mt: 0.5 }}>
                        Cancelado{order.cancelReason ? `: ${order.cancelReason}` : ''}
                      </Typography>
                    ) : null}
                  </Box>
                ))}
                </AccordionDetails>
              </Accordion>

              <Box className="checkout-summary" sx={{ mt: 2 }}>
                <Box display="flex" justifyContent="space-between">
                  <Typography sx={{ color: 'var(--color-text-secondary)' }}>Subtotal</Typography>
                  <Typography>{formatCurrency(subtotal)}</Typography>
                </Box>
                {promoDiscount > 0 ? (
                  <Box display="flex" justifyContent="space-between">
                    <Typography sx={{ color: 'var(--color-text-secondary)' }}>{promoLabel}</Typography>
                    <Typography>− {formatCurrency(promoDiscount)}</Typography>
                  </Box>
                ) : null}
                {deliveryFee > 0 ? (
                  <Box display="flex" justifyContent="space-between">
                    <Typography sx={{ color: 'var(--color-text-secondary)' }}>Taxa de entrega</Typography>
                    <Typography>{formatCurrency(deliveryFee)}</Typography>
                  </Box>
                ) : null}
                <Box display="flex" justifyContent="space-between" alignItems="center" gap={2} flexWrap="wrap">
                  <FormControlLabel
                    sx={{ mr: 0 }}
                    control={
                      <Switch
                        color="primary"
                        checked={applyServiceTax}
                        onChange={(event) => setApplyServiceTax(event.target.checked)}
                      />
                    }
                    label={`Taxa de serviço (${serviceFeePercentLabel}%)`}
                  />
                  {applyServiceTax ? <Typography>{formatCurrency(serviceTax)}</Typography> : null}
                </Box>
                <Box display="flex" justifyContent="space-between" alignItems="center" gap={2}>
                  <Typography sx={{ color: 'var(--color-text-secondary)' }}>Desconto</Typography>
                  <TextField
                    type="number"
                    size="small"
                    value={discount}
                    onChange={(event) => setDiscount(event.target.value)}
                    inputProps={{ min: 0, step: '0.01', 'aria-label': 'Desconto' }}
                    InputProps={{ startAdornment: <InputAdornment position="start">R$</InputAdornment> }}
                    sx={{ maxWidth: 160 }}
                  />
                </Box>
                <Box display="flex" justifyContent="space-between" alignItems="baseline" className="checkout-total">
                  <Typography variant="h6" fontWeight="bold">
                    Total
                  </Typography>
                  <Typography variant="h5" fontWeight="bold" sx={{ color: 'var(--color-primary)' }}>
                    {formatCurrency(total)}
                  </Typography>
                </Box>
              </Box>

              <Box mt={2.5}>
                <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                  Forma de pagamento
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  value={paymentMethod}
                  onChange={(_, value) => value && setPaymentMethod(value)}
                  className="checkout-payments"
                  aria-label="Forma de pagamento"
                >
                  {paymentMethods.map((method) => (
                    <ToggleButton key={method.id} value={method.id}>
                      {method.label}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
                {!paymentMethod ? (
                  <Typography variant="body2" sx={{ mt: 1, color: 'var(--status-warning-text, #b45309)', fontWeight: 600 }}>
                    Escolha a forma de pagamento para confirmar.
                  </Typography>
                ) : null}
                {paymentMethod === 'CASH' ? (
                  <Box className="checkout-cash">
                    <TextField
                      label="Valor recebido"
                      type="number"
                      size="small"
                      value={received}
                      onChange={(event) => setReceived(event.target.value)}
                      inputProps={{ min: 0, step: '0.01' }}
                      InputProps={{ startAdornment: <InputAdornment position="start">R$</InputAdornment> }}
                      sx={{ maxWidth: 200 }}
                    />
                    {change ? (
                      <Typography
                        aria-live="polite"
                        sx={{ fontWeight: 800, color: change.missing ? 'var(--color-error, #dc2626)' : 'var(--color-success)' }}
                      >
                        {change.missing ? `Faltam ${formatCurrency(change.missing)}` : `Troco: ${formatCurrency(change.change)}`}
                      </Typography>
                    ) : null}
                  </Box>
                ) : null}
              </Box>

              {paymentStatus === 'PROCESSING' && (
                <Alert severity="info" sx={{ mt: 2 }} icon={<CircularProgress size={18} />}>
                  {paymentMode === 'ORDER_ONLY' ? 'Finalizando…' : 'Registrando pagamento…'}
                </Alert>
              )}
              {paymentMode === 'MANUAL_CONFIRMATION' && (
                <Alert severity="info" sx={{ mt: 2 }}>
                  Receba na maquininha ou no caixa e confirme aqui. O Weper não processa esta transação.
                </Alert>
              )}
              {paymentMode === 'INTEGRATED_PAYMENT' && (
                <Alert severity="info" sx={{ mt: 2 }}>
                  Cobrar no terminal Android. Só feche aqui se o pagamento já estiver aprovado.
                </Alert>
              )}
            </>
          )}
        </DialogContent>

        <DialogActions className="checkout-dialog-actions" sx={{ px: 3, py: 2, gap: 1, flexWrap: 'wrap' }}>
          <Button
            variant="outlined"
            onClick={onClose}
            disabled={closing}
            sx={{
              borderColor: 'var(--color-primary)',
              color: 'var(--color-primary)',
              backgroundColor: 'var(--color-surface)',
            }}
          >
            Fechar
          </Button>
          {onAddProducts && target?.kind !== 'delivery' ? (
            <Button variant="outlined" onClick={() => onAddProducts(target)} disabled={closing}>
              Adicionar produtos
            </Button>
          ) : null}
          {!empty && (
            <Button
              variant="contained"
              onClick={handleAskConfirm}
              disabled={!canClose || closing}
              sx={{
                backgroundColor: 'var(--color-primary)',
                color: 'var(--color-on-primary)',
                '&:hover': { backgroundColor: 'var(--color-primary-dark)' },
              }}
            >
              {closing
                ? (paymentStatus === 'PROCESSING' ? 'Registrando...' : 'Fechando...')
                : paymentMode === 'ORDER_ONLY'
                  ? `Finalizar · ${formatCurrency(total)}`
                  : paymentMode === 'MANUAL_CONFIRMATION'
                    ? `Confirmar pagamento · ${formatCurrency(total)}`
                    : 'Fechar conta'}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      <Dialog
        {...confirmDialogProps}
        className="checkout-confirm-dialog"
        open={confirmOpen}
        onClose={closing ? undefined : handleCancelConfirm}
        aria-labelledby="checkout-confirm-title"
        aria-describedby="checkout-confirm-description"
        maxWidth="xs"
      >
        <DialogTitle
          id="checkout-confirm-title"
          sx={{
            fontWeight: 700,
            color: 'var(--color-text-primary)',
            fontSize: '1.25rem',
          }}
        >
          {confirmCopy.title}
        </DialogTitle>
        <DialogContent>
          <DialogContentText
            id="checkout-confirm-description"
            sx={{
              color: 'var(--color-text-secondary)',
              fontSize: '1rem',
              lineHeight: 1.5,
            }}
          >
            {confirmCopy.description}
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, gap: 1, flexWrap: 'wrap' }}>
          <Button
            autoFocus
            variant="outlined"
            onClick={handleCancelConfirm}
            disabled={closing}
            sx={{
              borderColor: 'var(--color-primary)',
              color: 'var(--color-primary)',
              backgroundColor: 'var(--color-surface)',
            }}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            onClick={handleConfirm}
            disabled={!canClose || closing}
            sx={{
              backgroundColor: 'var(--color-primary)',
              color: 'var(--color-on-primary)',
              '&:hover': { backgroundColor: 'var(--color-primary-dark)' },
            }}
          >
            Confirmar
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3000}
        onClose={() => setToast('')}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert onClose={() => setToast('')} severity="success" sx={{ width: '100%' }}>
          {toast}
        </Alert>
      </Snackbar>
    </>
  );
}
