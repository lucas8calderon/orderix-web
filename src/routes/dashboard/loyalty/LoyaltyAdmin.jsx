import { useEffect, useState } from 'react';
import { Alert, Box, Button, Chip } from '@mui/material';
import { PageHeader } from '../../../commons/components/PageHeader';
import { PageTabs } from '../../../commons/components/PageTabs';
import { Loading } from '../../../commons/components/Loading';
import { getLoyaltyProgram } from '../../../services/loyaltyService';
import LoyaltyOverviewTab from './LoyaltyOverviewTab';
import LoyaltySettingsTab from './LoyaltySettingsTab';
import LoyaltyHistoryTab from './LoyaltyHistoryTab';

const TABS = [
  { value: 'overview', label: 'Visão geral' },
  { value: 'settings', label: 'Configurações' },
  { value: 'history', label: 'Histórico de recompensas' },
];

/** Marketing → Fidelização (Weper Fideliza). */
export default function LoyaltyAdmin() {
  const [tab, setTab] = useState('overview');
  const [program, setProgram] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError('');
    getLoyaltyProgram()
      .then((response) => {
        if (cancelled) return;
        setProgram(response.data);
        if (!response.data?.id) setTab('settings');
      })
      .catch((err) => !cancelled && setError(err?.response?.data?.message || 'Não foi possível carregar o programa de fidelidade.'));
    return () => { cancelled = true; };
  }, [reload]);

  return (
    <Box>
      <PageHeader
        title="Programa de fidelidade"
        description="Weper Fideliza: cartão de selos do seu delivery. A cada ciclo de pedidos, o cliente escolhe um brinde do seu cardápio."
        actions={program ? (
          <Chip label={program.enabled ? 'Programa ativo' : 'Programa desativado'} color={program.enabled ? 'success' : 'default'} />
        ) : null}
      />
      {error ? (
        <Alert severity="error" action={<Button color="inherit" onClick={() => setReload((v) => v + 1)}>Tentar novamente</Button>}>{error}</Alert>
      ) : null}
      {!program && !error ? <Loading loadingMessage="Carregando programa..." /> : null}
      {program ? (
        <>
          <PageTabs id="loyalty" label="Seções da fidelização" value={tab} onChange={setTab} tabs={TABS} />
          <div role="tabpanel" id={`loyalty-panel-${tab}`} aria-labelledby={`loyalty-tab-${tab}`}>
            {tab === 'overview' ? <LoyaltyOverviewTab programEnabled={program.enabled} /> : null}
            {tab === 'settings' ? <LoyaltySettingsTab program={program} onSaved={setProgram} /> : null}
            {tab === 'history' ? <LoyaltyHistoryTab /> : null}
          </div>
        </>
      ) : null}
    </Box>
  );
}
