import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, Chip, CircularProgress, MenuItem, Paper, Stack,
  Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { PageHeader } from '../../../commons/components/PageHeader';
import { formatCurrency, formatDate, formatPlanSummary } from '../../../services/accessControl';
import { getAddonOverview, resolveAddonAttention, resolveAddonReview, saveAddonSettings } from '../service/addonAdminService';
import {
  EMPTY_FILTERS, ORIGIN_LABELS, SUMMARY_COLORS, SUMMARY_LABELS, eventLabel, filterStores, monthLabel,
} from './addonAdmin';
import { MasterAddonSettings } from './MasterAddonSettings';
import { MasterAddonStoreDialog } from './MasterAddonStoreDialog';

const DATE = { type: 'date', size: 'small', InputLabelProps: { shrink: true } };
const PANEL = { p: { xs: 2, sm: 2.5 }, border: '1px solid', borderColor: 'divider', borderRadius: 2.5 };
const COLUMNS = ['Estabelecimento', 'Plano', 'Situação', 'Valor', 'Contratação', 'Validade', 'Acesso'];

function message(error) {
  const text = error?.response?.data?.message;
  return typeof text === 'string' && text.trim() ? text : 'A ação não foi concluída. Tente de novo.';
}

function Metrics({ metrics }) {
  const money = [
    ['Receita mensal recorrente', formatCurrency(metrics.mrr)],
    ['Recebido', formatCurrency(metrics.received)],
    ['Recebido em proporcionais', formatCurrency(metrics.prorated)],
    ['Adesão', `${Number(metrics.adoptionPercent || 0).toLocaleString('pt-BR')}%`],
  ];
  const counts = [
    ['Lojas com Weper Connect', metrics.storesWithAddon],
    ['Ativas', metrics.active],
    ['Pendentes', metrics.pending],
    ['Cancelamentos programados', metrics.cancelScheduled],
    ['Expiradas', metrics.expired],
    ['Cortesias', metrics.courtesies],
  ];
  return (
    <Paper elevation={0} sx={PANEL}>
      <Box component="dl" sx={{ m: 0, display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' } }}>
        {money.map(([label, value]) => (
          <Box key={label}>
            <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
            <Typography component="dd" sx={{ m: 0, fontSize: { xs: 20, sm: 24 }, fontWeight: 700 }}>{value}</Typography>
          </Box>
        ))}
      </Box>
      <Box
        component="dl"
        sx={{
          m: 0, mt: 2.5, pt: 2, borderTop: '1px solid', borderColor: 'divider', display: 'flex', flexWrap: 'wrap', columnGap: 4, rowGap: 1,
        }}
      >
        {counts.map(([label, value]) => (
          <Stack key={label} direction="row" spacing={0.75}>
            <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
            <Typography component="dd" variant="body2" fontWeight={700} sx={{ m: 0 }}>{value}</Typography>
          </Stack>
        ))}
      </Box>
    </Paper>
  );
}

function Months({ months }) {
  return (
    <Paper elevation={0} sx={{ ...PANEL, overflowX: 'auto' }}>
      <Typography component="h2" variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Evolução mensal</Typography>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Mês</TableCell>
            <TableCell align="right">Recebido</TableCell>
            <TableCell align="right">Ativações</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {months.map((row) => (
            <TableRow key={row.month}>
              <TableCell>{monthLabel(row.month)}</TableCell>
              <TableCell align="right">{formatCurrency(row.received)}</TableCell>
              <TableCell align="right">{row.activations}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Paper>
  );
}

function AttentionList({ items, busy, run }) {
  if (!items.length) return null;
  return (
    <Paper elevation={0} sx={PANEL}>
      <Typography component="h2" variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>Pendências ({items.length})</Typography>
      <Stack spacing={2}>
        {items.map((item) => (
          <Stack key={item.id} direction={{ xs: 'column', md: 'row' }} spacing={1.5} justifyContent="space-between">
            <Box>
              <Typography variant="body2" fontWeight={650}>
                {item.storeName} · {eventLabel(item.type)}{item.amount != null ? ` · ${formatCurrency(item.amount)}` : ''}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {formatDate(item.createdAt)}{item.detail ? ` · ${item.detail}` : ''}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} flexShrink={0}>
              {item.reviewInvoiceId ? (
                <>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={busy}
                    onClick={() => run(() => resolveAddonReview(item.reviewInvoiceId, true), 'Módulo ativado com o pagamento.')}
                  >
                    Ativar módulo
                  </Button>
                  <Button
                    size="small"
                    disabled={busy}
                    onClick={() => run(() => resolveAddonReview(item.reviewInvoiceId, false), 'Pagamento marcado como devolvido.')}
                  >
                    Já devolvi o valor
                  </Button>
                </>
              ) : (
                <Button
                  size="small"
                  variant="outlined"
                  disabled={busy}
                  onClick={() => run(() => resolveAddonAttention(item.id), 'Pendência resolvida.')}
                >
                  Marcar como resolvida
                </Button>
              )}
            </Stack>
          </Stack>
        ))}
      </Stack>
    </Paper>
  );
}

export function SummaryChip({ summary }) {
  if (!summary) return null;
  return (
    <Chip
      size="small"
      label={SUMMARY_LABELS[summary] || summary}
      color={SUMMARY_COLORS[summary] || 'default'}
      variant={summary === 'SUBSCRIPTION_ONLY' ? 'outlined' : 'filled'}
    />
  );
}

function Filters({ filters, setFilters, plans }) {
  const set = (key) => (event) => setFilters((current) => ({ ...current, [key]: event.target.value }));
  const select = (key, label, options) => (
    <TextField
      select
      size="small"
      label={label}
      value={filters[key]}
      onChange={set(key)}
      sx={{ minWidth: 170 }}
      SelectProps={{ displayEmpty: true }}
      InputLabelProps={{ shrink: true }}
    >
      <MenuItem value="">Todos</MenuItem>
      {options.map(([value, text]) => <MenuItem key={value} value={value}>{text}</MenuItem>)}
    </TextField>
  );
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} useFlexGap flexWrap="wrap" sx={{ mb: 2 }}>
      <TextField size="small" label="Estabelecimento" value={filters.search} onChange={set('search')} />
      {select('plan', 'Plano', plans.map((plan) => [plan, formatPlanSummary(plan)]))}
      {select('summary', 'Situação', Object.entries(SUMMARY_LABELS))}
      {select('origin', 'Tipo de contratação', Object.entries(ORIGIN_LABELS))}
      {select('renewal', 'Renovação', [['true', 'Ativa'], ['false', 'Cancelada']])}
      <TextField {...DATE} label="Contratado de" value={filters.contractedFrom} onChange={set('contractedFrom')} />
      <TextField {...DATE} label="Contratado até" value={filters.contractedTo} onChange={set('contractedTo')} />
      <TextField {...DATE} label="Vence de" value={filters.endsFrom} onChange={set('endsFrom')} />
      <TextField {...DATE} label="Vence até" value={filters.endsTo} onChange={set('endsTo')} />
      <Button onClick={() => setFilters(EMPTY_FILTERS)}>Limpar filtros</Button>
    </Stack>
  );
}

function StoresTable({ rows, onOpen }) {
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Table size="small" sx={{ minWidth: 780, '& th, & td': { px: 1 } }}>
        <TableHead>
          <TableRow>
            {COLUMNS.map((title) => <TableCell key={title}>{title}</TableCell>)}
            <TableCell align="right">Ações</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.storeId} hover>
              <TableCell sx={{ wordBreak: 'break-word' }}>
                {row.storeName}
                {row.testStore ? <Chip size="small" label="Teste" variant="outlined" sx={{ ml: 1 }} /> : null}
              </TableCell>
              <TableCell>{formatPlanSummary(row.plan).split(' · ')[0]}</TableCell>
              <TableCell>
                <SummaryChip summary={row.summary} />
                {row.syncStatus === 'FAILED' ? <Chip size="small" color="error" label="Falha no cartão" sx={{ ml: 0.5 }} /> : null}
              </TableCell>
              <TableCell>{row.status ? formatCurrency(row.monthlyPrice) : '—'}</TableCell>
              <TableCell>{formatDate(row.contractedAt)}</TableCell>
              <TableCell>{formatDate(row.periodEnd)}</TableCell>
              <TableCell>{row.allowed ? 'Liberado' : 'Bloqueado'}</TableCell>
              <TableCell align="right">
                <Button size="small" aria-label={`Gerenciar ${row.storeName}`} sx={{ textTransform: 'none' }} onClick={() => onOpen(row.storeId)}>
                  Gerenciar
                </Button>
              </TableCell>
            </TableRow>
          ))}
          {!rows.length ? (
            <TableRow><TableCell colSpan={8} align="center" sx={{ py: 4 }}>Nenhum estabelecimento com esses filtros.</TableCell></TableRow>
          ) : null}
        </TableBody>
      </Table>
    </Box>
  );
}

export function MasterAddons() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [selectedId, setSelectedId] = useState(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await getAddonOverview());
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const plans = useMemo(() => [...new Set((data?.stores || []).map((row) => row.plan).filter(Boolean))].sort(), [data]);
  const rows = useMemo(() => filterStores(data?.stores, filters), [data, filters]);
  const selected = data?.stores.find((row) => row.storeId === selectedId);

  async function run(action, success) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setData(await action());
      setNotice(success);
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  }

  function openStore(storeId) {
    setError('');
    setNotice('');
    setSelectedId(storeId);
  }

  const header = (
    <PageHeader
      title="Módulos adicionais"
      description="Weper Connect: WhatsApp e integrações, cobrados junto da assinatura. Lojas de teste ficam fora dos valores."
    />
  );
  if (failed) {
    return (
      <>
        {header}
        <Alert severity="error" action={<Button color="inherit" onClick={load}>Tentar novamente</Button>}>
          Não foi possível carregar os módulos.
        </Alert>
      </>
    );
  }
  if (!data) {
    return (
      <>
        {header}
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress aria-label="Carregando módulos" /></Box>
      </>
    );
  }

  return (
    <>
      {header}
      {error && !selected ? <Alert severity="error" role="alert" sx={{ mb: 2 }}>{error}</Alert> : null}
      {notice && !selected ? <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert> : null}
      <Stack spacing={3}>
        <Metrics metrics={data.metrics} />
        <AttentionList items={data.attention} busy={busy} run={run} />
        <Paper elevation={0} sx={PANEL}>
          <Typography component="h2" variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>Estabelecimentos ({rows.length})</Typography>
          <Filters filters={filters} setFilters={setFilters} plans={plans} />
          <StoresTable rows={rows} onOpen={openStore} />
        </Paper>
        <MasterAddonSettings
          settings={data.settings}
          busy={busy}
          panelSx={PANEL}
          onSave={(body) => run(() => saveAddonSettings(body), 'Configuração salva.')}
        />
        <Months months={data.metrics.months} />
      </Stack>
      {selected ? (
        <MasterAddonStoreDialog
          store={selected}
          busy={busy}
          error={error}
          notice={notice}
          run={run}
          onClose={() => setSelectedId(null)}
        />
      ) : null}
    </>
  );
}
