import React, { useEffect, useState } from 'react';
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  FormControlLabel, MenuItem, Paper, Stack, Switch, TextField, Typography,
} from '@mui/material';
import { formatDate } from '../../../services/accessControl';
import { moneyInput, parseMoney } from './addonAdmin';

/** Preço, abertura da oferta e quais lojas precisam do módulo. O que afeta lojas em uso pede confirmação. */
export function MasterAddonSettings({ settings, busy, onSave, panelSx }) {
  const [form, setForm] = useState({});
  const [invalid, setInvalid] = useState('');
  const [confirming, setConfirming] = useState(null);

  useEffect(() => {
    setForm({
      monthlyPrice: moneyInput(settings.monthlyPrice),
      salesEnabled: settings.salesEnabled,
      enforcementMode: settings.enforcementMode,
      enforcementStartsOn: settings.enforcementStartsOn || '',
      suspendPolling: settings.suspendPolling,
      suspendPollingAfterDays: String(settings.suspendPollingAfterDays),
    });
  }, [settings]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  function submit() {
    const monthlyPrice = parseMoney(form.monthlyPrice);
    if (!monthlyPrice) {
      setInvalid('Informe o preço mensal, como 19,99.');
      return;
    }
    setInvalid('');
    const body = {
      monthlyPrice,
      salesEnabled: form.salesEnabled,
      enforcementMode: form.enforcementMode,
      enforcementStartsOn: form.enforcementStartsOn || null,
      clearEnforcementStart: !form.enforcementStartsOn,
      suspendPolling: form.suspendPolling,
      suspendPollingAfterDays: Number(form.suspendPollingAfterDays) || settings.suspendPollingAfterDays,
    };
    const opensSales = body.salesEnabled && !settings.salesEnabled;
    const enforcesAll = body.enforcementMode === 'ALL'
      && (settings.enforcementMode !== 'ALL' || (form.enforcementStartsOn || '') !== (settings.enforcementStartsOn || ''));
    const pausesIfood = body.suspendPolling && !settings.suspendPolling;
    if (opensSales || enforcesAll || pausesIfood) {
      setConfirming({ body, opensSales, enforcesAll, pausesIfood });
      return;
    }
    onSave(body);
  }

  return (
    <Paper elevation={0} sx={panelSx}>
      <Typography component="h2" variant="subtitle1" fontWeight={700}>Venda e exigência</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        O preço vale para novas contratações. Contratos atuais mantêm o valor contratado.
      </Typography>
      {invalid ? <Alert severity="error" role="alert" sx={{ mb: 2 }}>{invalid}</Alert> : null}
      <Stack spacing={2}>
        <FormControlLabel
          control={<Switch checked={Boolean(form.salesEnabled)} onChange={(event) => set('salesEnabled', event.target.checked)} />}
          label="Oferta aberta para contratação"
        />
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} useFlexGap flexWrap="wrap">
          <TextField
            size="small"
            label="Preço mensal (R$)"
            value={form.monthlyPrice ?? ''}
            inputProps={{ inputMode: 'decimal' }}
            onChange={(event) => set('monthlyPrice', event.target.value)}
            sx={{ width: { sm: 170 } }}
          />
          <TextField
            select
            size="small"
            label="Lojas sujeitas ao módulo"
            value={form.enforcementMode ?? 'OFF'}
            onChange={(event) => set('enforcementMode', event.target.value)}
            sx={{ minWidth: 240 }}
          >
            <MenuItem value="OFF">Nenhuma</MenuItem>
            <MenuItem value="SELECTED">Só as escolhidas uma a uma</MenuItem>
            <MenuItem value="ALL">Todas</MenuItem>
          </TextField>
          <TextField
            type="date"
            size="small"
            InputLabelProps={{ shrink: true }}
            label="A partir de"
            value={form.enforcementStartsOn ?? ''}
            onChange={(event) => set('enforcementStartsOn', event.target.value)}
          />
        </Stack>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
          <FormControlLabel
            control={<Switch checked={Boolean(form.suspendPolling)} onChange={(event) => set('suspendPolling', event.target.checked)} />}
            label="Pausar o recebimento do iFood de quem perdeu o módulo"
          />
          {form.suspendPolling ? (
            <TextField
              size="small"
              type="number"
              label="Depois de (dias)"
              value={form.suspendPollingAfterDays ?? ''}
              inputProps={{ min: 1, max: 60 }}
              onChange={(event) => set('suspendPollingAfterDays', event.target.value)}
              sx={{ width: { sm: 150 } }}
            />
          ) : null}
        </Stack>
        <Button variant="contained" disabled={busy} onClick={submit} sx={{ alignSelf: 'flex-start' }}>Salvar configuração</Button>
      </Stack>

      <Dialog open={Boolean(confirming)} onClose={() => setConfirming(null)} PaperProps={{ sx: { maxWidth: 520 } }} aria-labelledby="addon-confirm-title">
        <DialogTitle id="addon-confirm-title">Confirmar a mudança</DialogTitle>
        <DialogContent>
          {confirming?.opensSales ? (
            <DialogContentText>
              A oferta passa a aparecer na contratação inicial e para as lojas sujeitas ao módulo. Só quem aceitar é cobrado.
            </DialogContentText>
          ) : null}
          {confirming?.enforcesAll ? (
            <DialogContentText sx={{ mt: 1 }}>
              Todas as lojas sem o módulo ou cortesia perdem o acesso ao WhatsApp e às integrações{' '}
              {form.enforcementStartsOn ? `a partir de ${formatDate(form.enforcementStartsOn)}` : 'agora'}.
            </DialogContentText>
          ) : null}
          {confirming?.pausesIfood ? (
            <DialogContentText sx={{ mt: 1 }}>
              Sem consultar pedidos, a loja pode aparecer fechada no iFood.
            </DialogContentText>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(null)}>Voltar</Button>
          <Button variant="contained" onClick={() => { onSave(confirming.body); setConfirming(null); }}>Confirmar</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}
