import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Paper, Skeleton, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { EmptyState } from '../../../commons/components/EmptyState';
import { formatCurrency } from '../../../services/accessControl';
import { getLoyaltyDashboard } from '../../../services/loyaltyService';

const PERIODS = [
  { value: 'today', label: 'Hoje' },
  { value: '7', label: 'Últimos 7 dias' },
  { value: '30', label: 'Últimos 30 dias' },
  { value: 'month', label: 'Este mês' },
  { value: 'custom', label: 'Personalizado' },
];

function iso(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function periodRange(period, custom, today = new Date()) {
  const end = new Date(today);
  if (period === 'today') return { from: iso(end), to: iso(end) };
  if (period === '7') return { from: iso(new Date(end.getTime() - 6 * 86400000)), to: iso(end) };
  if (period === 'month') return { from: iso(new Date(end.getFullYear(), end.getMonth(), 1)), to: iso(end) };
  if (period === 'custom' && custom.from && custom.to) return custom;
  return { from: iso(new Date(end.getTime() - 29 * 86400000)), to: iso(end) };
}

function shortDay(value) {
  const [, month, day] = String(value).split('-');
  return `${day}/${month}`;
}

function Kpi({ label, value, hint }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
      <Typography color="text.secondary" fontSize={13}>{label}</Typography>
      <Typography fontSize={24} fontWeight={800} sx={{ mt: .5, letterSpacing: '-.02em' }}>{value}</Typography>
      {hint ? <Typography color="text.secondary" fontSize={12}>{hint}</Typography> : null}
    </Paper>
  );
}

function ChartCard({ title, data, kind = 'bar', empty }) {
  const hasData = data && data.some((point) => Number(point.value) > 0);
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, minHeight: 260 }}>
      <Typography fontWeight={700} fontSize={15} sx={{ mb: 1 }}>{title}</Typography>
      {!hasData ? (
        <Typography color="text.secondary" fontSize={13} sx={{ py: 6, textAlign: 'center' }}>{empty}</Typography>
      ) : (
        <Box sx={{ height: 200 }} role="img" aria-label={title}>
          <ResponsiveContainer width="100%" height="100%">
            {kind === 'line' ? (
              <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" tickFormatter={shortDay} fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip labelFormatter={shortDay} formatter={(v) => [v, 'Total']} />
                <Line type="monotone" dataKey="value" stroke="#2563EB" strokeWidth={2} dot={false} />
              </LineChart>
            ) : (
              <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" tickFormatter={shortDay} fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip labelFormatter={shortDay} formatter={(v) => [v, 'Total']} />
                <Bar dataKey="value" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </Box>
      )}
    </Paper>
  );
}

export default function LoyaltyOverviewTab({ programEnabled }) {
  const [period, setPeriod] = useState('30');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const range = useMemo(() => periodRange(period, custom), [period, custom]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    getLoyaltyDashboard(range)
      .then((response) => !cancelled && setData(response.data))
      .catch((err) => !cancelled && setError(err?.response?.data?.message || 'Não foi possível carregar os indicadores.'))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [range]);

  const empty = data && data.participants === 0 && data.rewardsEarned === 0;
  const pct = (value) => (value == null ? '—' : `${String(value).replace('.', ',')}%`);

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }}>
        <ToggleButtonGroup
          size="small" exclusive value={period} onChange={(_, v) => v && setPeriod(v)} aria-label="Período"
          sx={{ flexWrap: 'wrap' }}
        >
          {PERIODS.map((p) => <ToggleButton key={p.value} value={p.value} sx={{ textTransform: 'none' }}>{p.label}</ToggleButton>)}
        </ToggleButtonGroup>
        {period === 'custom' ? (
          <Stack direction="row" spacing={1}>
            <TextField size="small" type="date" label="De" InputLabelProps={{ shrink: true }} value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} />
            <TextField size="small" type="date" label="Até" InputLabelProps={{ shrink: true }} value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} />
          </Stack>
        ) : null}
      </Stack>

      {!programEnabled ? <Alert severity="info">O programa está desativado. Ative em Configurações para começar a distribuir selos.</Alert> : null}
      {error ? <Alert severity="error">{error}</Alert> : null}

      {loading ? (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' } }}>
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} variant="rounded" height={96} />)}
        </Box>
      ) : null}

      {!loading && data && empty ? (
        <EmptyState
          title="Ainda não há movimentação no programa"
          description="Assim que clientes finalizarem pedidos pelo delivery com o programa ativo, os selos, brindes e a recorrência aparecem aqui."
        />
      ) : null}

      {!loading && data && !empty ? (
        <>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' } }}>
            <Kpi label="Clientes participantes" value={data.participants} hint="Com pelo menos 1 selo" />
            <Kpi label="Selos distribuídos" value={data.stampsDistributed} hint="No período" />
            <Kpi label="Perto de completar" value={data.nearCompletion} hint="Faltam até 2 selos" />
            <Kpi label="Taxa de recompra" value={pct(data.repurchaseRate)} hint="Participantes com 2+ pedidos" />
            <Kpi label="Recompensas conquistadas" value={data.rewardsEarned} hint="No período" />
            <Kpi label="Recompensas disponíveis" value={data.rewardsAvailable} hint="Aguardando uso" />
            <Kpi label="Recompensas utilizadas" value={data.rewardsUsed} hint={`Taxa de uso ${pct(data.utilizationRate)}`} />
            <Kpi label="Recompensas expiradas" value={data.rewardsExpired} hint="No período" />
            <Kpi label="Pedidos com brinde" value={data.ordersWithRewards} hint="Fechados no período" />
            <Kpi label="Faturamento desses pedidos" value={formatCurrency(data.revenueOrdersWithRewards)} hint="Valor pago, sem o brinde" />
            <Kpi label="Valor comercial dos brindes" value={formatCurrency(data.rewardsCommercialValue)} hint="Preço de cardápio concedido" />
            <Kpi label="Custo real dos brindes" value={data.rewardsRealCost == null ? '—' : formatCurrency(data.rewardsRealCost)} hint="Sem custo cadastrado nos produtos" />
          </Box>
          <Typography color="text.secondary" fontSize={12}>
            O faturamento acima é dos pedidos que usaram brinde. Ele não mede, sozinho, o aumento de vendas causado pelo programa.
          </Typography>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' } }}>
            <ChartCard title="Pedidos recorrentes" kind="line" data={data.recurringOrders} empty="Nenhum cliente voltou a comprar no período." />
            <ChartCard title="Selos conquistados por dia" data={data.stampsPerDay} empty="Nenhum selo no período." />
            <ChartCard title="Recompensas utilizadas por dia" data={data.rewardsUsedPerDay} empty="Nenhum brinde utilizado no período." />
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, minHeight: 260 }}>
              <Typography fontWeight={700} fontSize={15} sx={{ mb: 1 }}>Produtos mais escolhidos</Typography>
              {data.topProducts?.length ? (
                <Box component="ol" sx={{ m: 0, pl: 2.5 }}>
                  {data.topProducts.map((p) => (
                    <li key={p.name}>
                      <Typography fontSize={14}><strong>{p.name}</strong> — {p.count} {p.count === 1 ? 'vez' : 'vezes'} · {formatCurrency(p.value)}</Typography>
                    </li>
                  ))}
                </Box>
              ) : <Typography color="text.secondary" fontSize={13} sx={{ py: 6, textAlign: 'center' }}>Nenhum brinde escolhido no período.</Typography>}
            </Paper>
          </Box>
        </>
      ) : null}
    </Stack>
  );
}
