import { useState } from 'react';
import { Alert, Button } from '@mui/material';
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Loading } from '../../../commons/components/Loading';
import { getBreakEven, getDre, getEvolution, getInsights } from '../../../services/finance';
import { formatDay } from '../dashboard-gerencial/dashboardPeriod';
import { saveStoreGoal } from '../dashboard-gerencial/service/dashboardService';
import { Goals, Recap } from './Goals';
import { compact, FormDialog, LoadError, money, MoneyField, Panel, percent, Stat, useLoad } from './financeUi';

const monthName = (month) => new Date(`${month}T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', '');

export function QualityBar({ quality }) {
  const pending = quality.checks.filter((check) => check.coverage < 100);
  return (
    <div className="finance-quality">
      <div className="finance-quality__head"><span>Qualidade dos dados</span><strong>{quality.percent}%</strong></div>
      <div className="finance-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={quality.percent} aria-label="Qualidade dos dados">
        <span style={{ width: `${quality.percent}%` }} />
      </div>
      <p>{pending.length ? `Falta completar: ${pending.map((check) => `${check.label.toLowerCase()} (${check.coverage}%)`).join(', ')}.`
        : 'Todos os dados usados no cálculo foram informados.'}</p>
    </div>
  );
}

function MonthTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="overview-chart-tooltip">
      <strong>{row.label}</strong>
      <span>Faturamento: {money(row.grossRevenue)}</span>
      <span>Custos e despesas: {money(row.costs)}</span>
      <span>Resultado: {money(row.netResult)}</span>
    </div>
  );
}

function BreakEven() {
  const [profit, setProfit] = useState('');
  const [asking, setAsking] = useState(false);
  const [adopted, setAdopted] = useState(null);
  const { data, error, loading, reload } = useLoad(() => getBreakEven(profit), String(profit));
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return null;
  const reached = Math.min(100, Number(data.reachedPercent) || 0);
  return (
    <Panel title="Ponto de equilíbrio" description="Quanto a loja precisa faturar no mês para cobrir as despesas operacionais.">
      {Number(data.fixedExpenses) === 0 && <p>Cadastre as despesas do mês para calcular.</p>}
      {Number(data.fixedExpenses) > 0 && data.requiredRevenue == null && (
        <Alert severity="warning">
          {Number(data.revenue) > 0
            ? 'Sua margem de contribuição não está positiva. Vender mais, nas condições atuais, não cobre as despesas. Revise preços, custos e taxas.'
            : 'Ainda não há vendas neste mês para calcular a margem.'}
        </Alert>
      )}
      {Number(data.fixedExpenses) > 0 && data.requiredRevenue != null && (
        <>
          <dl className="finance-stats">
            <Stat label="Faturamento necessário" value={money(data.requiredRevenue)} hint={data.requiredOrders ? `Cerca de ${data.requiredOrders} pedidos no ticket atual` : ''} />
            <Stat label="Já alcançado" value={percent(data.reachedPercent)} hint={`${money(data.revenue)} faturados`} />
            <Stat label="Ainda falta" value={money(data.remaining)} hint={Number(data.remaining) > 0 ? `${money(data.requiredPerDay)} por dia até o fim do mês` : 'Despesas cobertas'} />
          </dl>
          <div className="finance-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={reached} aria-label="Ponto de equilíbrio alcançado"><span style={{ width: `${reached}%` }} /></div>
          <div className="finance-goal">
            <MoneyField size="small" label="Lucro desejado no mês" value={profit} onChange={setProfit} sx={{ maxWidth: 220 }} />
            {Number(profit) > 0 && <p>Para isso, a loja precisa faturar cerca de <strong>{money(data.suggestedGoal)}</strong>.</p>}
            {Number(profit) > 0 && Number(data.suggestedGoal) > 0 && (adopted === data.suggestedGoal
              ? <p>Meta de faturamento salva.</p>
              : <Button size="small" disabled={loading} onClick={() => setAsking(true)}>Usar como meta de faturamento</Button>)}
          </div>
          {!data.complete && <p className="finance-note">Estimativa parcial: faltam custos ou taxas, então o valor real tende a ser maior.</p>}
        </>
      )}
      {asking && (
        <FormDialog
          title="Usar como meta de faturamento"
          submitLabel="Salvar meta"
          onClose={() => setAsking(false)}
          onSubmit={async () => { await saveStoreGoal(Number(data.suggestedGoal)); setAdopted(data.suggestedGoal); }}
        >
          <p className="finance-dialog-text">A meta mensal do painel passa a ser {money(data.suggestedGoal)}, no lugar da atual, e vale até você mudar.</p>
        </FormDialog>
      )}
    </Panel>
  );
}

export function Summary({ onGo }) {
  const { data, error, reload } = useLoad(() => Promise.all([getDre({ period: 'MONTH' }), getEvolution(), getInsights()]));
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <Loading loadingMessage="Calculando o resultado..." />;
  const [dre, evolution, insights] = data;
  const { result } = dre;
  const points = evolution.map((row) => ({
    ...row, label: monthName(row.month), grossRevenue: Number(row.grossRevenue), costs: Number(row.costs), netResult: Number(row.netResult),
  }));

  return (
    <>
      <Panel
        title="Este mês"
        description={`De ${formatDay(dre.from)} a ${formatDay(dre.to)}`}
        actions={<Button size="small" onClick={() => onGo('dre')}>Ver DRE completo</Button>}
      >
        {!dre.quality.complete && <p className="finance-partial"><strong>Resultado parcial estimado.</strong> {dre.alerts[0]}</p>}
        <dl className="finance-stats">
          <Stat label="Faturamento bruto" value={money(result.input.grossRevenue)} hint={`${dre.orders} ${dre.orders === 1 ? 'pedido' : 'pedidos'}`} />
          <Stat label="Receita líquida" value={money(result.netRevenue)} hint="Sem descontos, estornos e impostos" />
          <Stat label="Custo das mercadorias" value={money(result.input.cmv)} hint={result.cmvPercent == null ? '' : `${percent(result.cmvPercent)} da receita líquida`} />
          <Stat label="Margem de contribuição" value={money(result.contribution)} hint={percent(result.contributionMargin)} negative={Number(result.contribution) < 0} />
          <Stat label="Resultado líquido" value={money(result.netResult)} hint={`Margem líquida ${percent(result.netMargin)}`} negative={Number(result.netResult) < 0} />
        </dl>
        {Number(dre.upcomingExpenses) > 0 && <p className="finance-note">Ainda entram neste mês {money(dre.upcomingExpenses)} em despesas previstas.</p>}
        <QualityBar quality={dre.quality} />
      </Panel>

      {insights.length > 0 && (
        <Panel title="Pontos de atenção">
          <ul className="finance-insights">{insights.map((row) => <li key={row.key} className={row.tone === 'SUCCESS' ? 'is-good' : ''}>{row.text}</li>)}</ul>
        </Panel>
      )}

      <div className="finance-columns">
        <Panel title="Faturamento e resultado" description="Últimos seis meses. O mês atual vai até hoje.">
          <div className="finance-legend"><span className="is-revenue">Faturamento bruto</span><span className="is-result">Resultado líquido</span></div>
          <div className="finance-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={points} barGap={2} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--color-border)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={64} tickFormatter={compact} />
                <ReferenceLine y={0} stroke="var(--color-text-muted)" />
                <Tooltip content={<MonthTooltip />} cursor={{ fill: 'var(--color-surface-muted)' }} />
                <Bar dataKey="grossRevenue" fill="var(--finance-revenue)" radius={[4, 4, 0, 0]} maxBarSize={24} />
                <Bar dataKey="netResult" fill="var(--finance-result)" radius={[4, 4, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <BreakEven />
      </div>
      <div className="finance-columns"><Goals /><Recap /></div>
    </>
  );
}
