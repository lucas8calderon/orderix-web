import { useState } from 'react';
import { Button } from '@mui/material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loading } from '../../../commons/components/Loading';
import { PageHeader } from '../../../commons/components/PageHeader';
import { PageTabs } from '../../../commons/components/PageTabs';
import { PATHS } from '../../../services/accessControl';
import { getSettings, saveSettings } from '../../../services/finance';
import { CashFlow } from './CashFlow';
import { DreReport } from './DreReport';
import { Entries } from './Entries';
import { Receivables } from './Receivables';
import { Setup } from './Setup';
import { Summary } from './Summary';
import { errorText, LoadError, useLoad } from './financeUi';
import '../dashboard-gerencial/DashboardGerencial.css';
import './Financeiro.css';

const TABS = [
  { value: 'resumo', label: 'Resumo' },
  { value: 'dre', label: 'DRE' },
  { value: 'despesas', label: 'Contas a pagar' },
  { value: 'receber', label: 'Contas a receber' },
  { value: 'caixa', label: 'Fluxo de caixa' },
  { value: 'cadastros', label: 'Custos e cadastros' },
];

const STEPS = {
  EXPENSES: { title: 'Despesas fixas', text: 'Aluguel, salários, energia, internet, sistemas e contabilidade.', tab: 'despesas' },
  COSTS: { title: 'Custo dos produtos', text: 'O custo de cada produto ou um percentual estimado.', tab: 'cadastros' },
  FEES: { title: 'Taxas', text: 'Cartão, Pix e comissão dos marketplaces.', tab: 'cadastros' },
  TAXES: { title: 'Impostos', text: 'O percentual sobre vendas que o seu contador informar.', tab: 'cadastros' },
  GOAL: { title: 'Metas', text: 'Quanto você quer faturar por mês.', tab: null },
};

function Onboarding({ settings, onGo, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const open = settings.steps.filter((step) => !step.done && !step.skipped);
  if (!open.length) return null;
  const finished = settings.steps.length - open.length;

  const skip = async (key) => {
    setBusy(true);
    setError('');
    try {
      onChanged(await saveSettings({ skippedSteps: [...settings.skippedSteps, key] }));
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="finance-panel finance-start" aria-label="Primeiros passos do Financeiro">
      <h2>Descubra quanto seu estabelecimento realmente lucra.</h2>
      <p>A Weper já acompanha suas vendas. Agora, vamos organizar seus custos e despesas para mostrar o resultado financeiro do seu negócio.</p>
      <div className="finance-progress" role="progressbar" aria-valuemin={0} aria-valuemax={settings.steps.length} aria-valuenow={finished} aria-label="Etapas concluídas">
        <span style={{ width: `${(finished / settings.steps.length) * 100}%` }} />
      </div>
      <ul className="finance-steps">
        {open.map((step) => (
          <li key={step.key}>
            <div><strong>{STEPS[step.key].title}</strong><span>{STEPS[step.key].text}</span></div>
            <div className="finance-actions">
              <Button size="small" disabled={busy} onClick={() => skip(step.key)} aria-label={`Pular ${STEPS[step.key].title}`}>Pular</Button>
              <Button size="small" variant="outlined" onClick={() => onGo(STEPS[step.key].tab)} aria-label={`Preencher ${STEPS[step.key].title}`}>Preencher</Button>
            </div>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="finance-error">{error}</p>}
    </section>
  );
}

export default function Financeiro() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [filter, setFilter] = useState(null);
  const { data: loaded, error, loading, reload } = useLoad(getSettings);
  const [changed, setChanged] = useState(null);
  const settings = changed || loaded;
  const tab = TABS.some((item) => item.value === params.get('aba')) ? params.get('aba') : 'resumo';

  const go = (next, entryFilter = null) => {
    if (!next) {
      navigate(PATHS.APP_DASHBOARD);
      return;
    }
    setFilter(entryFilter);
    setParams({ aba: next });
    // As etapas concluídas mudam conforme os cadastros feitos nas outras abas.
    setChanged(null);
    reload();
  };

  return (
    <div className="finance">
      <PageHeader title="Financeiro" description="Custos, despesas, caixa e resultado da sua loja. Relatório gerencial, não substitui a contabilidade." />
      <PageTabs id="financeiro" label="Áreas do Financeiro" value={tab} onChange={(next) => go(next)} tabs={TABS} />
      {error && <LoadError message={error} onRetry={reload} />}
      {!settings && loading && <Loading loadingMessage="Abrindo o Financeiro..." />}
      {settings && (
        <div role="tabpanel" id={`financeiro-panel-${tab}`} aria-labelledby={`financeiro-tab-${tab}`}>
          {tab === 'resumo' && <><Onboarding settings={settings} onGo={go} onChanged={setChanged} /><Summary onGo={go} /></>}
          {tab === 'dre' && <DreReport onOpenEntries={(entryFilter) => go('despesas', entryFilter)} />}
          {tab === 'despesas' && <Entries key={JSON.stringify(filter)} initial={filter} />}
          {tab === 'receber' && <Receivables />}
          {tab === 'caixa' && <CashFlow />}
          {tab === 'cadastros' && <Setup settings={settings} onSettings={setChanged} />}
        </div>
      )}
    </div>
  );
}
