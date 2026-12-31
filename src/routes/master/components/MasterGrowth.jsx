import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, CircularProgress, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow,
  TextField, Typography,
} from '@mui/material';
import { PageHeader } from '../../../commons/components/PageHeader';
import { formatCurrency } from '../../../services/accessControl';
import { getGrowthOverview, saveGrowthSettings, saveGrowthStore } from '../service/growthAdminService';
import { MasterGrowthExperiments } from './MasterGrowthExperiments';
import { MasterGrowthSettings } from './MasterGrowthSettings';

const PANEL = { p: { xs: 2, sm: 2.5 }, border: '1px solid', borderColor: 'divider', borderRadius: 2.5 };
const FILTERS = { from: '', to: '', storeId: '', trigger: '', platform: '', plan: '' };
const PLATFORMS = { WEB: 'Web', DESKTOP: 'Weper Desktop', MOBILE: 'Celular' };
const FUNNEL = [
  ['offers', 'Oferta exibida'], ['clicks', 'Clique na oferta'], ['views', 'Página do Connect vista'],
  ['started', 'Contratação iniciada'], ['paid', 'Pagamento confirmado'], ['activated', 'Módulo ativado'],
];
const TRIGGERS = {
  MONTH_CLOSED: 'Fechamento do mês', RENEWAL: 'Renovação', MONTH_RECAP: 'Retrospectiva do mês', WEEK_RECAP: 'Resumo da semana',
  YEAR_RECAP: 'Retrospectiva do ano', ANNIVERSARY: 'Aniversário na Weper', ACHIEVEMENT: 'Conquista', INSIGHT_CHANNELS: 'Sugestão de canais', MY_GROWTH: 'Meu Crescimento',
};
const RECAP_KINDS = { MONTH: 'Mensal', WEEK: 'Semanal', YEAR: 'Anual', ANNIVERSARY: 'Aniversário' };
const ART_FORMATS = { STORIES: 'Stories', FEED: 'Feed', SQUARE: 'Quadrado' };

export function triggerLabel(code) {
  if (TRIGGERS[code]) return TRIGGERS[code];
  return code?.startsWith('GOAL_') ? `${code.slice(5)}% da meta` : code;
}

function percent(value) {
  return value == null ? '—' : `${Number(value).toLocaleString('pt-BR')}%`;
}

function message(error) {
  const text = error?.response?.data?.message;
  return typeof text === 'string' && text.trim() ? text : 'A ação não foi concluída. Tente de novo.';
}

function BarRow({ label, value, max }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr auto', sm: '190px 1fr 48px' }, alignItems: 'center', columnGap: 1.5, rowGap: 0.5 }} title={`${label}: ${value}`}>
      <Typography variant="body2">{label}</Typography>
      <Box aria-hidden="true" sx={{ order: { xs: 3, sm: 0 }, gridColumn: { xs: '1 / -1', sm: 'auto' }, height: 14 }}>
        <Box sx={{ height: '100%', width: `${max > 0 ? (value / max) * 100 : 0}%`, bgcolor: 'primary.main', borderRadius: '0 4px 4px 0' }} />
      </Box>
      <Typography variant="body2" fontWeight={700} textAlign="right">{value}</Typography>
    </Box>
  );
}

function Bars({ title, hint, rows, empty }) {
  const max = Math.max(0, ...rows.map((row) => row.value));
  return (
    <Paper elevation={0} sx={PANEL}>
      <Typography component="h2" variant="subtitle1" fontWeight={700}>{title}</Typography>
      {hint ? <Typography variant="body2" color="text.secondary">{hint}</Typography> : null}
      {max === 0
        ? <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>{empty}</Typography>
        : <Stack spacing={1.25} sx={{ mt: 2 }}>{rows.map((row) => <BarRow key={row.label} {...row} max={max} />)}</Stack>}
    </Paper>
  );
}

function Metric({ label, value }) {
  return (
    <Box>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="h6" fontWeight={750}>{value}</Typography>
    </Box>
  );
}

function TriggerTable({ rows }) {
  return (
    <Paper elevation={0} sx={{ ...PANEL, overflowX: 'auto' }}>
      <Typography component="h2" variant="subtitle1" fontWeight={700}>Resultado por gatilho</Typography>
      <Table size="small">
        <TableHead>
          <TableRow>
            {['Gatilho', 'Gerados', 'Exibidos', 'Dispensados', 'Ofertas', 'Cliques', 'Taxa de clique', 'Contratações', 'Ativações', 'Conversão', 'Receita mensal'].map((title, index) => (
              <TableCell key={title} align={index ? 'right' : 'left'}>{title}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.length === 0 ? <TableRow><TableCell colSpan={11}>Nenhum registro no período.</TableCell></TableRow> : rows.map((row) => (
            <TableRow key={row.trigger}>
              <TableCell>{triggerLabel(row.trigger)}</TableCell>
              {[row.generated, row.shown, row.dismissed, row.offers, row.clicks, percent(row.clickRate), row.started, row.activated,
                percent(row.conversionRate), formatCurrency(row.mrr)].map((value, index) => (
                  // eslint-disable-next-line react/no-array-index-key
                  <TableCell key={index} align="right">{value}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Paper>
  );
}

/** Visto, aberto e concluído: nada aqui significa venda. */
function Engagement({ data }) {
  if (!data) return null;
  return (
    <Paper elevation={0} sx={PANEL}>
      <Typography component="h2" variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>Uso das retrospectivas, conquistas e sugestões</Typography>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' } }}>
        <Metric label="Conquistas novas" value={data.achievements} />
        <Metric label="Sugestões vistas" value={data.insightsSeen} />
        <Metric label="Sugestões acionadas" value={data.insightsActed} />
        <Metric label="Sugestões dispensadas" value={data.insightsDismissed} />
      </Box>
      {data.recaps.length === 0 ? null : (
        <Box sx={{ overflowX: 'auto', mt: 2 }}>
          <Table size="small">
            <TableHead><TableRow>{['Retrospectiva', 'Disponíveis', 'Abertas', 'Concluídas', 'Conclusão'].map((title, index) => <TableCell key={title} align={index ? 'right' : 'left'}>{title}</TableCell>)}</TableRow></TableHead>
            <TableBody>
              {data.recaps.map((row) => (
                <TableRow key={row.kind}>
                  <TableCell>{RECAP_KINDS[row.kind] || row.kind}</TableCell>
                  <TableCell align="right">{row.created}</TableCell>
                  <TableCell align="right">{row.opened}</TableCell>
                  <TableCell align="right">{row.finished}</TableCell>
                  <TableCell align="right">{percent(row.completionRate)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}
      {data.shares?.length > 0 ? (
        <Box sx={{ overflowX: 'auto', mt: 2 }}>
          <Table size="small">
            <TableHead><TableRow>{['Arte', 'Salvas', 'Compartilhamentos iniciados', 'Lojas'].map((title, index) => <TableCell key={title} align={index ? 'right' : 'left'}>{title}</TableCell>)}</TableRow></TableHead>
            <TableBody>
              {data.shares.map((row) => (
                <TableRow key={row.format}>
                  <TableCell>{ART_FORMATS[row.format] || row.format}</TableCell>
                  <TableCell align="right">{row.exported}</TableCell>
                  <TableCell align="right">{row.started}</TableCell>
                  <TableCell align="right">{row.stores}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Salvar ou abrir o compartilhamento não confirma que a arte foi publicada.</Typography>
        </Box>
      ) : null}
    </Paper>
  );
}

function Stores({ stores, busy, onChange }) {
  const [search, setSearch] = useState('');
  const visible = stores.filter((row) => row.storeName?.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <Paper elevation={0} sx={{ ...PANEL, overflowX: 'auto' }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1.5} sx={{ mb: 1.5 }}>
        <Typography component="h2" variant="subtitle1" fontWeight={700}>Lojas participantes</Typography>
        <TextField size="small" label="Buscar loja" value={search} onChange={(event) => setSearch(event.target.value)} />
      </Stack>
      <Box sx={{ maxHeight: 420, overflowY: 'auto' }}>
        <Table size="small" stickyHeader>
          <TableHead><TableRow>{['Estabelecimento', 'Meta mensal', 'Ofertas', 'Participação'].map((title) => <TableCell key={title}>{title}</TableCell>)}</TableRow></TableHead>
          <TableBody>
            {visible.map((row) => (
              <TableRow key={row.storeId}>
                <TableCell>{row.storeName}{row.testStore ? ' (teste)' : ''}</TableCell>
                <TableCell>{row.goal == null ? 'Sem meta' : formatCurrency(row.goal)}</TableCell>
                <TableCell>{row.commercialOptOut ? 'Recusadas pela loja' : 'Permitidas'}</TableCell>
                <TableCell>
                  <TextField
                    select
                    size="small"
                    disabled={busy}
                    value={row.choice == null ? '' : String(row.choice)}
                    onChange={(event) => onChange(row.storeId, event.target.value === '' ? null : event.target.value === 'true')}
                    SelectProps={{ displayEmpty: true }}
                    inputProps={{ 'aria-label': `Participação de ${row.storeName}` }}
                    sx={{ minWidth: 190 }}
                  >
                    <MenuItem value="">Regra geral ({row.choice == null && row.included ? 'participa' : 'padrão'})</MenuItem>
                    <MenuItem value="true">Participa</MenuItem>
                    <MenuItem value="false">Não participa</MenuItem>
                  </TextField>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Paper>
  );
}

export function MasterGrowth() {
  const [filters, setFilters] = useState(FILTERS);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const incomplete = Boolean(filters.from) !== Boolean(filters.to) || filters.from > filters.to;

  const load = useCallback(async () => {
    if (incomplete) return;
    try {
      setData(await getGrowthOverview(filters));
    } catch (error) {
      setNotice({ severity: 'error', text: message(error) });
    }
  }, [filters, incomplete]);

  useEffect(() => { load(); }, [load]);

  async function run(action, text) {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      await load();
      setNotice({ severity: 'success', text });
      return true;
    } catch (error) {
      setNotice({ severity: 'error', text: message(error) });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const filter = (key) => ({
    size: 'small', value: filters[key], onChange: (event) => setFilters((current) => ({ ...current, [key]: event.target.value })),
  });
  const total = data?.total;
  const plans = [...new Set((data?.stores || []).map((row) => row.plan).filter(Boolean))].sort();
  const triggers = data ? [...data.settings.milestones.map((row) => `GOAL_${row.percent}`), ...Object.keys(TRIGGERS)] : [];

  return (
    <Box>
      <PageHeader title="Crescimento e conversões" description="Metas, avisos e contratações do Weper Connect que vieram deles." />
      {notice ? <Alert severity={notice.severity} onClose={() => setNotice(null)} sx={{ mb: 2 }}>{notice.text}</Alert> : null}
      {!data ? (notice ? <Button variant="outlined" onClick={load}>Tentar novamente</Button> : <CircularProgress aria-label="Carregando" />) : (
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} useFlexGap flexWrap="wrap">
            <TextField type="date" label="De" InputLabelProps={{ shrink: true }} {...filter('from')} />
            <TextField type="date" label="Até" InputLabelProps={{ shrink: true }} {...filter('to')} />
            <TextField select label="Loja" sx={{ minWidth: 180 }} {...filter('storeId')}>
              <MenuItem value="">Todas</MenuItem>
              {data.stores.map((row) => <MenuItem key={row.storeId} value={row.storeId}>{row.storeName}</MenuItem>)}
            </TextField>
            <TextField select label="Gatilho" sx={{ minWidth: 160 }} {...filter('trigger')}>
              <MenuItem value="">Todos</MenuItem>
              {triggers.map((code) => <MenuItem key={code} value={code}>{triggerLabel(code)}</MenuItem>)}
            </TextField>
            <TextField select label="Plataforma" sx={{ minWidth: 150 }} {...filter('platform')}>
              <MenuItem value="">Todas</MenuItem>
              {Object.entries(PLATFORMS).map(([code, label]) => <MenuItem key={code} value={code}>{label}</MenuItem>)}
            </TextField>
            <TextField select label="Plano" sx={{ minWidth: 130 }} {...filter('plan')}>
              <MenuItem value="">Todos</MenuItem>
              {plans.map((code) => <MenuItem key={code} value={code}>{code.replace('PLAN_', 'Plano ')}</MenuItem>)}
            </TextField>
          </Stack>
          {incomplete ? <Alert severity="info">Informe as duas datas, com a final depois da inicial.</Alert> : null}

          <Paper elevation={0} sx={PANEL}>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' } }}>
              <Metric label="Lojas com meta participando" value={data.eligibleStores} />
              <Metric label="Avisos exibidos" value={`${total.shown} de ${total.generated}`} />
              <Metric label="Dispensados" value={total.dismissed} />
              <Metric label="Dicas de uso acionadas" value={total.tips} />
              <Metric label="Taxa de clique" value={percent(total.clickRate)} />
              <Metric label="Taxa de conversão" value={percent(total.conversionRate)} />
              <Metric label="Módulos ativados" value={total.activated} />
              <Metric label="Receita mensal atribuída" value={formatCurrency(total.mrr)} />
            </Box>
          </Paper>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: '1fr 1fr' } }}>
            <Bars
              title="Funil de conversão"
              hint={`Só conta quem clicou na oferta até ${data.settings.attributionDays} dias antes de contratar.`}
              rows={FUNNEL.map(([key, label]) => ({ label, value: total[key] }))}
              empty="Nenhuma oferta exibida no período."
            />
            <Bars
              title="Contratações iniciadas por mês"
              rows={data.months.map((row) => ({ label: `${row.month.slice(5)}/${row.month.slice(0, 4)}`, value: row.started }))}
              empty="Nenhuma contratação atribuída no período."
            />
          </Box>
          <Engagement data={data.engagement} />
          <TriggerTable rows={data.triggers} />
          <MasterGrowthExperiments rows={data.experiments || []} busy={busy} run={run} />
          <MasterGrowthSettings settings={data.settings} busy={busy} onSave={(body) => run(() => saveGrowthSettings(body), 'Configuração salva.')} />
          <Stores stores={data.stores} busy={busy} onChange={(id, enabled) => run(() => saveGrowthStore(id, enabled), 'Participação atualizada.')} />
        </Stack>
      )}
    </Box>
  );
}
