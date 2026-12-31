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
import { parseApiDateTime } from '../../../services/apiDateTime';
import { connectErrorMessage } from '../../../services/ifoodConnect';
import {
  food99StatusLabel,
  getFood99AuthorizationUrl,
  getFood99Connection,
  showFood99Simulator,
  testFood99Connection,
  updateFood99Merchant,
  updateFood99Options,
  updateFood99Receiving,
} from '../../../services/food99Connect';
import { Food99Mark, Food99TestNotice } from './food99Ui';
import { IfoodSimulator } from './IfoodSimulator';

function canOpenStoreSimulator(user) {
  return isStoreAdmin(user) || isPlatformAdmin(user);
}

function formatWhen(raw) {
  const value = parseApiDateTime(raw);
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-BR');
}

const MODE_LABELS = { MOCK: 'Simulado', SANDBOX: 'Teste', PRODUCTION: 'Produção' };

export function Food99IntegrationPanel() {
  const [connection, setConnection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [merchantId, setMerchantId] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [simulatorOpen, setSimulatorOpen] = useState(false);

  const applyConnection = (data) => {
    setConnection(data || null);
    setMerchantId(data?.merchantId || (data?.mode === 'MOCK' ? '' : data?.storeCode || ''));
    setMerchantName(data?.merchantName || '');
  };

  const reload = async () => {
    const data = await getFood99Connection();
    applyConnection(data);
    return data;
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    getFood99Connection()
      .then((data) => {
        if (!active) return;
        applyConnection(data);
        setLoadError('');
      })
      .catch((error) => {
        if (!active) return;
        if (error?.response?.status === 404) {
          applyConnection({ enabled: false, mode: null, connectionStatus: 'NOT_CONFIGURED' });
          setLoadError('A integração 99Food não está habilitada nesta loja.');
          return;
        }
        applyConnection(null);
        setLoadError(connectErrorMessage(error, 'Não foi possível carregar a integração 99Food.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const simulatorVisible = showFood99Simulator(connection) && canOpenStoreSimulator(getCurrentUser());
  const mockMode = connection?.mode === 'MOCK';
  const production = connection?.mode === 'PRODUCTION';
  const linked = Boolean(connection?.merchantId);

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
    await updateFood99Receiving(enabled);
    await reload();
    setFeedback({
      severity: 'success',
      text: enabled ? 'Recebimento ativado.' : 'Recebimento desativado.',
    });
  }, 'Não foi possível alterar o recebimento.');

  const changeOption = (option, value) => run(async () => {
    await updateFood99Options({ [option]: value });
    await reload();
    const texts = {
      autoConfirm: value ? 'Aceite automático ativado.' : 'Aceite automático desativado.',
      marketplacePrints: value
        ? 'Pronto: a Weper Desktop não imprime mais os pedidos da 99Food.'
        : 'Pronto: a Weper Desktop volta a imprimir os pedidos da 99Food nos setores marcados.',
    };
    setFeedback({ severity: 'success', text: texts[option] });
  }, 'Não foi possível alterar a opção.');

  const saveMerchant = () => run(async () => {
    await updateFood99Merchant({
      merchantId: merchantId.trim(),
      merchantName: merchantName.trim(),
      receivingEnabled: connection?.receivingEnabled === true,
    });
    await reload();
    setFeedback({ severity: 'success', text: 'Identificação fictícia salva.' });
  }, 'Não foi possível salvar a identificação.');

  // A janela abre no clique; abrir depois da resposta cairia no bloqueador de pop-up.
  const openAuthorization = () => run(async () => {
    const popup = window.open('', '_blank');
    try {
      const url = await getFood99AuthorizationUrl();
      if (popup) {
        popup.opener = null;
        popup.location.href = url;
      } else {
        window.location.assign(url);
      }
    } catch (error) {
      if (popup) popup.close();
      throw error;
    }
  }, 'Não foi possível abrir a autorização da 99Food.');

  const linkStore = () => run(async () => {
    await updateFood99Merchant({
      merchantId: (connection?.storeCodeEditable ? merchantId : connection?.storeCode || '').trim(),
      merchantName: '',
      receivingEnabled: connection?.receivingEnabled === true,
    });
    const data = await reload();
    setFeedback({
      severity: 'success',
      text: `Loja ${data?.merchantName || ''} vinculada. ${data?.receivingEnabled
        ? 'Os pedidos já chegam na Weper.'
        : 'Ligue "Receber pedidos" para começar.'}`,
    });
  }, 'A 99Food ainda não confirmou a autorização desta loja.');

  const testConnection = () => run(async () => {
    const result = await testFood99Connection();
    if (result?.ok === true) {
      setFeedback({ severity: 'success', text: result.message || 'A conexão de teste respondeu.' });
    } else {
      setFeedback({ severity: 'warning', text: result?.message || 'A conexão de teste não foi confirmada.' });
    }
    await reload();
  }, 'Não foi possível testar a conexão.');

  if (simulatorOpen && simulatorVisible) {
    return <IfoodSimulator variant="store" initialProvider="FOOD99" onBack={() => setSimulatorOpen(false)} />;
  }

  return (
    <Box className="settings-card" sx={{ p: { xs: 2, sm: 3 }, mt: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2, backgroundColor: 'var(--color-surface)' }}>
      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', mb: 2 }}>
        <Food99Mark />
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
            <Typography component="h2" sx={{ fontWeight: 700, fontSize: 20 }}>99Food</Typography>
            {mockMode ? <Chip size="small" variant="outlined" label="Ambiente simulado" /> : null}
          </Box>
          <Typography variant="body2" color="text.secondary">
            Os pedidos da 99Food chegam no painel, na cozinha e na impressão da Weper.
          </Typography>
        </Box>
      </Box>
      {production ? null : <Food99TestNotice />}
      {loading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress size={28} /></Box> : null}
      {loadError ? <Alert severity="warning" sx={{ mb: 2 }}>{loadError}</Alert> : null}
      {!loading && connection ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5, mb: 2 }}>
          <Info label="Status" value={food99StatusLabel(connection)} />
          <Info label="Ambiente" value={MODE_LABELS[connection.mode] || '—'} />
          <Info label="Código da loja" value={connection.merchantId || '—'} />
          <Info label="Loja na 99Food" value={connection.merchantName || '—'} />
          <Info label="Última sincronização" value={formatWhen(connection.lastSyncAt)} />
          <Info label="Pedidos recebidos" value={connection.ordersReceived ?? 0} />
          <Info label="Falhas" value={connection.failureCount ?? 0} />
          <Info label="Recebimento" value={connection.receivingEnabled ? 'Ativo' : 'Inativo'} />
        </Box>
      ) : null}
      {!loading && connection?.enabled === true ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {mockMode ? null : (
            <Box component="section" aria-label="Vínculo com a 99Food">
              <Typography component="h3" sx={{ fontWeight: 700, mb: 0.5 }}>
                {linked ? 'Loja vinculada' : 'Conectar a loja'}
              </Typography>
              {linked ? (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                  Refaça os passos só se a 99Food pedir uma nova autorização.
                </Typography>
              ) : null}
              <Typography variant="body2">
                1. Abra a página da 99Food e entre com a conta de dono da loja (administrador principal).
              </Typography>
              <Typography variant="body2">
                2. Escolha a loja e, no código da loja no sistema, informe <strong>{connection.storeCode}</strong>.
              </Typography>
              <Typography variant="body2">3. Volte aqui e confirme o vínculo.</Typography>
              {connection.storeCodeEditable ? (
                <TextField
                  sx={{ mt: 1.5 }}
                  size="small"
                  label="Código da loja na 99Food"
                  value={merchantId}
                  onChange={(event) => setMerchantId(event.target.value)}
                  helperText="Editável só no ambiente de teste."
                />
              ) : null}
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
                <Button
                  variant={linked ? 'outlined' : 'contained'}
                  onClick={openAuthorization}
                  disabled={busy}
                  sx={{ textTransform: 'none' }}
                >
                  Autorizar na 99Food
                </Button>
                <Button variant="outlined" onClick={linkStore} disabled={busy} sx={{ textTransform: 'none' }}>
                  {linked ? 'Confirmar vínculo de novo' : 'Já autorizei, confirmar vínculo'}
                </Button>
              </Box>
            </Box>
          )}
          <FormControlLabel
            control={(
              <Switch
                checked={connection.receivingEnabled === true}
                onChange={(event) => changeReceiving(event.target.checked)}
                disabled={busy || !linked}
              />
            )}
            label="Receber pedidos"
          />
          {connection.merchantId ? (
            <Box>
              <FormControlLabel
                control={(
                  <Switch
                    checked={connection.autoConfirm === true}
                    onChange={(event) => changeOption('autoConfirm', event.target.checked)}
                    disabled={busy || connection.receivingEnabled !== true}
                  />
                )}
                label="Aceitar pedidos automaticamente"
              />
              <Typography variant="body2" color="text.secondary">
                A 99Food cancela o pedido que não é aceito em 5 minutos. Com o aceite automático, a Weper confirma
                assim que o pedido chega e ele vai direto para a cozinha e para a impressão.
              </Typography>
              <FormControlLabel
                sx={{ mt: 1 }}
                control={(
                  <Switch
                    checked={connection.marketplacePrints === true}
                    onChange={(event) => changeOption('marketplacePrints', event.target.checked)}
                    disabled={busy}
                  />
                )}
                label="A 99Food já imprime meus pedidos"
              />
              <Typography variant="body2" color="text.secondary">
                Ligue se a impressão automática do aplicativo da 99Food está ativa. A Weper Desktop deixa de imprimir
                os pedidos da 99Food em todos os computadores da loja e continua avisando quando eles chegam.
              </Typography>
            </Box>
          ) : null}
          {mockMode ? (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
              <TextField
                label="Merchant ID fictício"
                value={merchantId}
                onChange={(event) => setMerchantId(event.target.value)}
                helperText="Identificação de teste. Vale só neste ambiente de desenvolvimento."
              />
              <TextField
                label="Nome fictício na 99Food"
                value={merchantName}
                onChange={(event) => setMerchantName(event.target.value)}
              />
            </Box>
          ) : null}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="outlined" onClick={testConnection} disabled={busy || !linked} sx={{ textTransform: 'none' }}>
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
