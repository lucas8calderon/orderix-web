import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControlLabel,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { getCurrentUser } from '../../../services/session';
import { isPlatformAdmin, isStoreAdmin } from '../../../services/accessControl';
import { connectErrorMessage } from '../../../services/ifoodConnect';
import {
  getKeetaConnection,
  keetaStatusLabel,
  listKeetaEvents,
  showKeetaSimulator,
  testKeetaConnection,
  updateKeetaMerchant,
  updateKeetaReceiving,
} from '../../../services/keetaConnect';
import { KeetaMark, KeetaTestNotice } from './keetaUi';
import { IfoodSimulator } from './IfoodSimulator';

function canOpenStoreSimulator(user) {
  return isStoreAdmin(user) || isPlatformAdmin(user);
}

function formatWhen(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-BR');
}

export function KeetaIntegrationPanel() {
  const [connection, setConnection] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [merchantId, setMerchantId] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [simulatorOpen, setSimulatorOpen] = useState(false);

  const applyConnection = (data) => {
    setConnection(data || null);
    setMerchantId(data?.merchantId || '');
    setMerchantName(data?.merchantName || '');
  };

  const reload = async () => {
    const data = await getKeetaConnection();
    applyConnection(data);
    const rows = await listKeetaEvents().catch(() => []);
    setEvents(rows);
    return data;
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    getKeetaConnection()
      .then(async (data) => {
        if (!active) return;
        applyConnection(data);
        const rows = await listKeetaEvents().catch(() => []);
        if (!active) return;
        setEvents(rows);
        setLoadError('');
      })
      .catch((error) => {
        if (!active) return;
        if (error?.response?.status === 404) {
          applyConnection({ enabled: false, mode: null, connectionStatus: 'NOT_CONFIGURED' });
          setLoadError('A integração Keeta não está habilitada nesta loja.');
          return;
        }
        applyConnection(null);
        setLoadError(connectErrorMessage(error, 'Não foi possível carregar a integração Keeta.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const simulatorVisible = showKeetaSimulator(connection) && canOpenStoreSimulator(getCurrentUser());
  const mockMode = connection?.mode === 'MOCK';

  const run = async (task, fallback) => {
    setBusy(true);
    setFeedback(null);
    try {
      await task();
    } catch (error) {
      setFeedback({ severity: 'error', text: connectErrorMessage(error, fallback) });
    } finally {
      setBusy(false);
    }
  };

  const changeReceiving = (enabled) => run(async () => {
    await updateKeetaReceiving(enabled);
    await reload();
    setFeedback({
      severity: 'success',
      text: enabled ? 'Recebimento ativado.' : 'Recebimento desativado.',
    });
  }, 'Não foi possível alterar o recebimento.');

  const saveMerchant = () => run(async () => {
    await updateKeetaMerchant({
      merchantId: merchantId.trim(),
      merchantName: merchantName.trim(),
      receivingEnabled: connection?.receivingEnabled === true,
    });
    await reload();
    setFeedback({ severity: 'success', text: 'Identificação fictícia salva.' });
  }, 'Não foi possível salvar a identificação.');

  const testConnection = () => run(async () => {
    const result = await testKeetaConnection();
    if (result?.ok === true) {
      setFeedback({ severity: 'success', text: result.message || 'A conexão de teste respondeu.' });
    } else {
      setFeedback({ severity: 'warning', text: result?.message || 'A conexão de teste não foi confirmada.' });
    }
    await reload();
  }, 'Não foi possível testar a conexão.');

  if (simulatorOpen && simulatorVisible) {
    return <IfoodSimulator variant="store" initialProvider="KEETA" onBack={() => setSimulatorOpen(false)} />;
  }

  return (
    <Box className="settings-card" sx={{ p: { xs: 2, sm: 3 }, mt: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2, backgroundColor: 'var(--color-surface)' }}>
      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', mb: 2 }}>
        <KeetaMark />
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
            <Typography component="h2" sx={{ fontWeight: 700, fontSize: 20 }}>Keeta</Typography>
            {mockMode ? <Chip size="small" label="Ambiente simulado" sx={{ backgroundColor: '#F5C518', color: '#1A1A1A', fontWeight: 700 }} /> : null}
          </Box>
          <Typography variant="body2" color="text.secondary">
            Recebe pedidos da integração em desenvolvimento e normaliza o que chega na loja.
          </Typography>
        </Box>
      </Box>
      <KeetaTestNotice />
      {loading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress size={28} /></Box> : null}
      {loadError ? <Alert severity="warning" sx={{ mb: 2 }}>{loadError}</Alert> : null}
      {!loading && connection ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5, mb: 2 }}>
          <Info label="Status" value={keetaStatusLabel(connection)} />
          <Info label="Modo" value={connection.mode || '—'} />
          <Info label="Merchant ID" value={connection.merchantId || '—'} />
          <Info label="Loja no provedor" value={connection.merchantName || '—'} />
          <Info label="Última sincronização" value={formatWhen(connection.lastSyncAt)} />
          <Info label="Pedidos recebidos" value={connection.ordersReceived ?? 0} />
          <Info label="Falhas" value={connection.failureCount ?? 0} />
          <Info label="Recebimento" value={connection.receivingEnabled ? 'Ativo' : 'Inativo'} />
        </Box>
      ) : null}
      {!loading && connection?.enabled === true ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <FormControlLabel
            control={(
              <Switch
                checked={connection.receivingEnabled === true}
                onChange={(event) => changeReceiving(event.target.checked)}
                disabled={busy}
              />
            )}
            label="Receber pedidos"
          />
          {mockMode ? (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
              <TextField
                label="Merchant ID fictício"
                value={merchantId}
                onChange={(event) => setMerchantId(event.target.value)}
                helperText="Identificação de teste. Vale só neste ambiente de desenvolvimento."
              />
              <TextField
                label="Nome fictício na Keeta"
                value={merchantName}
                onChange={(event) => setMerchantName(event.target.value)}
              />
            </Box>
          ) : null}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="outlined" onClick={testConnection} disabled={busy} sx={{ textTransform: 'none' }}>
              Testar conexão
            </Button>
            {mockMode ? (
              <Button variant="contained" onClick={saveMerchant} disabled={busy} sx={{ textTransform: 'none' }}>
                Salvar identificação fictícia
              </Button>
            ) : null}
            {simulatorVisible ? (
              <Button variant="outlined" onClick={() => setSimulatorOpen(true)} sx={{ textTransform: 'none' }}>
                Abrir simulador de testes
              </Button>
            ) : null}
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 700, mb: 1 }}>Eventos recentes</Typography>
            {events.length === 0 ? (
              <Typography variant="body2" color="text.secondary">Nenhum evento Keeta nesta loja.</Typography>
            ) : (
              events.map((event) => (
                <Typography key={event.id || event.externalEventId} variant="body2">
                  {event.eventType || '—'} · {event.status || '—'} · {formatWhen(event.createdAt)}
                </Typography>
              ))
            )}
          </Box>
        </Box>
      ) : null}
      {feedback ? <Alert sx={{ mt: 2 }} severity={feedback.severity}>{feedback.text}</Alert> : null}
    </Box>
  );
}

function Info({ label, value }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{value}</Typography>
    </Box>
  );
}
