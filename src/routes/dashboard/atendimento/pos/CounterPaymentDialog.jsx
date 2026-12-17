import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { formatCurrency } from '../../../../services/accessControl';
import { cashChange } from '../components/CheckoutDialog';

/**
 * Venda balcão: a forma de pagamento é obrigatória antes de enviar.
 * O pedido só é criado (e vai para a cozinha) depois que o operador confirma aqui.
 */
export function CounterPaymentDialog({
  open,
  total,
  methods = [],
  saving = false,
  error = '',
  pendingLabel = '',
  onCancel,
  onConfirm,
}) {
  const [method, setMethod] = useState('');
  const [received, setReceived] = useState('');

  useEffect(() => {
    if (!open) return;
    setMethod((current) => (methods.some((entry) => entry.id === current) ? current : ''));
    setReceived('');
  }, [open, methods]);

  const change = method === 'CASH' ? cashChange(total, received) : null;
  const missing = Boolean(change?.missing);
  const canConfirm = Boolean(method) && !missing && !saving;
  const totalLabel = formatCurrency(total);

  const confirm = () => {
    if (!canConfirm) return;
    onConfirm?.({ method, change: change?.change || 0 });
  };

  return (
    <Dialog
      open={open}
      onClose={saving ? undefined : onCancel}
      fullWidth
      maxWidth="xs"
      aria-labelledby="counter-payment-title"
    >
      <DialogTitle id="counter-payment-title" sx={{ fontWeight: 800 }}>
        Forma de pagamento
      </DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 2 }}>
          <Typography color="text.secondary">Total</Typography>
          <Typography sx={{ fontSize: 24, fontWeight: 800 }}>{totalLabel}</Typography>
        </Box>
        <ToggleButtonGroup
          exclusive
          value={method}
          onChange={(_, value) => {
            if (value) setMethod(value);
          }}
          aria-label="Forma de pagamento"
          sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1 }}
        >
          {methods.map((entry) => (
            <ToggleButton
              key={entry.id}
              value={entry.id}
              disabled={saving}
              sx={{
                textTransform: 'none',
                fontWeight: 700,
                borderRadius: '10px !important',
                border: '1px solid var(--color-border) !important',
                '&.Mui-selected': {
                  color: '#fff',
                  backgroundColor: 'var(--color-primary)',
                  borderColor: 'var(--color-primary) !important',
                },
                '&.Mui-selected:hover': { backgroundColor: 'var(--color-primary-dark, #1D4ED8)' },
              }}
            >
              {entry.label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        {method === 'CASH' ? (
          <Box sx={{ mt: 2 }}>
            <TextField
              fullWidth
              label="Valor recebido (opcional)"
              value={received}
              onChange={(event) => setReceived(event.target.value)}
              inputProps={{ inputMode: 'decimal' }}
              disabled={saving}
              error={missing}
              helperText={missing
                ? `Faltam ${formatCurrency(change.missing)}`
                : change
                  ? `Troco: ${formatCurrency(change.change)}`
                  : 'Informe para calcular o troco.'}
            />
          </Box>
        ) : null}
        {error ? (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        ) : null}
        {pendingLabel ? (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            {pendingLabel}
          </Typography>
        ) : null}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button onClick={onCancel} disabled={saving} sx={{ textTransform: 'none' }}>
          Voltar
        </Button>
        <Button
          variant="contained"
          disableElevation
          onClick={confirm}
          disabled={!canConfirm}
          sx={{ textTransform: 'none', fontWeight: 800, borderRadius: '10px' }}
        >
          {saving ? 'Enviando...' : `Confirmar e enviar · ${totalLabel}`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
