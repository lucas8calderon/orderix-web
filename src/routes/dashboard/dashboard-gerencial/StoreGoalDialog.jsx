import React, { useEffect, useState } from 'react';
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, InputAdornment, Stack, Switch, TextField, Typography,
} from '@mui/material';
import { getGrowthPreferences, saveGrowthPreferences } from '../../../services/growthService';
import { formatCurrencyInput, parseCurrencyInput } from '../../../utils/currencyInput';

/** Montada só enquanto aberta, para sempre partir do valor salvo. */
export function StoreGoalDialog({ goal, onClose, onSave }) {
  const [value, setValue] = useState(Number(goal.target) || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [offers, setOffers] = useState(null);

  // Sem resposta, a opção não aparece e a meta continua editável.
  useEffect(() => {
    let alive = true;
    Promise.resolve().then(getGrowthPreferences)
      .then((data) => { if (alive && typeof data?.commercialMessages === 'boolean') setOffers(data.commercialMessages); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const changeOffers = async (event) => {
    const next = event.target.checked;
    setOffers(next);
    try {
      await saveGrowthPreferences(next);
    } catch {
      setOffers(!next);
      setError('Não foi possível salvar a preferência de ofertas.');
    }
  };

  const invalid = value === 0;
  const removing = value === '' && Number(goal.target) > 0;
  const helper = (invalid && 'A meta precisa ser maior que zero.') || (removing && 'Ao salvar em branco, a meta é removida.') || '';

  const submit = async (event) => {
    event.preventDefault();
    if (invalid || saving) return;
    setSaving(true);
    setError('');
    try {
      await onSave(value === '' ? null : value);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || 'Não foi possível salvar a meta. Tente novamente.');
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="xs" aria-labelledby="store-goal-title">
      <form onSubmit={submit} noValidate>
        <DialogTitle id="store-goal-title">Meta do mês</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5}>
            <Typography variant="body2" color="text.secondary">
              A meta vale para todos os meses, e o progresso recomeça a cada mês. Você pode mudar quando quiser.
            </Typography>
            <TextField
              fullWidth
              autoFocus
              label="Quanto quer faturar"
              value={formatCurrencyInput(value)}
              placeholder="0,00"
              error={invalid}
              helperText={helper}
              disabled={saving}
              onChange={(event) => setValue(parseCurrencyInput(event.target.value, { maxDigits: 9 }))}
              InputLabelProps={{ shrink: true }}
              inputProps={{ inputMode: 'numeric' }}
              InputProps={{ startAdornment: <InputAdornment position="start">R$</InputAdornment> }}
            />
            {offers !== null && (
              <FormControlLabel
                control={<Switch checked={offers} onChange={changeOffers} />}
                label="Receber sugestões de módulos da Weper"
              />
            )}
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" variant="contained" disabled={invalid || saving}>{saving ? 'Salvando...' : 'Salvar'}</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
