import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { getCurrentUser } from '../../../services/session';
import { isPlatformAdmin, isStoreAdmin } from '../../../services/accessControl';
import {
  connectErrorMessage,
  connectionStatusLabel,
  environmentLabel,
  getIfoodConnection,
  showIfoodSimulator,
  testIfoodConnection,
  updateIfoodMerchant,
  updateIfoodAutoConfirm,
  updateIfoodMarketplacePrints,
  updateIfoodReceiving,
} from '../../../services/ifoodConnect';
import { IfoodMark, IfoodTestNotice } from './ifoodUi';
import { IfoodSimulator } from './IfoodSimulator';
import { IfoodStoreAuthorization } from './IfoodStoreAuthorization';

function canOpenStoreSimulator(user) {
  return isStoreAdmin(user) || isPlatformAdmin(user);
}

function formatWhen(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-BR');
}

export function IfoodIntegrationPanel() {
  const [connection, setConnection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [merchantId, setMerchantId] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [environment, setEnvironment] = useState('MOCK');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [simulatorOpen, setSimulatorOpen] = useState(false);

  const applyConnection = (data) => {
    setConnection(data || null);
    setMerchantId(data?.merchantId || '');
    setMerchantName(data?.merchantName || '');
    setEnvironment(data?.environment || 'MOCK');
  };

  const reload = async () => {
    const data = await getIfoodConnection();
    applyConnection(data);
    return data;
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    getIfoodConnection()
      .then((data) => {
        if (!active) return;
        applyConnection(data);
        setLoadError('');
      })
      .catch((error) => {
        if (!active) return;
        if (error?.response?.status === 404) {
          applyConnection({ enabled: false, mode: null, connectionStatus: 'NOT_CONFIGURED' });
          setLoadError('A integração iFood não está habilitada nesta loja.');
          return;
        }
        applyConnection(null);
        setLoadError(connectErrorMessage(error, 'Não foi possível carregar a integração iFood.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const sandboxStore = connection?.environment === 'SANDBOX';
  const simulatorVisible = showIfoodSimulator(connection) && !sandboxStore && canOpenStoreSimulator(getCurrentUser());
  const mockMode = connection?.mode === 'MOCK';
  const production = connection?.mode === 'PRODUCTION';
  // O processo em SANDBOX aceita o merchant da loja de teste do Portal do Parceiro.
  const editable = mockMode || connection?.mode === 'SANDBOX';
  const sandboxChoice = connection?.sandboxAvailable === true;
  const realMerchant = environment === 'SANDBOX';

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
    await updateIfoodReceiving(enabled);
    await reload();
    setFeedback({
      severity: 'success',
      text: enabled ? 'Recebimento ativado.' : 'Recebimento desativado.',
    });
  }, 'Não foi possível alterar o recebimento.');

  const changeAutoConfirm = (autoConfirm) => run(async () => {
    await updateIfoodAutoConfirm(autoConfirm);
    await reload();
    setFeedback({
      severity: 'success',
      text: autoConfirm ? 'Aceite automático ativado.' : 'Aceite automático desativado.',
    });
  }, 'Não foi possível alterar o aceite automático.');

  const changeMarketplacePrints = (marketplacePrints) => run(async () => {
    await updateIfoodMarketplacePrints(marketplacePrints);
    await reload();
    setFeedback({
      severity: 'success',
      text: marketplacePrints
        ? 'Pronto: a Weper Desktop não imprime mais os pedidos do iFood.'
        : 'Pronto: a Weper Desktop volta a imprimir os pedidos do iFood nos setores marcados.',
    });
  }, 'Não foi possível alterar a impressão.');

  const saveMerchant = () => run(async () => {
    await updateIfoodMerchant({
      merchantId: merchantId.trim(),
      merchantName: merchantName.trim(),
      receivingEnabled: connection?.receivingEnabled === true,
      environment: sandboxChoice ? environment : undefined,
    });
    await reload();
    setFeedback({
      severity: 'success',
      text: realMerchant
        ? 'Loja de teste do iFood vinculada. Gere um pedido de teste no Portal do Parceiro; ele aparece aqui em até 30 segundos.'
        : 'Identificação fictícia salva.',
    });
  }, 'Não foi possível salvar a identificação.');

  const testConnection = () => run(async () => {
    const result = await testIfoodConnection();
    if (result?.ok === true) {
      setFeedback({ severity: 'success', text: result.message || 'A conexão de teste respondeu.' });
    } else {
      setFeedback({ severity: 'warning', text: result?.message || 'A conexão de teste não foi confirmada.' });
    }
    await reload();
  }, 'Não foi possível testar a conexão.');

  if (simulatorOpen && simulatorVisible) {
    return <IfoodSimulator variant="store" onBack={() => setSimulatorOpen(false)} />;
  }

  return (
    <Box className="settings-card" sx={{ p: { xs: 2, sm: 3 }, border: '1px solid', borderColor: 'divider', borderRadius: 2, backgroundColor: 'var(--color-surface)' }}>
      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', mb: 2 }}>
        <IfoodMark />
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
            <Typography component="h2" sx={{ fontWeight: 700, fontSize: 20 }}>iFood</Typography>
            {mockMode ? <Chip size="small" variant="outlined" label="Homologação" /> : null}
          </Box>
          <Typography variant="body2" color="text.secondary">
            {production
              ? 'Os pedidos do iFood chegam direto no painel e na cozinha da Weper.'
              : 'Recebe pedidos da integração em desenvolvimento e normaliza o que chega na loja.'}
          </Typography>
        </Box>
      </Box>
      {production ? null : <IfoodTestNotice />}
      {loading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress size={28} /></Box> : null}
      {loadError ? <Alert severity="warning" sx={{ mb: 2 }}>{loadError}</Alert> : null}
      {!loading && connection ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5, mb: 2 }}>
          <Info label="Status" value={connectionStatusLabel(connection.connectionStatus)} />
          {production ? null : <Info label="Modo" value={connection.mode || '—'} />}
          <Info label="Merchant ID" value={connection.merchantId || '—'} />
          <Info label="Loja no provedor" value={connection.merchantName || '—'} />
          <Info label="Última sincronização" value={formatWhen(connection.lastSyncAt)} />
          <Info label="Pedidos recebidos" value={connection.ordersReceived ?? 0} />
          <Info label="Falhas" value={connection.failureCount ?? 0} />
          <Info label="Recebimento" value={connection.receivingEnabled ? 'Ativo' : 'Inativo'} />
          {connection.environment ? <Info label="Ambiente" value={environmentLabel(connection.environment)} /> : null}
        </Box>
      ) : null}
      {!loading && connection?.lastError ? (
        <Alert severity="warning" sx={{ mb: 2 }}>Último erro: {connection.lastError}</Alert>
      ) : null}
      {!loading && connection?.storeAuthorizationAvailable ? (
        <Box sx={{ mb: 2 }}>
          <IfoodStoreAuthorization connection={connection} onChange={applyConnection} />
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
          {connection.merchantId && connection.environment && connection.environment !== 'MOCK' ? (
            <Box>
              <FormControlLabel
                control={(
                  <Switch
                    checked={connection.autoConfirm === true}
                    onChange={(event) => changeAutoConfirm(event.target.checked)}
                    disabled={busy || connection.receivingEnabled !== true}
                  />
                )}
                label="Aceitar pedidos automaticamente"
              />
              <Typography variant="body2" color="text.secondary">
                O pedido é confirmado no iFood assim que chega e vai direto para a cozinha e para a impressão
                automática do Weper Desktop. Desligue o aceite automático no Gestor de Pedidos do iFood para o
                pedido não ser aceito e impresso duas vezes.
              </Typography>
              <FormControlLabel
                sx={{ mt: 1 }}
                control={(
                  <Switch
                    checked={connection.marketplacePrints === true}
                    onChange={(event) => changeMarketplacePrints(event.target.checked)}
                    disabled={busy}
                  />
                )}
                label="O iFood já imprime meus pedidos"
              />
              <Typography variant="body2" color="text.secondary">
                Ligue se a impressão automática do Gestor de Pedidos do iFood está ativa. A Weper Desktop deixa de
                imprimir os pedidos do iFood, em todos os computadores da loja, e continua avisando quando chegam.
                Balcão, mesas, comandas e delivery continuam imprimindo pela Weper.
              </Typography>
            </Box>
          ) : null}
          {editable ? (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
              {sandboxChoice ? (
                <TextField
                  select
                  label="Origem dos pedidos"
                  value={environment}
                  onChange={(event) => setEnvironment(event.target.value)}
                  sx={{ gridColumn: { sm: '1 / -1' } }}
                  helperText={realMerchant
                    ? 'Pedidos gerados na loja de teste do Portal do Parceiro iFood. Ficam fora do faturamento.'
                    : 'Pedidos fictícios gerados pelo simulador da Weper.'}
                >
                  <MenuItem value="MOCK">{environmentLabel('MOCK')}</MenuItem>
                  <MenuItem value="SANDBOX">{environmentLabel('SANDBOX')}</MenuItem>
                </TextField>
              ) : null}
              <TextField
                label={realMerchant ? 'Merchant ID da loja de teste' : 'Merchant ID fictício'}
                value={merchantId}
                onChange={(event) => setMerchantId(event.target.value)}
                helperText={realMerchant
                  ? 'Copie do Portal do Parceiro iFood (loja de teste).'
                  : 'Identificação de teste. Vale só neste ambiente de desenvolvimento.'}
              />
              <TextField
                label={realMerchant ? 'Nome da loja no iFood' : 'Nome fictício no iFood'}
                value={merchantName}
                onChange={(event) => setMerchantName(event.target.value)}
              />
            </Box>
          ) : null}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="outlined" onClick={testConnection} disabled={busy} sx={{ textTransform: 'none' }}>
              Testar conexão
            </Button>
            {editable ? (
              <Button variant="contained" onClick={saveMerchant} disabled={busy} sx={{ textTransform: 'none' }}>
                {realMerchant ? 'Salvar loja de teste' : 'Salvar identificação fictícia'}
              </Button>
            ) : null}
            {simulatorVisible ? (
              <Button variant="outlined" onClick={() => setSimulatorOpen(true)} sx={{ textTransform: 'none' }}>
                Abrir simulador de testes
              </Button>
            ) : null}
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
