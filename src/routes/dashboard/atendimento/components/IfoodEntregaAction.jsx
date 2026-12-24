import * as React from 'react';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material';
import { formatCurrency } from '../../../../services/accessControl';
import {
  answerShippingAddressChange,
  cancelOrderShipping,
  describeAddressChange,
  fetchOrderShipping,
  fetchShippingCancellationReasons,
  isShippingActive,
  quoteOrderShipping,
  requestOrderShipping,
  shippingErrorMessage,
} from '../../../../services/ifoodEntrega';

function minutesRange(quote) {
  if (quote?.minMinutes == null) return '';
  if (quote.maxMinutes == null || quote.maxMinutes === quote.minMinutes) return `${quote.minMinutes} min`;
  return `${quote.minMinutes} a ${quote.maxMinutes} min`;
}

/** iFood Entrega no card do pedido de delivery: chamar, acompanhar e cancelar o entregador iFood. */
export function IfoodEntregaAction({ order, refreshKey = 0 }) {
  const orderId = order?.id;
  const [shipping, setShipping] = useState(null);
  const [quote, setQuote] = useState(null);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [preparation, setPreparation] = useState('15');
  const [cardBrand, setCardBrand] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reasons, setReasons] = useState([]);
  const [reasonCode, setReasonCode] = useState('');

  const load = useCallback(() => {
    if (!orderId) return;
    fetchOrderShipping(orderId)
      .then(setShipping)
      .catch(() => {});
  }, [orderId]);

  useEffect(() => { load(); }, [load, refreshKey]);

  const openQuote = async () => {
    setError('');
    setQuote(null);
    setQuoteOpen(true);
    setBusy(true);
    try {
      const result = await quoteOrderShipping(orderId);
      setQuote(result);
      if (result?.suggestedPreparationMinutes != null) {
        setPreparation(String(Math.max(0, result.suggestedPreparationMinutes)));
      }
      const brands = (result?.paymentOptions || []).filter((option) => option.method === result.paymentMethod && option.brand);
      setCardBrand(brands[0]?.brand || '');
    } catch (err) {
      setError(shippingErrorMessage(err, 'Não foi possível consultar o iFood Entrega.'));
    } finally {
      setBusy(false);
    }
  };

  const confirmRequest = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await requestOrderShipping(orderId, {
        quoteId: quote.quoteId,
        preparationMinutes: preparation === '' ? null : Number(preparation),
        cardBrand: quote.needsCardBrand ? cardBrand : null,
      });
      setShipping(result);
      setQuoteOpen(false);
    } catch (err) {
      setError(shippingErrorMessage(err, 'O iFood não aceitou a chamada do entregador.'));
      load();
    } finally {
      setBusy(false);
    }
  };

  const openCancel = async () => {
    setError('');
    setReasonCode('');
    setReasons([]);
    setCancelOpen(true);
    setBusy(true);
    try {
      setReasons(await fetchShippingCancellationReasons(orderId));
    } catch (err) {
      setError(shippingErrorMessage(err, 'Não foi possível carregar os motivos de cancelamento.'));
    } finally {
      setBusy(false);
    }
  };

  const confirmCancel = async () => {
    const reason = reasons.find((item) => item.code === reasonCode);
    setBusy(true);
    setError('');
    try {
      setShipping(await cancelOrderShipping(orderId, reasonCode, reason?.description));
      setCancelOpen(false);
    } catch (err) {
      setError(shippingErrorMessage(err, 'O iFood não aceitou o cancelamento.'));
    } finally {
      setBusy(false);
    }
  };

  const answerAddress = async (accept) => {
    setBusy(true);
    setError('');
    try {
      setShipping(await answerShippingAddressChange(orderId, accept));
    } catch (err) {
      setError(shippingErrorMessage(err, 'Não foi possível responder a troca de endereço.'));
    } finally {
      setBusy(false);
    }
  };

  const active = isShippingActive(shipping);
  const cardBrands = (quote?.paymentOptions || [])
    .filter((option) => option.method === quote?.paymentMethod && option.brand)
    .map((option) => option.brand);

  return (
    <Box sx={{ px: 1, py: 0.75, borderTop: '1px solid', borderColor: 'divider' }}>
      {shipping ? (
        <Box sx={{ mb: active ? 0.75 : 0.5 }}>
          <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
            <Typography variant="body2" fontWeight={700}>Entregador iFood</Typography>
            <Chip size="small" label={shipping.statusLabel} color={shipping.status === 'FAILED' ? 'error' : 'default'} />
            {shipping.simulated ? <Chip size="small" variant="outlined" label="Teste" /> : null}
          </Box>
          {active && shipping.pickupCode ? (
            <Typography variant="body2">Código de coleta: <strong>{shipping.pickupCode}</strong></Typography>
          ) : null}
          {active && shipping.dropCode ? (
            <Typography variant="body2">Código para o cliente: <strong>{shipping.dropCode}</strong></Typography>
          ) : null}
          {shipping.errorMessage ? (
            <Typography variant="body2" color="error">{shipping.errorMessage}</Typography>
          ) : null}
          {shipping.trackingUrl && active ? (
            <Button size="small" href={shipping.trackingUrl} target="_blank" rel="noopener noreferrer" sx={{ textTransform: 'none', px: 0 }}>
              Link de rastreio para o cliente
            </Button>
          ) : null}
          {shipping.addressChangePending ? (
            <Alert severity="warning" sx={{ mt: 0.5 }}>
              O cliente pediu outro endereço{describeAddressChange(shipping.addressChangeDetails)
                ? `: ${describeAddressChange(shipping.addressChangeDetails)}` : ''}. Responda em até 15 minutos.
              <Box display="flex" gap={1} mt={0.5}>
                <Button size="small" variant="contained" disableElevation disabled={busy} onClick={() => answerAddress(true)}>Aceitar</Button>
                <Button size="small" disabled={busy} onClick={() => answerAddress(false)}>Recusar</Button>
              </Box>
            </Alert>
          ) : null}
        </Box>
      ) : null}
      {error && !quoteOpen && !cancelOpen ? (
        <Typography role="alert" color="error" variant="body2" sx={{ mb: 0.5 }}>{error}</Typography>
      ) : null}
      {active ? (
        shipping.status !== 'CANCELLATION_REQUESTED' && shipping.status !== 'REQUESTING' ? (
          <Button fullWidth size="small" color="error" onClick={openCancel} disabled={busy} sx={{ textTransform: 'none' }}>
            Cancelar entregador iFood
          </Button>
        ) : null
      ) : (
        <Button
          fullWidth
          variant="outlined"
          onClick={openQuote}
          disabled={busy}
          aria-label={`Chamar entregador iFood para o pedido ${orderId}`}
          sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px' }}
        >
          Chamar entregador iFood
        </Button>
      )}

      <Dialog open={quoteOpen} onClose={() => { if (!busy) setQuoteOpen(false); }} fullWidth maxWidth="xs">
        <DialogTitle>Chamar entregador iFood</DialogTitle>
        <DialogContent>
          {busy && !quote ? <Typography>Consultando o iFood...</Typography> : null}
          {error ? <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert> : null}
          {quote ? (
            <Box display="flex" flexDirection="column" gap={1.5}>
              <Box>
                <Typography variant="h6">{formatCurrency(quote.deliveryCost ?? 0)}</Typography>
                <Typography variant="body2" color="text.secondary">
                  Custo da entrega, cobrado da loja pelo iFood no repasse.
                </Typography>
                {quote.distanceMeters != null || minutesRange(quote) ? (
                  <Typography variant="body2" color="text.secondary">
                    {quote.distanceMeters != null ? `${(quote.distanceMeters / 1000).toFixed(1).replace('.', ',')} km` : ''}
                    {quote.distanceMeters != null && minutesRange(quote) ? ' · ' : ''}
                    {minutesRange(quote) ? `entrega em ${minutesRange(quote)}` : ''}
                  </Typography>
                ) : null}
              </Box>
              <TextField
                label="Tempo até o pedido ficar pronto (min)"
                type="number"
                size="small"
                value={preparation}
                onChange={(event) => setPreparation(event.target.value)}
                inputProps={{ min: 0, max: 180 }}
                helperText="O iFood manda o entregador para chegar quando o pedido estiver pronto."
              />
              {quote.needsCardBrand ? (
                cardBrands.length ? (
                  <TextField
                    select
                    size="small"
                    label="Bandeira do cartão"
                    value={cardBrand}
                    onChange={(event) => setCardBrand(event.target.value)}
                    helperText="O entregador cobra na entrega com a maquininha do iFood."
                  >
                    {cardBrands.map((brand) => <MenuItem key={brand} value={brand}>{brand}</MenuItem>)}
                  </TextField>
                ) : (
                  <Alert severity="warning">O iFood não aceita cartão na entrega para este endereço.</Alert>
                )
              ) : null}
              <Typography variant="body2" color="text.secondary">
                O entregador vai pedir ao cliente os 4 últimos dígitos do telefone na entrega. Avise o cliente.
              </Typography>
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setQuoteOpen(false)} disabled={busy}>Voltar</Button>
          <Button
            variant="contained"
            disableElevation
            onClick={confirmRequest}
            disabled={busy || !quote || (quote.needsCardBrand && !cardBrand)}
          >
            {busy && quote ? 'Chamando...' : 'Chamar entregador'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={cancelOpen} onClose={() => { if (!busy) setCancelOpen(false); }} fullWidth maxWidth="xs">
        <DialogTitle>Cancelar entregador iFood</DialogTitle>
        <DialogContent>
          {error ? <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert> : null}
          {busy && !reasons.length ? <Typography>Carregando motivos...</Typography> : null}
          {!busy && !reasons.length && !error ? (
            <Typography>O iFood não permite mais cancelar esta entrega.</Typography>
          ) : null}
          <RadioGroup value={reasonCode} onChange={(event) => setReasonCode(event.target.value)}>
            {reasons.map((reason) => (
              <FormControlLabel key={reason.code} value={reason.code} control={<Radio />} label={reason.description || reason.code} />
            ))}
          </RadioGroup>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancelOpen(false)} disabled={busy}>Voltar</Button>
          <Button variant="contained" color="error" disableElevation onClick={confirmCancel} disabled={busy || !reasonCode}>
            Cancelar entrega
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
