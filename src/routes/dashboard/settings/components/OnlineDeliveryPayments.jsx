import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Typography,
  TextField,
  Switch,
  FormControlLabel,
  MenuItem,
  InputAdornment,
  Button,
  Radio,
  RadioGroup,
} from '@mui/material';
import { CreditCardOutlined as CreditCardIcon } from '@mui/icons-material';
import {
  CLEAR_STORED_SECRET,
  disconnectMercadoPagoOAuth,
  isClearStoredSecret,
  isSecretInputMask,
  secretInputMask,
  startMercadoPagoOAuth,
  testAsaasConnection,
  testPagBankConnection,
} from '../../../../services/paymentConfigService';
import {
  canChoosePaymentTestEnvironment,
  defaultAsaasEnvironment,
  defaultMercadoPagoEnvironment,
  defaultPagBankEnvironment,
} from '../../../../services/paymentTestEnvironment';
import { SettingsSectionCard } from './SettingsSectionCard';
import { ManualPixSettingsFields } from './ManualPixSettingsFields';
import { manualPixSaveError, resolveDeliveryCheckoutMode } from '../utils/manualPixKey';
import './deliveryCheckoutMode.css';

const DELIVERY_CHECKOUT_MODES = [
  {
    id: 'ONLINE',
    title: 'Pagamento online',
    description: 'Receba pagamentos por Pix e cartão de crédito com confirmação automática.',
  },
  {
    id: 'MANUAL_PIX',
    title: 'Pix manual',
    description: 'Receba pagamentos diretamente na sua conta bancária utilizando sua chave Pix.',
  },
  {
    id: 'DISABLED',
    title: 'Desativado',
    description: 'Não disponibilizar pagamentos online ou Pix manual no delivery.',
  },
];

function resolveProvider(value) {
  if (value === 'PAGBANK' || value === 'ASAAS' || value === 'INFINITEPAY') return value;
  return 'MERCADOPAGO';
}

const INFINITEPAY_STATUS_LABEL = {
  NOT_CONFIGURED: 'Não configurada',
  CONFIGURED: 'Configurada',
  VALIDATED: 'Validada',
  ERROR: 'Erro de configuração',
};

export function OnlineDeliveryPayments({
  settings,
  onSettingChange,
  onSave,
  onToast,
  switchStyles,
  saving,
}) {
  const provider = resolveProvider(settings.deliveryOnlineProvider);
  const pagbank = provider === 'PAGBANK';
  const asaas = provider === 'ASAAS';
  const infinitePay = provider === 'INFINITEPAY';
  const mercadoPago = provider === 'MERCADOPAGO';
  const infinitePayHandle = String(settings.infinitePayHandle || '').replace(/^\$+/, '').trim();
  const showTestEnvironment = canChoosePaymentTestEnvironment();
  const environment = settings.mercadoPagoEnvironment === 'test' ? 'test' : 'prod';
  const pagbankEnvironment = settings.pagbankEnvironment === 'sandbox' ? 'sandbox' : 'prod';
  const asaasEnvironment = settings.asaasEnvironment === 'sandbox' ? 'sandbox' : 'prod';
  const accessConfigured = infinitePay
    ? Boolean(infinitePayHandle)
    : pagbank
    ? hasTypedSecret(settings.pagbankAccessToken) || Boolean(settings.pagbankAccessTokenConfigured)
    : asaas
      ? hasTypedSecret(settings.asaasApiKey) || Boolean(settings.asaasApiKeyConfigured)
      : hasMercadoPagoAccessToken(settings, environment);
  const publicKeyConfigured = pagbank
    ? Boolean(settings.pagbankCardPublicKeyConfigured)
    : asaas
      ? accessConfigured
      : hasMercadoPagoPublicKey(settings, environment);
  const cardReady = infinitePay || asaas ? accessConfigured : (accessConfigured && publicKeyConfigured);
  const [testing, setTesting] = useState(false);
  const [testMessage, setTestMessage] = useState('');
  const [modeError, setModeError] = useState('');
  const modeErrorRef = useRef(null);
  const checkoutMode = resolveDeliveryCheckoutMode(settings.deliveryCheckoutMode);
  const [pixPausedForMissingToken, setPixPausedForMissingToken] = useState(false);
  const oauthAvailable = Boolean(settings.mercadoPagoOauthAvailable);
  const manualConnection = settings.mercadoPagoConnectionType === 'MANUAL';
  // Loja que já colou as chaves continua vendo os campos; as outras só abrem se pedirem.
  const [manualOpen, setManualOpen] = useState(manualConnection);
  useEffect(() => {
    if (manualConnection) setManualOpen(true);
  }, [manualConnection]);
  const pagbankTokenInputRef = useRef(null);
  const asaasKeyInputRef = useRef(null);
  const tokenStored = Boolean(settings.pagbankAccessTokenConfigured);
  const asaasKeyStored = Boolean(settings.asaasApiKeyConfigured);
  const publicKeyStored = Boolean(settings.pagbankCardPublicKeyConfigured);

  useEffect(() => {
    if (mercadoPago) {
      // Sem conta conectada (ex.: depois de desconectar), Pix e cartão online ligados impedem
      // qualquer salvamento desta tela: o servidor recusa ligar sem credencial.
      if (accessConfigured) {
        setPixPausedForMissingToken(false);
        return;
      }
      if (settings.onlinePixEnabled) {
        onSettingChange('onlinePixEnabled', null, false);
        setPixPausedForMissingToken(true);
      }
      if (settings.onlineCardEnabled) {
        onSettingChange('onlineCardEnabled', null, false);
      }
      return;
    }
    if (!pagbank && !asaas) {
      setPixPausedForMissingToken(false);
      return;
    }
    if (pagbank) {
      if (tokenStored) {
        setPixPausedForMissingToken(false);
      } else if (settings.onlinePixEnabled) {
        onSettingChange('onlinePixEnabled', null, false);
        setPixPausedForMissingToken(true);
      }
      if (!publicKeyStored && settings.onlineCardEnabled) {
        onSettingChange('onlineCardEnabled', null, false);
      }
      return;
    }
    if (asaasKeyStored) {
      setPixPausedForMissingToken(false);
    } else if (settings.onlinePixEnabled) {
      onSettingChange('onlinePixEnabled', null, false);
      setPixPausedForMissingToken(true);
    }
    if (!asaasKeyStored && settings.onlineCardEnabled) {
      onSettingChange('onlineCardEnabled', null, false);
    }
  }, [
    mercadoPago,
    accessConfigured,
    pagbank,
    asaas,
    tokenStored,
    asaasKeyStored,
    publicKeyStored,
    settings.onlinePixEnabled,
    settings.onlineCardEnabled,
    onSettingChange,
  ]);

  const selectProvider = (nextProvider) => {
    onSettingChange('deliveryOnlineProvider', null, nextProvider);
    if (!showTestEnvironment) {
      if (nextProvider === 'PAGBANK') {
        onSettingChange('pagbankEnvironment', null, defaultPagBankEnvironment());
      } else if (nextProvider === 'ASAAS') {
        onSettingChange('asaasEnvironment', null, defaultAsaasEnvironment());
      } else {
        onSettingChange('mercadoPagoEnvironment', null, defaultMercadoPagoEnvironment());
      }
    }
    if (nextProvider === 'PAGBANK' && !tokenStored) {
      if (settings.onlinePixEnabled) {
        onSettingChange('onlinePixEnabled', null, false);
        setPixPausedForMissingToken(true);
      }
      if (settings.onlineCardEnabled) {
        onSettingChange('onlineCardEnabled', null, false);
      }
    }
    if (nextProvider === 'INFINITEPAY' && !String(settings.infinitePayHandle || '').replace(/^\$+/, '').trim()) {
      if (settings.onlinePixEnabled) {
        onSettingChange('onlinePixEnabled', null, false);
        setPixPausedForMissingToken(true);
      }
      if (settings.onlineCardEnabled) {
        onSettingChange('onlineCardEnabled', null, false);
      }
    }
    if (nextProvider === 'ASAAS' && !asaasKeyStored) {
      if (settings.onlinePixEnabled) {
        onSettingChange('onlinePixEnabled', null, false);
        setPixPausedForMissingToken(true);
      }
      if (settings.onlineCardEnabled) {
        onSettingChange('onlineCardEnabled', null, false);
      }
    }
  };

  const selectCheckoutMode = (mode) => {
    setModeError('');
    onSettingChange('deliveryCheckoutMode', null, mode);
  };

  useEffect(() => {
    if (!modeError) return;
    modeErrorRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }, [modeError]);

  const saveOnlinePayments = () => {
    if (checkoutMode === 'MANUAL_PIX') {
      const problem = manualPixSaveError({ ...settings, deliveryCheckoutMode: 'MANUAL_PIX' });
      if (problem) {
        setModeError(problem);
        onToast?.(problem, 'error');
        return;
      }
    }
    setModeError('');
    if (checkoutMode !== 'ONLINE') {
      onSave('onlinePayments');
      return;
    }
    if (pagbank) {
      const typed = pagbankTokenInputRef.current?.value;
      if (hasTypedSecret(typed)) {
        onSave('onlinePayments', {
          paymentOverrides: { pagbankAccessToken: String(typed).trim() },
        });
        return;
      }
    }
    if (asaas) {
      const typed = asaasKeyInputRef.current?.value;
      if (hasTypedSecret(typed)) {
        onSave('onlinePayments', {
          paymentOverrides: { asaasApiKey: String(typed).trim() },
        });
        return;
      }
    }
    onSave('onlinePayments');
  };

  const testConnection = async () => {
    setTesting(true);
    setTestMessage('');
    try {
      const response = asaas ? await testAsaasConnection() : await testPagBankConnection();
      if (response?.data?.ok) {
        if (!asaas) {
          onSettingChange('pagbankCardPublicKeyConfigured', null, true);
        }
        setTestMessage(asaas
          ? 'Conexão ok. A API key da loja está válida para Pix e cartão.'
          : 'Conexão ok. A chave de cartão ficou guardada nesta loja.');
      } else {
        setTestMessage(asaas
          ? 'Não foi possível validar a API key salva.'
          : 'Não foi possível consultar a chave com o token salvo.');
      }
    } catch {
      setTestMessage(asaas
        ? 'Não foi possível validar a API key salva.'
        : 'Não foi possível consultar a chave com o token salvo.');
    } finally {
      setTesting(false);
    }
  };

  const providerLabel = infinitePay ? 'InfinitePay' : asaas ? 'Asaas' : pagbank ? 'PagBank' : 'Mercado Pago';
  const envLabel = infinitePay
    ? 'checkout da loja'
    : asaas
    ? (asaasEnvironment === 'prod' ? 'produção' : 'sandbox')
    : pagbank
      ? (pagbankEnvironment === 'prod' ? 'produção' : 'sandbox')
      : (environment === 'prod' ? 'produção' : 'teste');

  return (
    <SettingsSectionCard
      icon={CreditCardIcon}
      title="Pagamentos do delivery"
      description="Escolha uma modalidade. Dinheiro, cartão na entrega e as demais formas presenciais continuam disponíveis."
      actionLabel={saving ? 'Salvando...' : 'Salvar'}
      onAction={saveOnlinePayments}
      actionDisabled={saving}
    >
      <RadioGroup
        className="delivery-pay-modes"
        aria-label="Modalidade de pagamento do delivery"
        value={checkoutMode}
        onChange={(event) => selectCheckoutMode(event.target.value)}
      >
        {DELIVERY_CHECKOUT_MODES.map((mode) => (
          <FormControlLabel
            key={mode.id}
            className={`delivery-pay-mode${checkoutMode === mode.id ? ' is-selected' : ''}`}
            value={mode.id}
            control={<Radio />}
            label={(
              <span className="delivery-pay-mode-copy">
                <span className="delivery-pay-mode-title">{mode.title}</span>
                <span className="delivery-pay-mode-desc">{mode.description}</span>
              </span>
            )}
          />
        ))}
      </RadioGroup>
      {checkoutMode === 'MANUAL_PIX' ? (
        <ManualPixSettingsFields
          settings={settings}
          onSettingChange={onSettingChange}
          error={modeError}
          errorRef={modeErrorRef}
        />
      ) : null}
      {checkoutMode === 'DISABLED' ? (
        <Typography className="setting-hint" variant="body2">
          O checkout do delivery não oferece Pix nem cartão online. As formas presenciais permanecem como estão.
        </Typography>
      ) : null}
      {checkoutMode === 'ONLINE' ? (
      <>
      <TextField
        select
        label="Provedor de pagamento do Delivery"
        value={provider}
        onChange={(e) => selectProvider(e.target.value)}
        className="setting-input"
        fullWidth
      >
        <MenuItem value="MERCADOPAGO">Mercado Pago</MenuItem>
        <MenuItem value="INFINITEPAY">InfinitePay</MenuItem>
        <MenuItem value="PAGBANK">PagBank</MenuItem>
        <MenuItem value="ASAAS">Asaas</MenuItem>
      </TextField>
      {infinitePay ? (
        <Box
          className="payment-provider-fields"
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            borderLeft: '4px solid #2563EB',
            borderRadius: 2,
            p: 2,
            mt: 1.5,
            bgcolor: 'background.paper',
          }}
        >
          <Typography variant="subtitle1" sx={(theme) => ({ fontWeight: 700, color: theme.palette.mode === 'dark' ? '#60A5FA' : '#1D4ED8' })}>
            InfinitePay
          </Typography>
          <Typography className="setting-hint" variant="body2">
            Conecte sua conta InfinitePay e receba diretamente os pagamentos realizados pelos clientes do seu delivery.
          </Typography>
          <Typography className="setting-hint" variant="body2">
            A Weper não cobra comissão sobre suas vendas. Eventuais taxas de processamento são definidas pela InfinitePay.
          </Typography>
          <TextField
            label="InfiniteTag"
            value={settings.infinitePayHandle || ''}
            onChange={(e) => onSettingChange('infinitePayHandle', null, e.target.value)}
            className="setting-input"
            fullWidth
            required
            placeholder="$sua-loja"
            helperText="Nome de usuário no app InfinitePay. Pode digitar com ou sem $. No app, ative o Checkout Integrado em Vendas, Checkout e Configurações."
          />
          <Typography className="setting-hint" variant="body2">
            Status da integração: {INFINITEPAY_STATUS_LABEL[settings.infinitePayIntegrationStatus] || INFINITEPAY_STATUS_LABEL.NOT_CONFIGURED}.
            {' '}
            Validada só depois que a InfinitePay aceitar um link de checkout. Não há consulta de conta sem criar cobrança.
          </Typography>
          <Button
            type="button"
            variant="outlined"
            onClick={() => onSave('onlinePayments', {
              paymentOverrides: {
                infinitePayHandle: settings.infinitePayHandle || '',
                onlinePixEnabled: false,
                onlineCardEnabled: false,
              },
            })}
            disabled={saving}
          >
            Desativar integração
          </Button>
        </Box>
      ) : null}
      <Typography className="setting-hint" variant="body2">
        {providerLabel}
        {' · '}
        {envLabel}
        {' · '}
        {accessConfigured ? 'configurado' : 'não configurado'}.
      </Typography>
      {pagbank ? (
        <Box className="payment-provider-fields">
          {showTestEnvironment ? (
            <TextField
              select
              label="Ambiente"
              value={pagbankEnvironment}
              onChange={(e) => onSettingChange('pagbankEnvironment', null, e.target.value === 'prod' ? 'prod' : 'sandbox')}
              className="setting-input"
              fullWidth
            >
              <MenuItem value="sandbox">Sandbox</MenuItem>
              <MenuItem value="prod">Produção</MenuItem>
            </TextField>
          ) : null}
          <SecretField
            label="Token da conta"
            value={settings.pagbankAccessToken}
            configuredLength={settings.pagbankAccessTokenLength}
            configured={Boolean(settings.pagbankAccessTokenConfigured) && isUnsetSecret(settings.pagbankAccessToken)}
            saving={saving}
            inputRef={pagbankTokenInputRef}
            onChange={(value) => onSettingChange('pagbankAccessToken', null, value)}
          />
          <Button type="button" variant="outlined" onClick={testConnection} disabled={testing || saving}>
            {testing ? 'Testando...' : 'Testar conexão'}
          </Button>
          <Typography className="setting-hint" variant="body2">
            Salve o token antes de testar. O teste consulta a chave pública de cartão (e cria se ainda não existir) e não mostra o token.
          </Typography>
          {testMessage ? <Typography className="setting-hint" variant="body2">{testMessage}</Typography> : null}
        </Box>
      ) : null}
      {asaas ? (
        <Box className="payment-provider-fields">
          {showTestEnvironment ? (
            <TextField
              select
              label="Ambiente"
              value={asaasEnvironment}
              onChange={(e) => onSettingChange('asaasEnvironment', null, e.target.value === 'prod' ? 'prod' : 'sandbox')}
              className="setting-input"
              fullWidth
            >
              <MenuItem value="sandbox">Sandbox</MenuItem>
              <MenuItem value="prod">Produção</MenuItem>
            </TextField>
          ) : null}
          <SecretField
            label="API key da loja"
            value={settings.asaasApiKey}
            configuredLength={settings.asaasApiKeyLength}
            configured={Boolean(settings.asaasApiKeyConfigured) && isUnsetSecret(settings.asaasApiKey)}
            saving={saving}
            inputRef={asaasKeyInputRef}
            onChange={(value) => onSettingChange('asaasApiKey', null, value)}
          />
          <Button type="button" variant="outlined" onClick={testConnection} disabled={testing || saving}>
            {testing ? 'Testando...' : 'Testar conexão'}
          </Button>
          <Typography className="setting-hint" variant="body2">
            Salve a API key antes de testar. O Asaas não tem chave pública de cartão: a tokenização roda no servidor Weper com a API key da loja.
          </Typography>
          {testMessage ? <Typography className="setting-hint" variant="body2">{testMessage}</Typography> : null}
          <SecretField
            label="Token do webhook de delivery"
            value={settings.asaasWebhookToken}
            configuredLength={settings.asaasWebhookTokenLength}
            configured={Boolean(settings.asaasWebhookTokenConfigured) && isUnsetSecret(settings.asaasWebhookToken)}
            saving={saving}
            onChange={(value) => onSettingChange('asaasWebhookToken', null, value)}
          />
          <Typography className="setting-hint" variant="body2">
            Use a API key da conta Asaas desta loja — nunca a chave da assinatura Weper. No Asaas, aponte o webhook de
            cobrança para /api/webhooks/asaas/delivery com o token acima (header asaas-access-token).
          </Typography>
        </Box>
      ) : null}
      {mercadoPago ? (
        <Box className="payment-provider-fields">
          {showTestEnvironment ? (
            <TextField
              select
              label="Ambiente"
              value={environment}
              onChange={(e) => onEnvironmentChange(e.target.value, settings, onSettingChange)}
              className="setting-input"
              fullWidth
            >
              <MenuItem value="test">Teste</MenuItem>
              <MenuItem value="prod">Produção</MenuItem>
            </TextField>
          ) : null}
          {oauthAvailable ? (
            <MercadoPagoConnect
              settings={settings}
              onSettingChange={onSettingChange}
              saving={saving}
              manualOpen={manualOpen}
              onToggleManual={() => setManualOpen((prev) => !prev)}
            />
          ) : null}
          {!oauthAvailable || manualOpen ? (
            <>
              <SecretField
                label="Access Token"
                value={settings.mercadoPagoAccessToken}
                configuredLength={settings.mercadoPagoAccessTokenLength}
                configured={accessConfigured && isUnsetSecret(settings.mercadoPagoAccessToken)}
                saving={saving}
                onChange={(value) => onSettingChange('mercadoPagoAccessToken', null, value)}
              />
              <SecretField
                label="Public Key"
                value={settings.mercadoPagoPublicKey}
                configuredLength={settings.mercadoPagoPublicKeyLength}
                configured={publicKeyConfigured && isUnsetSecret(settings.mercadoPagoPublicKey)}
                saving={saving}
                onChange={(value) => onSettingChange('mercadoPagoPublicKey', null, value)}
              />
              <SecretField
                label="Webhook secret"
                value={settings.mercadoPagoWebhookSecret}
                configuredLength={settings.mercadoPagoWebhookSecretLength}
                configured={hasMercadoPagoWebhookSecret(settings, environment)
                  && isUnsetSecret(settings.mercadoPagoWebhookSecret)}
                saving={saving}
                onChange={(value) => onSettingChange('mercadoPagoWebhookSecret', null, value)}
              />
            </>
          ) : null}
        </Box>
      ) : null}
      <FormControlLabel
        control={(
          <Switch
            checked={Boolean(settings.onlinePixEnabled)}
            disabled={!accessConfigured && !settings.onlinePixEnabled}
            onChange={(e) => onSettingChange('onlinePixEnabled', null, e.target.checked)}
            sx={switchStyles}
          />
        )}
        label="Pix online"
      />
          {(pagbank || asaas || infinitePay) && pixPausedForMissingToken ? (
        <Typography className="setting-hint" variant="body2">
          {infinitePay
            ? 'Informe a InfiniteTag e salve antes de ligar o Pix.'
            : asaas
            ? 'Salve a API key da loja primeiro e só depois ligue o Pix.'
            : 'Salve o token primeiro e só depois ligue o Pix.'}
        </Typography>
      ) : !accessConfigured ? (
        <Typography className="setting-hint" variant="body2">
          {infinitePay
            ? 'Informe a InfiniteTag e clique em Salvar para ligar o Pix online.'
            : asaas
            ? 'Digite a API key Asaas da loja e clique em Salvar para ligar o Pix online.'
            : pagbank
              ? 'Digite o token da conta PagBank e clique em Salvar para ligar o Pix online.'
              : oauthAvailable
                ? 'Clique em Conectar com Mercado Pago para ligar o Pix online.'
              : environment === 'prod'
                ? 'Digite o Access Token da loja e clique em Salvar para ligar o Pix online.'
                : 'Selecione Teste (com MERCADO_PAGO_ACCESS_TOKEN no servidor) ou digite o Access Token e clique em Salvar.'}
        </Typography>
      ) : null}
      <FormControlLabel
        control={(
          <Switch
            checked={Boolean(settings.onlineCardEnabled)}
            disabled={!cardReady}
            onChange={(e) => onSettingChange('onlineCardEnabled', null, e.target.checked)}
            sx={switchStyles}
          />
        )}
        label="Cartão de crédito online"
      />
      {!cardReady ? (
        <Typography className="setting-hint" variant="body2">
          {infinitePay
            ? 'Informe a InfiniteTag antes de ligar o cartão. O cliente paga na página da InfinitePay, sem digitar o cartão aqui.'
            : asaas
            ? 'Salve a API key Asaas da loja antes de ligar o cartão online.'
            : pagbank
              ? 'Salve o token e teste a conexão para guardar a chave pública antes de ligar o cartão.'
              : !accessConfigured && oauthAvailable
                ? 'Clique em Conectar com Mercado Pago para ligar o cartão online.'
              : !accessConfigured
                ? 'Access Token e Public Key são necessários para ligar o cartão online.'
                : environment === 'prod'
                  ? 'Digite a Public Key da loja para ligar o cartão online.'
                  : 'Configure MERCADO_PAGO_PUBLIC_KEY no servidor ou digite a Public Key para ligar o cartão online.'}
        </Typography>
      ) : null}
      </>
      ) : null}
    </SettingsSectionCard>
  );
}

const MERCADO_PAGO_DISCONNECTED = {
  mercadoPagoConnectionType: '',
  mercadoPagoAccountId: '',
  mercadoPagoConfigured: false,
  mercadoPagoAccessTokenConfigured: false,
  mercadoPagoStoreAccessTokenConfigured: false,
  mercadoPagoPublicKeyConfigured: false,
  mercadoPagoWebhookSecretConfigured: false,
  mercadoPagoAccessTokenLength: 0,
  mercadoPagoPublicKeyLength: 0,
  mercadoPagoWebhookSecretLength: 0,
  onlinePixEnabled: false,
  onlineCardEnabled: false,
};

/**
 * "Conectar com Mercado Pago": a loja autoriza a Weper na página do próprio Mercado Pago
 * e não precisa copiar Access Token, Public Key nem cadastrar webhook.
 */
function MercadoPagoConnect({ settings, onSettingChange, saving, manualOpen, onToggleManual }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const connected = settings.mercadoPagoConnectionType === 'OAUTH';
  const manual = settings.mercadoPagoConnectionType === 'MANUAL';

  const connect = async () => {
    setBusy(true);
    setError('');
    try {
      const response = await startMercadoPagoOAuth();
      const url = response?.data?.url;
      if (!url) throw new Error('missing url');
      window.location.assign(url);
    } catch (failure) {
      setError(failure?.response?.data?.message || 'Não foi possível abrir o Mercado Pago. Tente de novo.');
      setBusy(false);
    }
  };

  const disconnect = async () => {
    if (!window.confirm('Desconectar o Mercado Pago? O Pix e o cartão online do Delivery param de funcionar até você conectar de novo.')) {
      return;
    }
    setBusy(true);
    setError('');
    try {
      await disconnectMercadoPagoOAuth();
      Object.entries(MERCADO_PAGO_DISCONNECTED).forEach(([key, value]) => onSettingChange(key, null, value));
    } catch (failure) {
      setError(failure?.response?.data?.message || 'Não foi possível desconectar. Tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, alignItems: 'flex-start' }}>
      {connected ? (
        <>
          <Alert severity="success" sx={{ width: '100%' }}>
            Mercado Pago conectado
            {settings.mercadoPagoAccountId ? ` (conta nº ${settings.mercadoPagoAccountId})` : ''}
            . O dinheiro das vendas cai direto nessa conta.
          </Alert>
          <Button type="button" variant="outlined" color="error" onClick={disconnect} disabled={busy || saving}>
            {busy ? 'Desconectando...' : 'Desconectar'}
          </Button>
        </>
      ) : (
        <>
          <Typography className="setting-hint" variant="body2">
            Clique no botão, entre na conta Mercado Pago da loja e autorize. Não precisa copiar chave nem cadastrar webhook.
          </Typography>
          <Button
            type="button"
            variant="contained"
            onClick={connect}
            disabled={busy || saving}
            sx={{ bgcolor: '#009EE3', '&:hover': { bgcolor: '#0087C2' } }}
          >
            {busy ? 'Abrindo o Mercado Pago...' : 'Conectar com Mercado Pago'}
          </Button>
          {manual ? (
            <Typography className="setting-hint" variant="body2">
              Esta loja já funciona com as chaves abaixo. Conectar pelo botão substitui essas chaves.
            </Typography>
          ) : null}
        </>
      )}
      {error ? <Alert severity="error" sx={{ width: '100%' }}>{error}</Alert> : null}
      <Button type="button" size="small" onClick={onToggleManual} aria-expanded={manualOpen}>
        {manualOpen ? 'Ocultar configuração manual' : 'Configuração manual (avançado)'}
      </Button>
    </Box>
  );
}

/** Ao escolher Teste, a UI passa a usar as credenciais do servidor (sem colar segredo nos inputs). */
function onEnvironmentChange(nextEnvironment, settings, onSettingChange) {
  const env = nextEnvironment === 'prod' ? 'prod' : 'test';
  onSettingChange('mercadoPagoEnvironment', null, env);
  if (env === 'test' && settings.mercadoPagoServerTestCredentialsAvailable) {
    onSettingChange('mercadoPagoConfigured', null, true);
    onSettingChange('mercadoPagoAccessTokenConfigured', null, true);
    if (settings.mercadoPagoServerTestPublicKeyAvailable) {
      onSettingChange('mercadoPagoPublicKeyConfigured', null, true);
    }
  }
  if (env === 'prod' && !settings.mercadoPagoStoreAccessTokenConfigured) {
    onSettingChange('mercadoPagoConfigured', null, false);
    onSettingChange('mercadoPagoAccessTokenConfigured', null, false);
    onSettingChange('onlinePixEnabled', null, false);
    onSettingChange('onlineCardEnabled', null, false);
  }
}

function isUnsetSecret(value) {
  if (isClearStoredSecret(value)) return true;
  const trimmed = String(value || '').trim();
  return !trimmed || isSecretInputMask(trimmed);
}

function hasTypedSecret(value) {
  if (isClearStoredSecret(value)) return false;
  const trimmed = String(value || '').trim();
  return Boolean(trimmed) && !isSecretInputMask(trimmed);
}

function hasMercadoPagoAccessToken(settings, environment = settings.mercadoPagoEnvironment) {
  if (hasTypedSecret(settings.mercadoPagoAccessToken)) return true;
  if (environment === 'prod') {
    return Boolean(settings.mercadoPagoStoreAccessTokenConfigured);
  }
  return Boolean(
    settings.mercadoPagoConfigured
    || settings.mercadoPagoAccessTokenConfigured
    || settings.mercadoPagoServerTestCredentialsAvailable
  );
}

function hasMercadoPagoPublicKey(settings, environment = settings.mercadoPagoEnvironment) {
  if (hasTypedSecret(settings.mercadoPagoPublicKey)) return true;
  if (environment === 'prod') {
    return Boolean(settings.mercadoPagoPublicKeyConfigured);
  }
  return Boolean(
    settings.mercadoPagoPublicKeyConfigured
    || settings.mercadoPagoServerTestPublicKeyAvailable
  );
}

function hasMercadoPagoWebhookSecret(settings, environment = settings.mercadoPagoEnvironment) {
  if (hasTypedSecret(settings.mercadoPagoWebhookSecret)) return true;
  if (environment === 'prod') {
    return Boolean(settings.mercadoPagoWebhookSecretConfigured);
  }
  return Boolean(settings.mercadoPagoWebhookSecretConfigured);
}

/**
 * A máscara é só visual. O valor controlado fica vazio enquanto ela aparece,
 * então backspace não a remove. Ao focar, o campo abre vazio para digitar outro segredo.
 * Limpar marca a remoção do valor gravado.
 */
function SecretField({ label, value, configured, configuredLength, saving, onChange, inputRef }) {
  const [editing, setEditing] = useState(false);
  const [markedClear, setMarkedClear] = useState(false);
  const wasSaving = useRef(false);
  const length = Number(configuredLength) || 0;
  const mask = secretInputMask(length);
  const cleared = markedClear || isClearStoredSecret(value);
  const savedWithoutLength = !editing && !cleared && Boolean(configured) && length <= 0 && isUnsetSecret(value);
  const showingMask = !editing && !cleared && Boolean(configured) && length > 0 && isUnsetSecret(value);
  const displayValue = showingMask ? mask : (cleared ? '' : (value || ''));
  const showHelper = showingMask || savedWithoutLength;

  useEffect(() => {
    if (wasSaving.current && !saving) {
      setEditing(false);
      setMarkedClear(false);
    }
    wasSaving.current = Boolean(saving);
  }, [saving]);

  const openForEdit = () => {
    setEditing(true);
    if (showingMask) {
      onChange('');
    }
  };

  const handleChange = (event) => {
    setEditing(true);
    setMarkedClear(false);
    const next = event.target.value;
    if (isSecretInputMask(next) || isClearStoredSecret(next)) {
      onChange('');
      return;
    }
    onChange(next);
  };

  const handleClear = () => {
    setEditing(true);
    setMarkedClear(true);
    onChange(CLEAR_STORED_SECRET);
  };

  return (
    <TextField
      label={label}
      type="text"
      value={displayValue}
      inputRef={inputRef}
      onFocus={openForEdit}
      onChange={handleChange}
      className="setting-input"
      fullWidth
      autoComplete="new-password"
      placeholder={showingMask || savedWithoutLength ? 'Configurado' : undefined}
      helperText={
        cleared
          ? 'Será removido ao salvar. Digite outro valor para substituir.'
          : savedWithoutLength
            ? 'Salvo no servidor. O valor não volta para esta tela.'
            : showHelper
              ? 'Já configurado. Clique no campo para substituir.'
              : undefined
      }
      inputProps={{ 'aria-label': label, spellCheck: false }}
      InputProps={showingMask || cleared ? {
        endAdornment: (
          <InputAdornment position="end">
            <Button
              type="button"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={handleClear}
              aria-label={`Limpar ${label}`}
            >
              Limpar
            </Button>
          </InputAdornment>
        ),
      } : undefined}
    />
  );
}
