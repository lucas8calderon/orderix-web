import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, InputAdornment, Stack, TextField } from '@mui/material';
import { formatCurrency } from '../../../services/accessControl';
import { apiErrorMessage } from '../../../services/deliveryRouteApi';
import { newKey } from '../../../services/finance';
import { formatCurrencyInput, parseCurrencyInput } from '../../../utils/currencyInput';
import { storeToday } from '../dashboard-gerencial/dashboardPeriod';

export const METHODS = {
  PIX: 'Pix', DEBIT: 'Débito', CREDIT: 'Crédito', VOUCHER: 'Voucher', OTHER: 'Outros', MANUAL_PIX: 'Pix manual',
  PIX_ONLINE: 'Pix online', CARD_ONLINE: 'Cartão online', CASH: 'Dinheiro', MARKETPLACE: 'Pago no aplicativo',
};
export const MARKETPLACES = { IFOOD: 'iFood', FOOD99: '99Food', KEETA: 'Keeta' };
export const SOURCES = {
  CONFIRMED: { label: 'Confirmado', tone: 'success' }, ESTIMATED: { label: 'Estimado', tone: 'info' },
  PENDING: { label: 'Pendente', tone: 'warning' },
};
export const STATUS = {
  PENDING: { label: 'Pendente', tone: 'neutral' }, PARTIAL: { label: 'Parcial', tone: 'info' },
  PAID: { label: 'Paga', tone: 'success' }, LATE: { label: 'Vencida', tone: 'danger' },
  CANCELLED: { label: 'Cancelada', tone: 'neutral' }, RECEIVED: { label: 'Recebido', tone: 'success' },
  EXPECTED: { label: 'Previsto', tone: 'neutral' },
};

export const money = (value) => (value == null ? '—' : formatCurrency(value));
export const percent = (value) => (value == null ? '—'
  : `${Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`);
export const errorText = (error) => apiErrorMessage(error, 'Não foi possível concluir. Tente novamente.');

/** Primeiro e último dia de um mês "aaaa-mm". */
export function monthRange(month = storeToday().slice(0, 7)) {
  const [year, number] = month.split('-').map(Number);
  return { from: `${month}-01`, to: `${month}-${new Date(Date.UTC(year, number, 0)).getUTCDate()}` };
}

/** Busca ao abrir e quando `key` muda. Resposta atrasada de uma busca antiga é descartada. */
export function useLoad(load, key = '') {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const latest = useRef(load);
  latest.current = load;
  const turn = useRef(0);
  const reload = useCallback(() => {
    turn.current += 1;
    const mine = turn.current;
    setState((current) => ({ ...current, loading: true, error: '' }));
    return Promise.resolve().then(() => latest.current())
      .then((data) => { if (mine === turn.current) setState({ data, error: '', loading: false }); })
      .catch((error) => { if (mine === turn.current) setState({ data: null, error: errorText(error), loading: false }); });
  }, []);
  useEffect(() => { reload(); return () => { turn.current += 1; }; }, [reload, key]);
  return { ...state, reload };
}

export function LoadError({ message, onRetry }) {
  return <Alert severity="error" action={<Button color="inherit" size="small" onClick={onRetry}>Tentar de novo</Button>}>{message}</Alert>;
}

export function MoneyField({ value, onChange, ...props }) {
  return (
    <TextField
      fullWidth
      placeholder="0,00"
      InputLabelProps={{ shrink: true }}
      inputProps={{ inputMode: 'numeric' }}
      InputProps={{ startAdornment: <InputAdornment position="start">R$</InputAdornment> }}
      {...props}
      value={formatCurrencyInput(value)}
      onChange={(event) => onChange(parseCurrencyInput(event.target.value, { maxDigits: 9 }))}
    />
  );
}

export function DateField(props) {
  return <TextField fullWidth type="date" InputLabelProps={{ shrink: true }} {...props} />;
}

/** Percentual digitado com vírgula. Nulo quando não é um número de 0 a 100. */
export function parsePercent(text) {
  const clean = String(text ?? '').trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,3})?$/.test(clean)) return null;
  const value = Number(clean);
  return value <= 100 ? value : null;
}

/** Diálogo com envio protegido: uma chave por abertura, sem clique duplo e com o erro na própria janela. */
export function FormDialog({ title, submitLabel = 'Salvar', danger = false, disabled, onSubmit, onClose, children }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const key = useRef(null);
  const titleId = useId();
  if (!key.current) key.current = newKey();

  const submit = async (event) => {
    event.preventDefault();
    if (busy || disabled) return;
    setBusy(true);
    setError('');
    try {
      await onSubmit(key.current);
      onClose();
    } catch (failure) {
      // O servidor recusou: a próxima tentativa é outro pedido. Sem resposta, a chave se repete de propósito.
      if (failure?.response) key.current = newKey();
      setError(errorText(failure));
      setBusy(false);
    }
  };

  return (
    <Dialog open fullWidth PaperProps={{ sx: { maxWidth: 560 } }} onClose={busy ? undefined : onClose} aria-labelledby={titleId}>
      <form onSubmit={submit} noValidate>
        <DialogTitle id={titleId}>{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            {children}
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={busy}>Voltar</Button>
          <Button type="submit" variant="contained" color={danger ? 'error' : 'primary'} disabled={busy || disabled}>
            {busy ? 'Salvando...' : submitLabel}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function Panel({ title, description, actions, children }) {
  return (
    <section className="finance-panel" aria-label={title}>
      {title && (
        <header className="finance-panel__head">
          <div><h2>{title}</h2>{description && <p>{description}</p>}</div>
          {actions && <div className="finance-actions">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, negative }) {
  return (
    <div className="finance-stat">
      <dt>{label}</dt>
      <dd className={`finance-stat__value ${negative ? 'is-negative' : ''}`}>{value}</dd>
      {hint && <dd className="finance-stat__hint">{hint}</dd>}
    </div>
  );
}

/** Eixo do gráfico: "12 mil". */
export const compact = (value) => Number(value).toLocaleString('pt-BR', { notation: 'compact' });
