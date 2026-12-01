import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Alert, Box, Button, Chip } from '@mui/material';
import { PageHeader } from '../../../commons/components/PageHeader';
import { PageTabs } from '../../../commons/components/PageTabs';
import { Loading } from '../../../commons/components/Loading';
import { getFirstPurchaseCampaign } from '../../../services/firstPurchaseService';
import FirstPurchaseOverviewTab from './FirstPurchaseOverviewTab';
import FirstPurchaseSettingsTab from './FirstPurchaseSettingsTab';
import FirstPurchaseSharingTab from './FirstPurchaseSharingTab';

const TABS = [
  { value: 'overview', label: 'Visão geral' },
  { value: 'settings', label: 'Configurações' },
  { value: 'sharing', label: 'Divulgação' },
];

export const STATUS_CHIP = {
  ACTIVE: { label: 'Campanha ativa', color: 'success' },
  SCHEDULED: { label: 'Agendada', color: 'info' },
  PAUSED: { label: 'Pausada', color: 'warning' },
  ENDED: { label: 'Encerrada', color: 'default' },
  EXHAUSTED: { label: 'Esgotada', color: 'warning' },
  DRAFT: { label: 'Rascunho', color: 'default' },
};

/** Marketing e Vendas → Primeira compra (Weper Primeira Compra). */
export default function FirstPurchaseAdmin() {
  const location = useLocation();
  const [tab, setTab] = useState('overview');
  const [campaign, setCampaign] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    return getFirstPurchaseCampaign()
      .then((response) => {
        setCampaign(response.data);
        if (!response.data?.saved || new URLSearchParams(location.search).get('sugestao')) setTab('settings');
      })
      .catch((err) => setError(err?.response?.data?.message || 'Não foi possível carregar a campanha.'));
  }, [location.search]);

  useEffect(() => { load(); }, [load]);

  const chip = campaign?.saved ? STATUS_CHIP[campaign.effectiveStatus] || STATUS_CHIP.DRAFT : { label: 'Não configurada', color: 'default' };
  return (
    <Box>
      <PageHeader
        title="Primeira compra"
        description="Weper Primeira Compra: benefício exclusivo no primeiro pedido pelo seu delivery, com artes prontas para divulgar."
        actions={campaign ? <Chip label={chip.label} color={chip.color} /> : null}
      />
      {error ? <Alert severity="error" action={<Button color="inherit" onClick={load}>Tentar novamente</Button>}>{error}</Alert> : null}
      {!campaign && !error ? <Loading loadingMessage="Carregando campanha..." /> : null}
      {campaign ? (
        <>
          <PageTabs id="first-purchase" label="Seções da primeira compra" value={tab} onChange={setTab} tabs={TABS} />
          <div role="tabpanel" id={`first-purchase-panel-${tab}`} aria-labelledby={`first-purchase-tab-${tab}`}>
            {tab === 'overview' ? <FirstPurchaseOverviewTab campaign={campaign} /> : null}
            {tab === 'settings' ? <FirstPurchaseSettingsTab campaign={campaign} onChange={setCampaign} /> : null}
            {tab === 'sharing' ? <FirstPurchaseSharingTab campaign={campaign} /> : null}
          </div>
        </>
      ) : null}
    </Box>
  );
}
