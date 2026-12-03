import { useState } from 'react';
import { Alert, Box, Button, Dialog, DialogContent, TextField, Typography } from '@mui/material';
import { formatCurrency } from '../../../services/accessControl';
import { reportManualPixPayment } from '../../../services/deliveryPaymentService';
import { buildWhatsAppUrl } from '../orderTrackingConfig';
import './ManualPixCheckout.css';

const STEPS = [
  'Copie a chave Pix.',
  'Abra o aplicativo do seu banco.',
  'Confira o nome do beneficiário e informe o valor exato do pedido.',
  'Realize o pagamento.',
  'Retorne e informe que realizou o pagamento.',
];

export function manualPixReceiptMessage(orderCode, amount) {
  return `olá, realizei o pedido ${String(orderCode || '').trim()} de valor ${formatCurrency(amount)}.`;
}

export function manualPixReceiptWhatsAppUrl(phone, orderCode, amount) {
  const base = buildWhatsAppUrl(phone);
  if (!base) return null;
  return `${base}?text=${encodeURIComponent(manualPixReceiptMessage(orderCode, amount))}`;
}

const IN_PRODUCTION = new Set(['IN_PREPARATION', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED']);

export function manualPixCustomerConfirmed(financialStatus, trackingStatus) {
  const financial = String(financialStatus || '').toUpperCase();
  const tracking = String(trackingStatus || '').toUpperCase();
  if (financial === 'CANCELLED' || tracking === 'CANCELLED') return false;
  if (financial === 'APPROVED' || financial === 'PAID' || financial === 'PAID_EXTERNALLY') return true;
  return IN_PRODUCTION.has(tracking);
}

export function pixAmountToCopy(amount) {
  const number = Number(amount);
  if (!Number.isFinite(number)) return '';
  return number.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export async function copyText(value) {
  const text = String(value || '');
  if (!text) return false;
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* segue para o campo temporário */
    }
  }
  const input = document.createElement('textarea');
  input.value = text;
  input.setAttribute('readonly', '');
  input.style.position = 'fixed';
  input.style.top = '0';
  input.style.left = '-9999px';
  document.body.appendChild(input);
  input.focus();
  input.select();
  const copied = document.execCommand('copy');
  document.body.removeChild(input);
  return copied;
}

export default function ManualPixCheckout({
  open = true,
  embedded = false,
  orderCode,
  payment,
  slug,
  orderId,
  publicToken,
  storePhone,
  trackingStatus,
  onClose,
  onReported,
}) {
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [localStatus, setLocalStatus] = useState('');
  const incoming = String(payment?.financialStatus || '').toUpperCase();
  const status = (incoming === 'APPROVED' || incoming === 'PAID' || incoming === 'CANCELLED')
    ? incoming
    : (localStatus || incoming);
  const reported = status === 'PENDING_CONFIRMATION' || status === 'APPROVED' || status === 'PAID' || status === 'PAID_EXTERNALLY';
  const confirmed = manualPixCustomerConfirmed(status, trackingStatus);
  const receiptUrl = manualPixReceiptWhatsAppUrl(storePhone, orderCode, payment?.amount);

  const copyKey = async () => {
    const ok = await copyText(payment?.pixKey).catch(() => false);
    setNotice(ok ? 'Chave Pix copiada com sucesso!' : 'Não foi possível copiar a chave.');
  };

  const copyAmount = async () => {
    const ok = await copyText(pixAmountToCopy(payment?.amount)).catch(() => false);
    setNotice(ok ? 'Valor copiado com sucesso!' : 'Não foi possível copiar o valor.');
  };

  const report = async () => {
    if (!slug || !orderId || !publicToken || sending || reported) return;
    setSending(true);
    setError('');
    try {
      const response = await reportManualPixPayment(slug, orderId, publicToken);
      setLocalStatus(String(response.data?.financialStatus || 'PENDING_CONFIRMATION').toUpperCase());
      setNotice('O estabelecimento vai conferir o pagamento.');
      onReported?.(response.data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Não foi possível registrar o aviso.');
    } finally {
      setSending(false);
    }
  };

  const body = (
    <Box className="manual-pix-checkout">
      <Typography className="manual-pix-kicker" component="p">Pix</Typography>
      <Typography className="manual-pix-title" component="h2">Realize seu pagamento</Typography>
      <Typography className="manual-pix-order">Pedido #{orderCode}</Typography>
      <Typography className="manual-pix-amount">{formatCurrency(payment?.amount)}</Typography>
      <Typography className="manual-pix-line">Beneficiário: {payment?.beneficiaryName}</Typography>
      <Typography className="manual-pix-line">Tipo da chave: {payment?.keyTypeLabel}</Typography>
      <TextField
        label="Chave Pix"
        value={payment?.pixKey || ''}
        fullWidth
        InputProps={{ readOnly: true }}
        inputProps={{ 'aria-label': 'Chave Pix', readOnly: true }}
      />
      <Box className="manual-pix-actions">
        <Button variant="contained" onClick={copyKey}>Copiar chave Pix</Button>
        <Button variant="outlined" onClick={copyAmount}>Copiar valor</Button>
      </Box>
      {notice ? <Alert severity="success">{notice}</Alert> : null}
      <ol className="manual-pix-steps">
        {STEPS.map((step) => <li key={step}>{step}</li>)}
      </ol>
      {confirmed ? null : (
        <Alert severity="warning" sx={{ bgcolor: '#FFFBEB', color: '#92400E', '& .MuiAlert-icon': { color: '#D97706' } }}>
          Seu pagamento será conferido pelo estabelecimento. A confirmação não é automática.
        </Alert>
      )}
      {error ? <Alert severity="error">{error}</Alert> : null}
      <Box className="manual-pix-followup">
        {confirmed ? (
          <Button className="manual-pix-confirmed" variant="contained" disabled>
            Pagamento confirmado
          </Button>
        ) : (
          <Button variant="contained" color="primary" disabled={sending || reported} onClick={report}>
            {reported ? 'Aguardando conferência' : sending ? 'Enviando...' : 'Já realizei o pagamento'}
          </Button>
        )}
        {receiptUrl ? (
          <Button
            className="manual-pix-whatsapp"
            variant="outlined"
            component="a"
            href={receiptUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Enviar comprovante WhatsApp
          </Button>
        ) : null}
      </Box>
      {!embedded && onClose ? (
        <Button onClick={onClose}>Acompanhar pedido</Button>
      ) : null}
    </Box>
  );

  if (embedded) return body;
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogContent>{body}</DialogContent>
    </Dialog>
  );
}
