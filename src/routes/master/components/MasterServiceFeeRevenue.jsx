import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCurrency } from '../../../services/accessControl';
import {
  downloadServiceFeeCsv,
  getServiceFeeReport,
  getServiceFeeTransactions,
} from '../service/platformServiceFeeAdminService';
import {
  FINANCIAL_STATUS,
  PERIODS,
  fillDays,
  formatWhen,
  methodLabel,
  periodRange,
  providerLabel,
} from './serviceFee';

const PAGE_SIZE = 20;
const CHART_BLUE = '#2563EB';

export default function MasterServiceFeeRevenue({ stores = [] }) {
  const [period, setPeriod] = useState('30d');
  const [range, setRange] = useState(() => periodRange('30d'));
  const [storeId, setStoreId] = useState('');
  const [method, setMethod] = useState('');
  const [status, setStatus] = useState('');
  const [report, setReport] = useState(null);
  const [transactions, setTransactions] = useState(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const filters = useMemo(() => ({
    from: range.from,
    to: range.to,
    storeId: storeId || undefined,
    method: method || undefined,
    status: status || undefined,
  }), [range, storeId, method, status]);
  const validRange = Boolean(range.from && range.to && range.from <= range.to);

  useEffect(() => {
    if (!validRange) return undefined;
    let active = true;
    setLoading(true);
    getServiceFeeReport(filters)
      .then((data) => {
        if (!active) return;
        setReport(data);
        setError('');
      })
      .catch((failure) => {
        if (active) setError(failure?.response?.data?.message || 'Não foi possível carregar as receitas.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filters, validRange]);

  useEffect(() => {
    if (!validRange) return undefined;
    let active = true;
    getServiceFeeTransactions({ ...filters, page, size: PAGE_SIZE })
      .then((data) => { if (active) setTransactions(data); })
      .catch((failure) => {
        if (active) setError(failure?.response?.data?.message || 'Não foi possível carregar as transações.');
      });
    return () => { active = false; };
  }, [filters, page, validRange]);

  const change = (setter) => (event) => {
    setter(event.target.value);
    setPage(0);
  };

  const choosePeriod = (event) => {
    const key = event.target.value;
    setPeriod(key);
    setPage(0);
    if (key !== 'custom') setRange(periodRange(key));
  };

  const changeRange = (field) => (event) => {
    setRange((current) => ({ ...current, [field]: event.target.value }));
    setPage(0);
  };

  const exportCsv = async () => {
    try {
      const url = URL.createObjectURL(await downloadServiceFeeCsv(filters));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'taxas-de-servico.csv';
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Não foi possível exportar o CSV.');
    }
  };

  const summary = report?.summary;
  const daily = useMemo(
    () => (report ? fillDays(report.daily, report.from, report.to) : []),
    [report]
  );
  const monthly = (report?.monthly || []).map((point) => ({ ...point, revenue: Number(point.revenue) }));
  const topStore = Math.max(0, ...(report?.stores || []).map((row) => Number(row.revenue)));

  return (
    <Paper sx={{ p: 3, borderRadius: 2.5 }}>
      <Typography variant="h6">Receitas de taxas de serviço</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Receita é a taxa confirmada pelo Mercado Pago, menos estornos. A liberação do dinheiro na conta segue o prazo do Mercado Pago.
      </Typography>

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} useFlexGap flexWrap="wrap" sx={{ mb: 2 }}>
        <TextField select size="small" label="Período" value={period} onChange={choosePeriod} sx={{ minWidth: 150 }}>
          {PERIODS.map((item) => <MenuItem key={item.key} value={item.key}>{item.label}</MenuItem>)}
        </TextField>
        {period === 'custom' ? (
          <>
            <TextField size="small" type="date" label="De" value={range.from} onChange={changeRange('from')} InputLabelProps={{ shrink: true }} />
            <TextField size="small" type="date" label="Até" value={range.to} onChange={changeRange('to')} InputLabelProps={{ shrink: true }} />
          </>
        ) : null}
        <TextField select size="small" label="Estabelecimento" value={storeId} onChange={change(setStoreId)} sx={{ minWidth: 200 }}>
          <MenuItem value="">Todos</MenuItem>
          {stores.map((row) => <MenuItem key={row.storeId} value={row.storeId}>{row.name}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Forma" value={method} onChange={change(setMethod)} sx={{ minWidth: 120 }}>
          <MenuItem value="">Todas</MenuItem>
          <MenuItem value="PIX">Pix</MenuItem>
          <MenuItem value="CARD">Cartão</MenuItem>
        </TextField>
        <TextField select size="small" label="Status financeiro" value={status} onChange={change(setStatus)} sx={{ minWidth: 190 }}>
          <MenuItem value="">Todos</MenuItem>
          {Object.entries(FINANCIAL_STATUS).map(([key, item]) => <MenuItem key={key} value={key}>{item.label}</MenuItem>)}
        </TextField>
      </Stack>

      {!validRange ? <Alert severity="info" sx={{ mb: 2 }}>Escolha uma data final igual ou depois da inicial.</Alert> : null}
      {error ? <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert> : null}
      <Box sx={{ height: 4, mb: 1 }}>{loading ? <LinearProgress /> : null}</Box>

      {summary ? (
        <>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5, mb: 1.5 }}>
            <Metric label="Receita hoje" value={formatCurrency(report.totals.today)} />
            <Metric label="Receita no mês" value={formatCurrency(report.totals.month)} />
            <Metric label="Receita acumulada" value={formatCurrency(report.totals.accumulated)} />
          </Box>
          <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>No período e filtros escolhidos</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 1.5, mb: 3 }}>
            <Metric label="Receita líquida" value={formatCurrency(summary.revenue)} />
            <Metric label="Taxas confirmadas" value={formatCurrency(summary.confirmed)} />
            <Metric label="Aguardando confirmação" value={formatCurrency(summary.awaitingConfirmation)} hint={`${summary.awaitingCount} pagamento(s) aprovado(s)`} />
            <Metric label="Esperadas" value={formatCurrency(summary.expected)} hint={`${summary.expectedCount} ainda não pago(s)`} />
            <Metric label="Estornadas" value={formatCurrency(summary.refunded)} hint={`${summary.refundedCount} pagamento(s)`} />
            <Metric label="Contestação e chargeback" value={formatCurrency(Number(summary.inDispute) + Number(summary.chargedBack))} />
            <Metric label="Pedidos com taxa" value={summary.monetizedOrders} />
            <Metric label="Média por estabelecimento" value={formatCurrency(summary.averagePerStore)} hint={`${summary.activeStores} com receita`} />
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3, mb: 3 }}>
            <FeeChart title="Receita por dia" data={daily} dataKey="revenue" money tick={(date) => `${date.slice(8)}/${date.slice(5, 7)}`} />
            <FeeChart title="Pedidos com taxa por dia" data={daily} dataKey="orders" tick={(date) => `${date.slice(8)}/${date.slice(5, 7)}`} />
            <FeeChart title="Receita por mês" data={monthly} dataKey="revenue" money tick={(date) => `${date.slice(5, 7)}/${date.slice(0, 4)}`} />
            <Box>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>Pix e cartão</Typography>
              {(report.methods || []).length === 0 ? (
                <Typography variant="body2" color="text.secondary">Sem pagamentos no período.</Typography>
              ) : report.methods.map((row) => (
                <ShareRow
                  key={row.method}
                  label={methodLabel(row.method)}
                  detail={`${row.orders} pedido(s)`}
                  value={Number(row.revenue)}
                  max={Math.max(...report.methods.map((item) => Number(item.revenue)))}
                />
              ))}
            </Box>
          </Box>

          <Typography variant="subtitle2" sx={{ mb: 1 }}>Receita por estabelecimento</Typography>
          <Box sx={{ overflowX: 'auto', mb: 3 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Estabelecimento</TableCell>
                  <TableCell align="right">Pedidos</TableCell>
                  <TableCell align="right">Pix</TableCell>
                  <TableCell align="right">Cartão</TableCell>
                  <TableCell align="right">Receita</TableCell>
                  <TableCell sx={{ width: '25%', minWidth: 120 }} aria-hidden="true" />
                </TableRow>
              </TableHead>
              <TableBody>
                {report.stores.length === 0 ? (
                  <TableRow><TableCell colSpan={6}>Nenhuma receita confirmada no período.</TableCell></TableRow>
                ) : report.stores.map((row) => (
                  <TableRow key={row.storeId}>
                    <TableCell>{row.storeName}</TableCell>
                    <TableCell align="right">{row.orders}</TableCell>
                    <TableCell align="right">{formatCurrency(row.pixRevenue)}</TableCell>
                    <TableCell align="right">{formatCurrency(row.cardRevenue)}</TableCell>
                    <TableCell align="right"><strong>{formatCurrency(row.revenue)}</strong></TableCell>
                    <TableCell aria-hidden="true"><ValueBar value={Number(row.revenue)} max={topStore} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </>
      ) : null}

      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
        <Typography variant="subtitle2">Transações</Typography>
        <Button size="small" variant="outlined" onClick={exportCsv} disabled={!validRange || !transactions?.total}>Exportar CSV</Button>
      </Stack>
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ '& td, & th': { whiteSpace: 'nowrap' } }}>
          <TableHead>
            <TableRow>
              {['Transação', 'Pedido', 'Estabelecimento', 'Pagamento', 'Pedido (R$)', 'Taxa', 'Total pago', 'Confirmado', 'Status', 'ID no Mercado Pago', 'Criado', 'Aprovado', 'Estornado'].map((title) => (
                <TableCell key={title}>{title}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {(transactions?.items || []).length === 0 ? (
              <TableRow><TableCell colSpan={13}>{transactions ? 'Nenhuma transação neste filtro.' : 'Carregando…'}</TableCell></TableRow>
            ) : transactions.items.map((row) => {
              const state = FINANCIAL_STATUS[row.status] || { label: row.status, color: 'default' };
              return (
                <TableRow key={row.paymentId}>
                  <TableCell>{row.paymentId}</TableCell>
                  <TableCell>{row.orderId ?? '—'}</TableCell>
                  <TableCell>{row.storeName}</TableCell>
                  <TableCell>{providerLabel(row.provider)} · {methodLabel(row.method)}</TableCell>
                  <TableCell>{formatCurrency(row.storeAmount)}</TableCell>
                  <TableCell>{formatCurrency(row.feeAmount)}</TableCell>
                  <TableCell>{formatCurrency(row.customerTotal)}</TableCell>
                  <TableCell>{row.confirmedFee == null ? '—' : formatCurrency(row.confirmedFee)}</TableCell>
                  <TableCell><Chip size="small" variant="outlined" color={state.color} label={state.label} /></TableCell>
                  <TableCell>{row.providerPaymentId || '—'}</TableCell>
                  <TableCell>{formatWhen(row.createdAt)}</TableCell>
                  <TableCell>{formatWhen(row.settledAt)}</TableCell>
                  <TableCell>{formatWhen(row.refundedAt)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Box>
      <TablePagination
        component="div"
        count={transactions?.total || 0}
        page={transactions?.total ? page : 0}
        rowsPerPage={PAGE_SIZE}
        rowsPerPageOptions={[PAGE_SIZE]}
        onPageChange={(_, next) => setPage(next)}
        labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
      />
    </Paper>
  );
}

function Metric({ label, value, hint }) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography variant="h6">{value}</Typography>
      {hint ? <Typography variant="caption" color="text.secondary">{hint}</Typography> : null}
    </Paper>
  );
}

function ValueBar({ value, max }) {
  return (
    <Box sx={{ height: 10 }}>
      <Box sx={{ height: 10, width: `${max > 0 ? (value / max) * 100 : 0}%`, bgcolor: CHART_BLUE, borderRadius: '0 4px 4px 0' }} />
    </Box>
  );
}

function ShareRow({ label, detail, value, max }) {
  return (
    <Box sx={{ mb: 2 }}>
      <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
        <Typography variant="body2">
          {label} <Typography component="span" variant="caption" color="text.secondary">{detail}</Typography>
        </Typography>
        <Typography variant="body2"><strong>{formatCurrency(value)}</strong></Typography>
      </Stack>
      <ValueBar value={value} max={max} />
    </Box>
  );
}

function FeeChart({ title, data, dataKey, money = false, tick }) {
  const show = (value) => (money ? formatCurrency(value) : value);
  const empty = !data.some((point) => Number(point[dataKey]) > 0);
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>{title}</Typography>
      {empty ? (
        <Typography variant="body2" color="text.secondary">Sem receita confirmada no período.</Typography>
      ) : (
        <Box sx={{ width: '100%', height: 200 }} role="img" aria-label={title}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} barCategoryGap={2}>
              <CartesianGrid vertical={false} stroke="var(--color-border)" />
              <XAxis dataKey="date" tickFormatter={tick} tickLine={false} axisLine={false} minTickGap={16} tick={{ fontSize: 12, fill: 'var(--color-text-secondary)' }} />
              <YAxis tickFormatter={show} width={money ? 72 : 32} allowDecimals={money} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'var(--color-text-secondary)' }} />
              <Tooltip
                cursor={{ fill: 'rgba(37, 99, 235, 0.08)' }}
                formatter={(value) => [show(value), money ? 'Receita' : 'Pedidos']}
                labelFormatter={tick}
                contentStyle={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 8 }}
                itemStyle={{ color: 'inherit' }}
              />
              <Bar dataKey={dataKey} fill={CHART_BLUE} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </Box>
      )}
    </Box>
  );
}
