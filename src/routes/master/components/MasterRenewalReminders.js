import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { getRenewalReminderMetrics } from '../service/financeAdminService';

const METRICS = [
  ['shown', 'Pop-ups exibidos'],
  ['closed', 'Fechados'],
  ['later', 'Lembrar mais tarde'],
  ['renewClicks', 'Cliques em renovar'],
  ['earlyRenewals', 'Renovações antecipadas'],
  ['dueDayRenewals', 'Renovações no dia'],
  ['lateRenewals', 'Renovações após o vencimento'],
  ['reminderConversions', 'Pagas depois do clique'],
  ['connectContracts', 'Weper Connect na renovação'],
];

/** Resultado dos lembretes de renovação. Só contagens, sem dado de loja nem de pagamento. */
export default function MasterRenewalReminders() {
  const [period, setPeriod] = useState({ from: '', to: '' });
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async (current) => {
    setError('');
    try {
      const next = await getRenewalReminderMetrics(current);
      setData(next);
      setPeriod({ from: next?.from || '', to: next?.to || '' });
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Não foi possível carregar os lembretes de renovação.');
    }
  }, []);

  useEffect(() => { load({}); }, [load]);

  return (
    <Paper sx={{ p: 3, borderRadius: 2.5 }}>
      <Typography variant="h6">Lembretes de renovação</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Renovações por Pix. A cobrança automática no cartão não entra na conta.
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
        <TextField size="small" type="date" label="De" InputLabelProps={{ shrink: true }} value={period.from} onChange={(e) => setPeriod((p) => ({ ...p, from: e.target.value }))} />
        <TextField size="small" type="date" label="Até" InputLabelProps={{ shrink: true }} value={period.to} onChange={(e) => setPeriod((p) => ({ ...p, to: e.target.value }))} />
        <Button variant="outlined" onClick={() => load(period)}>Filtrar</Button>
      </Stack>
      {error ? <Alert severity="error">{error}</Alert> : null}
      {data ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(5, 1fr)' }, gap: 1.5 }}>
          {METRICS.map(([key, label]) => (
            <Paper key={key} variant="outlined" sx={{ p: 1.5 }}>
              <Typography variant="caption" color="text.secondary">{label}</Typography>
              <Typography variant="h6">{data[key] ?? '—'}</Typography>
            </Paper>
          ))}
        </Box>
      ) : null}
    </Paper>
  );
}
