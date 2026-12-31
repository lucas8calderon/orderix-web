import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@mui/material';
import { Award, Lock } from 'lucide-react';
import { EmptyState } from '../../../commons/components/EmptyState';
import { Loading } from '../../../commons/components/Loading';
import { PageHeader } from '../../../commons/components/PageHeader';
import { PATHS } from '../../../services/accessControl';
import { getGrowthCenter, trackGrowth } from '../../../services/growthService';
import { formatDay, formatMoney } from '../../billing/subscriptionBillingModel';
import { useStoreGoal } from '../dashboard-gerencial/hook/useStoreGoal';
import { StoreGoalDialog } from '../dashboard-gerencial/StoreGoalDialog';
import { formatPercent, monthName } from './growthCopy';
import { InsightCards } from './GrowthInsights';
import { Progress } from './growthMotion';
import { achievementText, count, recapTitle } from './recapCopy';
import { RecapDialog } from './RecapDialog';
import './GrowthPrompt.css';
import './GrowthCenter.css';

const VISIBLE_RECAPS = 4;

function Panel({ id, title, action, children }) {
  return (
    <section className="growth-panel" aria-labelledby={id}>
      <div className="growth-panel__head"><h2 id={id}>{title}</h2>{action}</div>
      {children}
    </section>
  );
}

function CurrentMonth({ current, onEdit }) {
  const hasGoal = current.goal != null;
  const reached = hasGoal && Number(current.remaining) <= 0;
  const change = Number(current.change);
  return (
    <Panel id="growth-current" title={`Sua meta de ${monthName(current.month)}`} action={<Button size="small" onClick={onEdit}>{hasGoal ? 'Editar meta' : 'Definir meta'}</Button>}>
      <p className="growth-current__value"><strong>{formatMoney(current.revenue)}</strong>{hasGoal ? ` de ${formatMoney(current.goal)}` : ' faturados neste mês'}</p>
      {hasGoal ? (
        <>
          <Progress percent={current.percent} />
          <p><b>{formatPercent(current.percent)}</b> {reached ? 'da meta. Objetivo conquistado!' : `da meta. Faltam ${formatMoney(current.remaining)}.`}</p>
        </>
      ) : <p>Defina quanto quer faturar no mês para acompanhar o progresso e receber avisos.</p>}
      {current.change != null ? (
        <p>{change === 0 ? 'Até ontem, igual ao' : `Até ontem, ${formatPercent(Math.abs(change))} ${change > 0 ? 'acima' : 'abaixo'} do`} mesmo período do mês passado.</p>
      ) : null}
    </Panel>
  );
}

function Recaps({ rows, onOpen }) {
  const [all, setAll] = useState(false);
  return (
    <Panel id="growth-recaps" title="Retrospectivas" action={rows.length > VISIBLE_RECAPS ? <Button size="small" onClick={() => setAll(!all)}>{all ? 'Ver menos' : 'Ver todas'}</Button> : null}>
      {rows.length === 0 ? <p>Sua primeira retrospectiva aparece aqui depois de uma semana ou um mês com vendas.</p> : (
        <ul className="growth-recaps">
          {rows.slice(0, all ? rows.length : VISIBLE_RECAPS).map((row) => (
            <li key={row.id}>
              <button type="button" onClick={() => onOpen(row)}>
                <span><strong>{recapTitle(row)}</strong><small>{formatMoney(row.revenue)} em {count(row.orders, 'pedido', 'pedidos')}</small></span>
                <em>{row.finished ? 'Rever' : row.opened ? 'Continuar' : 'Ver agora'}</em>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Evolution({ rows, current }) {
  const max = Math.max(...rows.map((row) => Number(row.revenue)), 0);
  return (
    <Panel id="growth-evolution" title="Minha evolução">
      {max <= 0 ? <p>O faturamento de cada mês aparece aqui a partir da primeira venda.</p> : (
        <table className="growth-evolution">
          <thead className="recap__sr"><tr><th>Mês</th><th>Faturamento</th><th>Pedidos</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.month}>
                <th scope="row">{monthName(row.month)}{row.month === current ? <small>até agora</small> : null}</th>
                <td><i aria-hidden="true" style={{ width: `${(Number(row.revenue) / max) * 100}%` }} /><b>{formatMoney(row.revenue)}</b></td>
                <td>{count(row.orders, 'pedido', 'pedidos')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

/** O recorde não tem barra: antes dele não existe um alvo. */
function Achievement({ row }) {
  const record = row.recurrence === 'RECORD';
  const percent = row.progress == null || record ? null : Math.min(100, (Number(row.progress) / Number(row.threshold)) * 100);
  const goal = record ? 'Supere o melhor dia de faturamento da sua loja' : achievementText(row, row.threshold);
  return (
    <li className={row.unlocked ? 'is-unlocked' : ''}>
      <span className="growth-badge">{row.unlocked ? <Award aria-hidden="true" /> : <Lock aria-hidden="true" />}</span>
      <div>
        <h3>{row.title}</h3>
        <p>{row.unlocked && record ? achievementText(row, row.amount) : goal}</p>
        {row.unlocked
          ? <small>{row.times <= 1 ? 'Conquistada' : `${count(row.times, 'vez', 'vezes')}, a última`} em {formatDay(row.unlockedOn)}</small>
          : percent != null ? <><Progress percent={percent} label={`Progresso de ${row.title}`} /><small>{Math.floor(percent)}%</small></> : null}
      </div>
    </li>
  );
}

function Achievements({ rows }) {
  const unlocked = rows.filter((row) => row.unlocked).length;
  return (
    <Panel id="growth-achievements" title="Minhas conquistas" action={<span>{unlocked} de {rows.length}</span>}>
      <ul className="growth-achievements">
        {[...rows].sort((a, b) => Number(b.unlocked) - Number(a.unlocked)).map((row) => <Achievement key={row.code} row={row} />)}
      </ul>
    </Panel>
  );
}

function Connect({ connect }) {
  const navigate = useNavigate();
  const reported = useRef(false);
  const offering = !connect.allowed && connect.offerAvailable;
  useEffect(() => {
    if (!offering || reported.current) return;
    reported.current = true;
    trackGrowth('OFFER_SHOWN', { trigger: 'MY_GROWTH' });
  }, [offering]);
  if (!connect.allowed && !offering) return null;
  const know = () => {
    trackGrowth('OFFER_CLICKED', { trigger: 'MY_GROWTH' });
    navigate(PATHS.APP_WHATSAPP, { state: { growthTrigger: 'MY_GROWTH' } });
  };
  return (
    <Panel id="growth-connect" title="Weper Connect">
      <p>{connect.allowed
        ? 'Seu módulo está ativo. Acompanhe o atendimento no WhatsApp e os pedidos dos marketplaces.'
        : `Resposta automática no WhatsApp e pedidos do iFood no mesmo painel, por ${formatMoney(connect.monthlyPrice)}/mês.`}
      </p>
      <div className="growth-actions">
        {connect.allowed ? (
          <>
            <Button variant="outlined" onClick={() => navigate(PATHS.APP_WHATSAPP)}>Abrir WhatsApp</Button>
            <Button variant="outlined" onClick={() => navigate(PATHS.APP_INTEGRACOES)}>Abrir integrações</Button>
          </>
        ) : <Button variant="outlined" onClick={know}>Conhecer o Weper Connect</Button>}
      </div>
    </Panel>
  );
}

export default function GrowthCenter() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [recap, setRecap] = useState(null);
  const [editing, setEditing] = useState(false);
  const { goal, save } = useStoreGoal();

  const load = useCallback(() => getGrowthCenter()
    .then((next) => { setData(next); setFailed(false); })
    .catch(() => setFailed(true)), []);
  useEffect(() => { load(); }, [load]);

  if (!data) {
    return failed
      ? <EmptyState title="Não foi possível carregar seu crescimento" description="Tente de novo em instantes. O resto do painel continua funcionando." actionLabel="Tentar novamente" onAction={load} />
      : <Loading loadingMessage="Carregando seu crescimento..." />;
  }
  const dismiss = (id) => setData((current) => ({ ...current, insights: current.insights.filter((row) => row.id !== id) }));
  return (
    <div className="growth-center">
      <PageHeader title="Meu Crescimento" description="Acompanhe sua evolução e descubra novas oportunidades." />
      <CurrentMonth current={data.current} onEdit={() => setEditing(true)} />
      {data.insights.length ? <Panel id="growth-opportunities" title="Oportunidades"><InsightCards rows={data.insights} onDismiss={dismiss} /></Panel> : null}
      <div className="growth-center__pair">
        <Recaps rows={data.recaps} onOpen={setRecap} />
        <Evolution rows={data.evolution} current={data.current.month} />
      </div>
      {data.achievements.length ? <Achievements rows={data.achievements} /> : null}
      <Connect connect={data.connect} />
      {recap ? <RecapDialog id={recap.id} kind={recap.kind} backLabel="Voltar ao Meu Crescimento" onClose={() => { setRecap(null); load(); }} /> : null}
      {editing && goal ? <StoreGoalDialog goal={goal} onClose={() => setEditing(false)} onSave={(value) => save(value).then(load)} /> : null}
    </div>
  );
}
