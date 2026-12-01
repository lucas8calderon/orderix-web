import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, LinearProgress, Paper, Skeleton, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { EmptyState } from '../../../commons/components/EmptyState';
import { formatBRL } from '../../../commons/marketing/firstPurchaseCopy';
import { getFirstPurchaseDashboard } from '../../../services/firstPurchaseService';
import { periodRange } from '../loyalty/LoyaltyOverviewTab';

const PERIODS = [
  { value: 'today', label: 'Hoje' }, { value: '7', label: 'Últimos 7 dias' }, { value: '30', label: 'Últimos 30 dias' },
  { value: 'month', label: 'Este mês' }, { value: 'custom', label: 'Personalizado' },
];
const SOURCE_LABEL = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', qrcode: 'QR Code', direct: 'Acesso direto' };

function Kpi({ label, value, hint }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
      <Typography color="text.secondary" fontSize={13}>{label}</Typography>
      <Typography fontSize={22} fontWeight={800} sx={{ mt: .5 }}>{value}</Typography>
      {hint ? <Typography color="text.secondary" fontSize={12}>{hint}</Typography> : null}
    </Paper>
  );
}

export default function FirstPurchaseOverviewTab({ campaign }) {
  const [period, setPeriod] = useState('30');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const range = useMemo(() => periodRange(period, custom), [period, custom]);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    getFirstPurchaseDashboard(range)
      .then((r) => !cancelled && setData(r.data))
      .catch((err) => !cancelled && setError(err?.response?.data?.message || 'Não foi possível carregar os indicadores.'));
    return () => { cancelled = true; };
  }, [range]);

  if (!campaign.saved) {
    return <EmptyState title="Configure sua campanha de primeira compra" description="Na aba Configurações há uma sugestão pronta. Os resultados aparecem aqui depois da ativação." />;
  }
  const pct = (v) => (v == null ? '—' : `${String(v).replace('.', ',')}%`);
  const maxFunnel = Math.max(1, ...(data?.funnel || []).map((s) => s.count));
  const budget = Number(data?.budgetLimit || 0);
  const used = Number(data?.budgetConsumed || 0);
  const reserved = Number(data?.budgetReserved || 0);
  const empty = data && data.views === 0 && data.reserved === 0 && data.confirmed === 0;

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
        <ToggleButtonGroup size="small" exclusive value={period} onChange={(_, v) => v && setPeriod(v)} aria-label="Período" sx={{ flexWrap: 'wrap' }}>
          {PERIODS.map((p) => <ToggleButton key={p.value} value={p.value} sx={{ textTransform: 'none' }}>{p.label}</ToggleButton>)}
        </ToggleButtonGroup>
        {period === 'custom' ? (
          <Stack direction="row" spacing={1}>
            <TextField size="small" type="date" label="De" InputLabelProps={{ shrink: true }} value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} />
            <TextField size="small" type="date" label="Até" InputLabelProps={{ shrink: true }} value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} />
          </Stack>
        ) : null}
      </Stack>
      {error ? <Alert severity="error">{error}</Alert> : null}
      {!data && !error ? <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4,1fr)' } }}>{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} variant="rounded" height={90} />)}</Box> : null}
      {data ? (
        <>
          {budget > 0 ? (
            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
              <Typography fontWeight={700} sx={{ mb: 1 }}>Orçamento da campanha</Typography>
              <Box sx={{ display: 'flex', height: 12, borderRadius: 99, overflow: 'hidden', bgcolor: 'action.hover' }} role="img"
                aria-label={`Utilizado ${formatBRL(used)}, reservado ${formatBRL(reserved)}, disponível ${formatBRL(data.budgetAvailable)} de ${formatBRL(budget)}`}>
                <Box sx={{ width: `${Math.min(100, (used / budget) * 100)}%`, bgcolor: 'primary.main' }} />
                <Box sx={{ width: `${Math.min(100, (reserved / budget) * 100)}%`, bgcolor: 'primary.light' }} />
              </Box>
              <Stack direction="row" spacing={3} sx={{ mt: 1, flexWrap: 'wrap' }}>
                <Typography fontSize={13}>Configurado: <strong>{formatBRL(budget)}</strong></Typography>
                <Typography fontSize={13}>Utilizado: <strong>{formatBRL(used)}</strong></Typography>
                <Typography fontSize={13}>Reservado: <strong>{formatBRL(reserved)}</strong></Typography>
                <Typography fontSize={13}>Disponível: <strong>{formatBRL(data.budgetAvailable)}</strong></Typography>
              </Stack>
              {Number(data.budgetAvailable) <= 0 ? <Alert severity="warning" sx={{ mt: 1 }}>Orçamento esgotado: novas concessões foram interrompidas. Pedidos já reservados mantêm o benefício.</Alert> : null}
            </Paper>
          ) : null}
          {empty ? (
            <EmptyState title="Ainda não há resultados no período" description="Visualizações, pedidos e descontos aparecem aqui assim que clientes interagirem com a promoção." />
          ) : (
            <>
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' } }}>
                <Kpi label="Visualizações da promoção" value={data.views} hint="Visitas únicas por dia" />
                <Kpi label="Cliques em Quero meu desconto" value={data.ctaClicks} />
                <Kpi label="Adicionaram ao carrinho" value={data.addedToCart} />
                <Kpi label="Benefícios reservados" value={data.reserved} hint="Pedidos em andamento" />
                <Kpi label="Benefícios utilizados" value={data.confirmed} />
                <Kpi label="Novos consumidores" value={data.newCustomers} />
                <Kpi label="Faturamento bruto" value={formatBRL(data.grossRevenue)} hint="Antes dos descontos" />
                <Kpi label="Faturamento após descontos" value={formatBRL(data.netRevenue)} hint="Valor recebido" />
                <Kpi label="Descontos concedidos" value={formatBRL(data.totalDiscounts)} />
                <Kpi label="Valor dos brindes" value={formatBRL(data.rewardsCommercialValue)} hint="Preço de cardápio" />
                <Kpi label="Ticket médio" value={formatBRL(data.averageTicket)} hint="Pedidos participantes" />
                <Kpi label="Segunda compra" value={data.secondPurchases} hint={`Taxa de recompra ${pct(data.repurchaseRate)}`} />
                <Kpi label="Custo por consumidor" value={formatBRL(data.costPerCustomer)} hint="Descontos e brindes ÷ novos clientes" />
              </Box>
              <Typography color="text.secondary" fontSize={12}>Faturamento dos pedidos participantes não comprova, sozinho, crescimento causado pela campanha.</Typography>
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: '1.4fr 1fr' } }}>
                <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
                  <Typography fontWeight={700} sx={{ mb: 1.5 }}>Funil de conversão</Typography>
                  <Stack spacing={1.25}>
                    {data.funnel.map((step, i) => (
                      <Box key={step.step}>
                        <Stack direction="row" justifyContent="space-between"><Typography fontSize={13}>{i + 1}. {step.label}</Typography><Typography fontSize={13} fontWeight={700}>{step.count}</Typography></Stack>
                        <LinearProgress variant="determinate" value={(step.count / maxFunnel) * 100} sx={{ height: 8, borderRadius: 99 }} aria-label={step.label} />
                      </Box>
                    ))}
                  </Stack>
                  <Typography color="text.secondary" fontSize={11.5} sx={{ mt: 1.5 }}>
                    Etapas 1 a 4: uma pessoa (sessão ou conta) por etapa e por dia. Etapas 5 e 6: pedidos com o benefício. Etapa 7: segunda compra de quem usou o benefício.
                  </Typography>
                </Paper>
                <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
                  <Typography fontWeight={700} sx={{ mb: 1.5 }}>Origem das vendas</Typography>
                  {data.sources.length ? data.sources.map((s) => (
                    <Stack key={s.source} direction="row" justifyContent="space-between" sx={{ py: .75, borderBottom: '1px solid', borderColor: 'divider' }}>
                      <Typography fontSize={14}>{SOURCE_LABEL[s.source] || 'Outras origens'}</Typography><Typography fontWeight={700}>{s.orders}</Typography>
                    </Stack>
                  )) : <Typography color="text.secondary" fontSize={13}>Sem pedidos com origem identificada no período.</Typography>}
                </Paper>
              </Box>
            </>
          )}
        </>
      ) : null}
    </Stack>
  );
}
