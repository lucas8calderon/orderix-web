import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';
import { formatPhoneInput, isValidBrazilianPhone, phoneDigits } from '../../../utils/phoneInput';
import { identifyDeliveryCustomer } from '../../../services/deliveryCustomerService';
import { lastDeliveryCustomer, saveDeliveryCustomerSession } from '../../../services/deliveryCustomerSession';

export default function DeliveryAuthDialog({ open, onClose, onAuthenticated, purpose }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const last = lastDeliveryCustomer();
    setError('');
    setName(last?.name || '');
    setPhone(formatPhoneInput(last?.phone || ''));
  }, [open]);

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setError('');
    if (!isValidBrazilianPhone(phone)) {
      setError('Informe seu WhatsApp com DDD.');
      return;
    }
    if (!name.trim()) {
      setError('Informe seu nome.');
      return;
    }
    setSubmitting(true);
    try {
      const response = await identifyDeliveryCustomer({ name: name.trim(), phone: phoneDigits(phone) });
      saveDeliveryCustomerSession(response.data);
      onAuthenticated?.(response.data);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || 'Não foi possível continuar. Tente de novo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={submit} noValidate>
        <DialogTitle>
          {purpose === 'checkout' ? 'Quem está pedindo?' : 'Seus dados'}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Informe seu WhatsApp e seu nome para pedir e acompanhar o pedido. Não precisa de senha.
          </Typography>
          {error ? <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert> : null}
          <TextField
            fullWidth
            label="WhatsApp"
            type="tel"
            sx={{ mb: 1.5 }}
            value={phone}
            placeholder="(11) 98888-8888"
            autoComplete="tel-national"
            inputProps={{ inputMode: 'tel', maxLength: 15 }}
            onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
          />
          <TextField
            fullWidth
            label="Nome"
            value={name}
            autoComplete="name"
            inputProps={{ maxLength: 120 }}
            onChange={(e) => setName(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant="contained" disabled={submitting}>
            {submitting ? 'Aguarde...' : 'Continuar'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
