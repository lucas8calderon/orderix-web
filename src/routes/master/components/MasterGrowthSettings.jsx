import React, { useEffect, useState } from 'react';
import { Box, Button, Checkbox, FormControlLabel, IconButton, MenuItem, Paper, Stack, Switch, TextField, Typography } from '@mui/material';
import { Trash2 } from 'lucide-react';

const SWITCHES = [
  ['enabled', 'Motor de crescimento ligado'],
  ['goalsEnabled', 'Avisos dos marcos da meta'],
  ['recapsEnabled', 'Retrospectivas'],
  ['yearRecapEnabled', 'Retrospectiva do ano (em janeiro)'],
  ['anniversariesEnabled', 'Aniversário na Weper (30 dias, 6 meses e cada ano)'],
  ['sharingEnabled', 'Artes para compartilhar'],
  ['achievementsEnabled', 'Conquistas'],
  ['insightsEnabled', 'Sugestões no painel'],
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
  ['maxInsights', 'Máximo de sugestões'],
];
const ACHIEVEMENT_UNITS = {
  ORDERS: 'Pedidos', REVENUE: 'Faturamento (R$)', RETURNING_CUSTOMERS: 'Clientes recorrentes', GOAL_PERCENT: '% da meta',
  GOAL_STREAK: 'Meses seguidos', DAILY_REVENUE: 'Dias de venda antes',
};

export function MasterGrowthSettings({ settings, busy, onSave }) {
  const [form, setForm] = useState(settings);
  useEffect(() => setForm(settings), [settings]);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const setMilestone = (index, patch) => set('milestones', form.milestones.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const setAchievement = (code, patch) => set('achievements', form.achievements.map((row) => (row.code === code ? { ...row, ...patch } : row)));

  const submit = () => onSave({
    ...form,
    ...Object.fromEntries(NUMBERS.map(([key]) => [key, Number(form[key])])),
    milestones: form.milestones.map((row) => ({ ...row, percent: Number(row.percent) })),
    achievements: form.achievements.map((row) => ({ ...row, threshold: Number(row.threshold) })),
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
          <TextField select size="small" label="Frequência das retrospectivas" value={form.recapFrequency} onChange={(event) => set('recapFrequency', event.target.value)} sx={{ minWidth: 230 }}>
            <MenuItem value="ALL">Semanal e mensal</MenuItem>
            <MenuItem value="WEEKLY">Só semanal</MenuItem>
            <MenuItem value="MONTHLY">Só mensal</MenuItem>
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
        <Box>
          <Typography variant="body2" fontWeight={700}>Conquistas</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Mudar o alvo não retira o que a loja já conquistou.</Typography>
          <Stack spacing={1}>
            {form.achievements.map((row) => (
              <Stack key={row.code} direction="row" alignItems="center" useFlexGap flexWrap="wrap" spacing={1}>
                <TextField size="small" type="number" label={ACHIEVEMENT_UNITS[row.metric]} value={row.threshold} onChange={(event) => setAchievement(row.code, { threshold: event.target.value })} sx={{ width: 190 }} />
                <FormControlLabel label={row.title} control={<Checkbox checked={row.enabled} onChange={(event) => setAchievement(row.code, { enabled: event.target.checked })} />} />
              </Stack>
            ))}
          </Stack>
        </Box>
        <Button variant="contained" disabled={busy} onClick={submit} sx={{ alignSelf: 'flex-start' }}>Salvar configuração</Button>
      </Stack>
    </Paper>
  );
}
