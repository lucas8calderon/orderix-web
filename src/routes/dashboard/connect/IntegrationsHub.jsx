import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import SyncIcon from '@mui/icons-material/Sync';
import { PageHeader } from '../../../commons/components/PageHeader';
import { PageTabs } from '../../../commons/components/PageTabs';
import { StatusBadge } from '../../../commons/components/StatusBadge';
import { getIfoodConnection } from '../../../services/ifoodConnect';
import { getFood99Connection } from '../../../services/food99Connect';
import { getKeetaConnection } from '../../../services/keetaConnect';
import { IfoodIntegrationPanel } from './IfoodIntegrationPanel';
import { Food99IntegrationPanel } from './Food99IntegrationPanel';
import { KeetaIntegrationPanel } from './KeetaIntegrationPanel';

/**
 * Sistema → Integrações: um lugar só para as plataformas externas. Novas integrações entram em
 * PLATFORMS, sem item novo no menu lateral. A configuração de cada uma continua no painel dela.
 */
export const PLATFORMS = [
  {
    id: 'ifood',
    group: 'marketplaces',
    name: 'iFood',
    kind: 'Marketplace de delivery',
    description: 'Receba e gerencie seus pedidos do iFood diretamente na Weper.',
    logo: { background: '#EA1D2C', color: '#FFFFFF', text: 'ifood', italic: true },
    load: getIfoodConnection,
    Panel: IfoodIntegrationPanel,
  },
  {
    id: 'food99',
    group: 'marketplaces',
    name: '99Food',
    kind: 'Marketplace de delivery',
    description: 'Centralize os pedidos da 99Food e simplifique sua operação.',
    logo: { background: '#FFE14A', color: '#111111', text: '99\nFood' },
    comingSoon: true,
    load: getFood99Connection,
    Panel: Food99IntegrationPanel,
  },
  {
    id: 'keeta',
    group: 'marketplaces',
    name: 'Keeta',
    kind: 'Marketplace de delivery',
    description: 'Integre seus pedidos da Keeta ao painel de atendimento e cozinha.',
    logo: { background: '#F5C518', color: '#111111', text: 'Keeta' },
    comingSoon: true,
    load: getKeetaConnection,
    Panel: KeetaIntegrationPanel,
  },
];

const GROUPS = [{ id: 'marketplaces', label: 'Marketplaces e delivery' }];

const TABS = [
  { value: 'all', label: 'Todas' },
  { value: 'connected', label: 'Conectadas' },
  { value: 'available', label: 'Disponíveis' },
];

/**
 * Situação exibida no card. "Conectado" só quando a loja recebe pedidos de uma conta real ou da loja de
 * teste do marketplace; o simulador nunca aparece como conectado.
 */
export function integrationState(connection) {
  if (!connection || !connection.merchantId || connection.receivingEnabled !== true) {
    return { connected: false, label: 'Não conectado', tone: 'neutral' };
  }
  const environment = String(connection.environment || connection.mode || 'MOCK').toUpperCase();
  if (environment === 'MOCK') {
    return { connected: false, label: 'Simulador', tone: 'info' };
  }
  if (environment === 'SANDBOX') {
    return { connected: true, label: 'Conectado · teste', tone: 'success' };
  }
  return { connected: true, label: 'Conectado', tone: 'success' };
}

/** Plataforma anunciada, mas ainda desligada no servidor: a loja vê "Em breve" e não abre o painel. */
export function platformState(platform, connection) {
  if (platform.comingSoon && connection?.enabled !== true) {
    return { connected: false, soon: true, label: 'Em breve', tone: 'info' };
  }
  return integrationState(connection);
}

function PlatformLogo({ logo }) {
  return (
    <Box
      aria-hidden="true"
      sx={{
        width: 56,
        height: 56,
        borderRadius: '12px',
        bgcolor: logo.background,
        color: logo.color,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: '0 0 auto',
        fontWeight: 900,
        fontSize: logo.text.includes('\n') ? 14 : 15,
        lineHeight: 1,
        fontStyle: logo.italic ? 'italic' : 'normal',
        letterSpacing: '-0.03em',
        textAlign: 'center',
        whiteSpace: 'pre-line',
        border: '2px solid',
        borderColor: 'background.paper',
        boxShadow: '0 0 0 1px var(--color-border)',
      }}
    >
      {logo.text}
    </Box>
  );
}

function Stat({ label, value, color }) {
  return (
    <Box role="group" aria-label={label} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2, bgcolor: 'var(--color-surface)' }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography sx={{ mt: 1, fontSize: 32, fontWeight: 700, lineHeight: 1.1, color }}>{value}</Typography>
    </Box>
  );
}

function PlatformCard({ platform, state, loading, onOpen }) {
  return (
    <Box
      component="article"
      aria-label={platform.name}
      sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2, bgcolor: 'var(--color-surface)' }}
    >
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
        <PlatformLogo logo={platform.logo} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h3" sx={{ fontWeight: 700 }}>{platform.name}</Typography>
          <Typography variant="body2" color="text.secondary">{platform.kind}</Typography>
        </Box>
        {loading ? null : <StatusBadge label={state.label} tone={state.tone} />}
      </Box>
      <Typography variant="body2" sx={{ mt: 2 }}>{platform.description}</Typography>
      {state.connected ? (
        <Box sx={{
          mt: 2, pt: 2, borderTop: '1px solid', borderColor: 'divider',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap',
        }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'text.secondary' }}>
            <SyncIcon fontSize="small" aria-hidden />
            <Typography variant="body2">Sincronização ativa</Typography>
          </Box>
          <Button variant="outlined" onClick={() => onOpen(platform)}>Gerenciar integração</Button>
        </Box>
      ) : state.soon ? null : (
        <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="contained" disabled={loading} onClick={() => onOpen(platform)}>
            {state.label === 'Simulador' ? 'Gerenciar integração' : 'Conectar plataforma'}
          </Button>
        </Box>
      )}
    </Box>
  );
}

export default function IntegrationsHub({ platforms = PLATFORMS }) {
  const [tab, setTab] = useState('all');
  const [connections, setConnections] = useState({});
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    // Uma plataforma fora do ar (ou ainda não publicada no servidor) não derruba as outras.
    const results = await Promise.all(platforms.map((platform) => platform.load().catch(() => null)));
    const next = {};
    platforms.forEach((platform, index) => { next[platform.id] = results[index]; });
    setConnections(next);
    setLoading(false);
  }, [platforms]);

  useEffect(() => { load(); }, [load]);

  const states = useMemo(() => {
    const map = {};
    platforms.forEach((platform) => { map[platform.id] = platformState(platform, connections[platform.id]); });
    return map;
  }, [platforms, connections]);

  const availableCount = platforms.filter((platform) => !states[platform.id].soon).length;
  const testing = Object.values(connections).some((connection) => connection?.enabled === true && connection.mode !== 'PRODUCTION');
  const connectedCount = platforms.filter((platform) => states[platform.id].connected).length;
  const visible = platforms.filter((platform) => {
    if (tab === 'connected') return states[platform.id].connected;
    if (tab === 'available') return !states[platform.id].connected && !states[platform.id].soon;
    return true;
  });

  const close = () => {
    setOpen(null);
    load();
  };

  const OpenPanel = open?.Panel;

  return (
    <Box>
      <PageHeader
        title="Integrações"
        description="Conecte suas plataformas favoritas e centralize sua operação em um só lugar."
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5, mb: 3 }}>
        <Stat label="Disponíveis" value={loading ? '—' : availableCount} color="primary.main" />
        <Stat label="Conectadas" value={loading ? '—' : connectedCount} color="success.main" />
        <Stat label="Desconectadas" value={loading ? '—' : availableCount - connectedCount} />
      </Box>
      <PageTabs id="integracoes" label="Integrações" value={tab} onChange={setTab} tabs={TABS} />
      {GROUPS.map((group) => {
        const items = visible.filter((platform) => platform.group === group.id);
        if (!items.length) return null;
        return (
          <Box key={group.id} component="section" aria-label={group.label} sx={{ mt: 2 }}>
            <Typography component="h2" sx={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', mb: 1.5 }}>
              {group.label}
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {items.map((platform) => (
                <PlatformCard
                  key={platform.id}
                  platform={platform}
                  state={states[platform.id]}
                  loading={loading}
                  onOpen={setOpen}
                />
              ))}
            </Box>
          </Box>
        );
      })}
      {!visible.length && !loading ? (
        <Box sx={{ mt: 3, display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
          <CheckCircleOutlineIcon fontSize="small" aria-hidden />
          <Typography variant="body2">
            {tab === 'connected' ? 'Nenhuma plataforma conectada ainda.' : 'Todas as plataformas já estão conectadas.'}
          </Typography>
        </Box>
      ) : null}
      {testing ? (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>
          As integrações estão em fase de testes. Pedidos de teste e do simulador ficam fora do faturamento.
        </Typography>
      ) : null}
      <Dialog open={Boolean(open)} onClose={close} fullWidth maxWidth="md" aria-labelledby="integration-dialog-title">
        <DialogTitle id="integration-dialog-title" sx={{ pr: 6 }}>
          {open ? `Gerenciar ${open.name}` : ''}
          <IconButton aria-label="Fechar" onClick={close} sx={{ position: 'absolute', right: 8, top: 8 }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {OpenPanel ? <OpenPanel /> : null}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
