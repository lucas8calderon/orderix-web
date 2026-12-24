import React, { useEffect, useState } from 'react';
import { Box, Button, Checkbox, FormControlLabel, IconButton, MenuItem, Paper, Stack, Switch, TextField, Typography } from '@mui/material';
import { Trash2 } from 'lucide-react';

const SWITCHES = [
  ['enabled', 'Motor de crescimento ligado'],
  ['goalsEnabled', 'Avisos dos marcos da meta'],
  ['monthCloseEnabled', 'Fechamento do mês sem a meta'],
  ['offersEnabled', 'Ofertas do Weper Connect nos avisos'],
  ['renewalOfferEnabled', 'Oferta antes do Pix da renovação (não depende do motor)'],
  ['recoveryOfferEnabled', 'Anunciar recompra por WhatsApp (ligar só depois de homologada)'],
];
const NUMBERS = [
  ['offerIntervalDays', 'Dias entre ofertas'],
  ['promptGapHours', 'Horas entre avisos'],
  ['monthCloseDays', 'Fechamento até o dia'],
  ['attributionDays', 'Dias para atribuir a venda'],
];

export function MasterGrowthSettings({ settings, busy, onSave }) {
  const [form, setForm] = useState(settings);
  useEffect(() => setForm(settings), [settings]);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const setMilestone = (index, patch) => set('milestones', form.milestones.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const submit = () => onSave({
    ...form,
    ...Object.fromEntries(NUMBERS.map(([key]) => [key, Number(form[key])])),
    milestones: form.milestones.map((row) => ({ ...row, percent: Number(row.percent) })),
  });

  return (
    <Paper elevation={0} sx={{ p: { xs: 2, sm: 2.5 }, border: '1px solid', borderColor: 'divider', borderRadius: 2.5 }}>
      <Typography component="h2" variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Configuração</Typography>
      <Stack spacing={2}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
          {SWITCHES.map(([key, label]) => (
            <FormControlLabel key={key} label={label} control={<Switch checked={Boolean(form[key])} onChange={(event) => set(key, event.target.checked)} />} />
          ))}
        </Box>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} useFlexGap flexWrap="wrap">
          <TextField select size="small" label="Quem participa" value={form.rolloutMode} onChange={(event) => set('rolloutMode', event.target.value)} sx={{ minWidth: 230 }}>
            <MenuItem value="SELECTED">Só as lojas escolhidas</MenuItem>
            <MenuItem value="ALL">Todas, menos as retiradas</MenuItem>
          </TextField>
          {NUMBERS.map(([key, label]) => (
            <TextField key={key} size="small" type="number" label={label} value={form[key]} onChange={(event) => set(key, event.target.value)} sx={{ width: { sm: 180 } }} />
          ))}
        </Stack>
        <Box>
          <Typography variant="body2" fontWeight={700} sx={{ mb: 1 }}>Marcos da meta</Typography>
          <Stack spacing={1}>
            {form.milestones.map((row, index) => (
              // eslint-disable-next-line react/no-array-index-key
              <Stack key={index} direction="row" alignItems="center" useFlexGap flexWrap="wrap" spacing={1}>
                <TextField size="small" type="number" label="%" value={row.percent} onChange={(event) => setMilestone(index, { percent: event.target.value })} sx={{ width: 90 }} />
                <FormControlLabel label="Ligado" control={<Checkbox checked={row.enabled} onChange={(event) => setMilestone(index, { enabled: event.target.checked })} />} />
                <FormControlLabel label="Com oferta" control={<Checkbox checked={row.offer} onChange={(event) => setMilestone(index, { offer: event.target.checked })} />} />
                <IconButton aria-label={`Remover marco de ${row.percent}%`} onClick={() => set('milestones', form.milestones.filter((_, i) => i !== index))}><Trash2 size={18} /></IconButton>
              </Stack>
            ))}
          </Stack>
          <Button size="small" sx={{ mt: 1 }} onClick={() => set('milestones', [...form.milestones, { percent: '', enabled: true, offer: false }])}>Adicionar marco</Button>
        </Box>
        <Button variant="contained" disabled={busy} onClick={submit} sx={{ alignSelf: 'flex-start' }}>Salvar configuração</Button>
      </Stack>
    </Paper>
  );
}
