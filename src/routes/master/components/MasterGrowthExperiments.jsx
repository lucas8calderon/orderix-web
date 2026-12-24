import React, { useState } from 'react';
import { Box, Button, Chip, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { offerCopy } from '../../dashboard/growth/growthCopy';
import { createGrowthExperiment, deleteGrowthExperiment, endGrowthExperiment, startGrowthExperiment } from '../service/growthAdminService';

const REASONS = {
  ATTENDANCE: 'Atendimento no WhatsApp', CHANNELS: 'Pedidos do iFood no painel', GOAL_GAP: 'Mês fechado sem a meta', INACTIVE_CUSTOMERS: 'Clientes sem comprar',
};
const STATUS = { DRAFT: ['Rascunho', 'default'], RUNNING: ['Em andamento', 'primary'], ENDED: ['Encerrado', 'default'] };
const EMPTY = { name: '', reason: 'ATTENDANCE', titleB: '', textB: '', shareB: 50 };

function current(reason) {
  return offerCopy({ type: 'MONTH_CLOSED', percent: 0, offer: { reason, inactiveCustomers: 12 } });
}

function rate(row) {
  return row.offers === 0 ? '—' : `${((row.clicks / row.offers) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
}

function Experiment({ row, busy, run }) {
  const [label, color] = STATUS[row.status];
  return (
    <Box sx={{ pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
      <Stack direction="row" alignItems="center" spacing={1} useFlexGap flexWrap="wrap">
        <Typography component="h3" variant="body1" fontWeight={700}>{row.name}</Typography>
        <Chip size="small" label={label} color={color} />
        <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>{REASONS[row.reason]} · texto B para {row.shareB}% das lojas</Typography>
        {row.status === 'DRAFT' ? (
          <>
            <Button size="small" disabled={busy} onClick={() => run(() => deleteGrowthExperiment(row.id), 'Rascunho excluído.')}>Excluir</Button>
            <Button size="small" variant="outlined" disabled={busy} onClick={() => run(() => startGrowthExperiment(row.id), 'Teste iniciado.')}>Iniciar</Button>
          </>
        ) : null}
        {row.status === 'RUNNING' ? <Button size="small" variant="outlined" disabled={busy} onClick={() => run(() => endGrowthExperiment(row.id), 'Teste encerrado.')}>Encerrar</Button> : null}
      </Stack>
      <Typography variant="body2" sx={{ mt: 1 }}><b>B:</b> {row.titleB} — {row.textB}</Typography>
      {row.status === 'DRAFT' ? null : (
        <Box sx={{ overflowX: 'auto', mt: 1 }}>
          <Table size="small" aria-label={`Resultado de ${row.name}`}>
            <TableHead><TableRow>{['Texto', 'Lojas', 'Ofertas', 'Cliques', 'Taxa de clique', 'Ativações'].map((title, index) => <TableCell key={title} align={index ? 'right' : 'left'}>{title}</TableCell>)}</TableRow></TableHead>
            <TableBody>
              {row.results.map((result) => (
                <TableRow key={result.variant}>
                  <TableCell>{result.variant === 'A' ? 'A (atual)' : 'B'}</TableCell>
                  {[result.stores, result.offers, result.clicks, rate(result), result.activated].map((value, index) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <TableCell key={index} align="right">{value}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}
    </Box>
  );
}

/** Opcional: sem teste em andamento, todas as lojas veem o texto atual. */
export function MasterGrowthExperiments({ rows, busy, run }) {
  const [form, setForm] = useState(null);
  const field = (key, max) => ({
    size: 'small', value: form[key], onChange: (event) => setForm({ ...form, [key]: event.target.value }), inputProps: max ? { maxLength: max } : undefined,
  });
  const submit = async () => {
    if (await run(() => createGrowthExperiment({ ...form, shareB: Number(form.shareB) }), 'Rascunho salvo. Ele só vale depois de iniciado.')) setForm(null);
  };
  const base = form ? current(form.reason) : null;
  return (
    <Paper elevation={0} sx={{ p: { xs: 2, sm: 2.5 }, border: '1px solid', borderColor: 'divider', borderRadius: 2.5 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1.5}>
        <Box>
          <Typography component="h2" variant="subtitle1" fontWeight={700}>Teste A/B das ofertas</Typography>
          <Typography variant="body2" color="text.secondary">
            Compara o texto atual com outro nas ofertas dos avisos e da retrospectiva do mês. Preço e regras não mudam. Com poucas lojas, a diferença pode ser acaso.
          </Typography>
        </Box>
        {form ? null : <Button variant="outlined" size="small" sx={{ flex: 'none' }} onClick={() => setForm(EMPTY)}>Novo teste</Button>}
      </Stack>
      {form ? (
        <Stack spacing={1.5} sx={{ mt: 2 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField label="Nome do teste" fullWidth {...field('name', 80)} />
            <TextField select label="Oferta" fullWidth {...field('reason')}>
              {Object.entries(REASONS).map(([code, label]) => <MenuItem key={code} value={code}>{label}</MenuItem>)}
            </TextField>
            <TextField type="number" label="% de lojas com o B" {...field('shareB')} sx={{ minWidth: 170 }} />
          </Stack>
          <Typography variant="body2"><b>A (atual):</b> {base.title} — {base.text}</Typography>
          <TextField label="Título B" {...field('titleB', 80)} />
          <TextField label="Texto B" multiline minRows={2} {...field('textB', 240)} helperText="Cite só o que o módulo já faz e não prometa resultado." />
          <Stack direction="row" spacing={1}>
            <Button variant="contained" disabled={busy || !form.name.trim() || !form.titleB.trim() || !form.textB.trim()} onClick={submit}>Salvar rascunho</Button>
            <Button onClick={() => setForm(null)}>Cancelar</Button>
          </Stack>
        </Stack>
      ) : null}
      <Stack spacing={2} sx={{ mt: 2 }}>
        {rows.length === 0 && !form ? <Typography variant="body2" color="text.secondary">Nenhum teste. Todas as lojas veem o texto atual.</Typography> : null}
        {rows.map((row) => <Experiment key={row.id} row={row} busy={busy} run={run} />)}
      </Stack>
    </Paper>
  );
}
