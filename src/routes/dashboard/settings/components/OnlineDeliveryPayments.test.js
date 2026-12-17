import { fireEvent, render, screen } from '@testing-library/react';
import { OnlineDeliveryPayments } from './OnlineDeliveryPayments';
import { CLEAR_STORED_SECRET, secretInputMask } from '../../../../services/paymentConfigService';
import { getCurrentUser } from '../../../../services/authService';

jest.mock('../../../../services/authService', () => ({ getCurrentUser: jest.fn() }));

function renderSection(settings = {}, onSettingChange = jest.fn(), onSave = jest.fn(), onToast = jest.fn()) {
  return render(
    <OnlineDeliveryPayments
      settings={settings}
      onSettingChange={onSettingChange}
      onSave={onSave}
      onToast={onToast}
      switchStyles={{}}
      saving={false}
    />,
  );
}

describe('OnlineDeliveryPayments', () => {
  beforeEach(() => {
    getCurrentUser.mockReturnValue({ role: 'STORE_ADMIN' });
  });

  it('mostra a InfiniteTag quando o provedor do delivery é InfinitePay', () => {
    renderSection({
      deliveryOnlineProvider: 'INFINITEPAY',
      infinitePayHandle: '$loja-teste',
      infinitePayIntegrationStatus: 'CONFIGURED',
    });
    expect(screen.getByLabelText(/InfiniteTag/)).toHaveValue('$loja-teste');
    expect(screen.getByText(/Conecte sua conta InfinitePay/)).toBeInTheDocument();
    expect(screen.getByText(/taxas de processamento são definidas pela InfinitePay/)).toBeInTheDocument();
    expect(screen.getByText(/Status da integração: Configurada/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Desativar integração' })).toBeInTheDocument();
  });

  it('loja não vê seletor de ambiente de teste', () => {
    renderSection({ deliveryOnlineProvider: 'ASAAS' });
    expect(screen.queryByLabelText('Ambiente')).not.toBeInTheDocument();
    expect(screen.getByText(/Asaas · produção · não configurado/i)).toBeInTheDocument();
  });

  it('master vê seletor de ambiente', () => {
    getCurrentUser.mockReturnValue({ role: 'MASTER' });
    renderSection({ deliveryOnlineProvider: 'ASAAS', asaasEnvironment: 'sandbox' });
    expect(screen.getByLabelText('Ambiente')).toBeInTheDocument();
  });

  it('mostra campos vazios e desliga Pix online sem credencial', () => {
    renderSection();
    expect(screen.getByText('Pagamentos do delivery')).toBeInTheDocument();
    expect(screen.getByLabelText('Access Token')).toHaveValue('');
    expect(screen.getByLabelText('Public Key')).toHaveValue('');
    expect(screen.getByLabelText('Webhook secret')).toHaveValue('');
    expect(screen.getByText(/não configurado/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Pix online')).toBeDisabled();
    expect(screen.getByLabelText('Cartão de crédito online')).toBeDisabled();
  });

  it('sem o aplicativo no servidor, não mostra o botão Conectar e mantém os campos manuais', () => {
    renderSection({ mercadoPagoOauthAvailable: false });
    expect(screen.queryByRole('button', { name: 'Conectar com Mercado Pago' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Access Token')).toBeInTheDocument();
  });

  it('com o aplicativo no servidor, mostra o botão Conectar e esconde as chaves até a loja pedir', () => {
    renderSection({ mercadoPagoOauthAvailable: true });
    expect(screen.getByRole('button', { name: 'Conectar com Mercado Pago' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Access Token')).not.toBeInTheDocument();
    expect(screen.getByText(/Clique em Conectar com Mercado Pago para ligar o Pix online/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Configuração manual (avançado)' }));
    expect(screen.getByLabelText('Access Token')).toBeInTheDocument();
    expect(screen.getByLabelText('Webhook secret')).toBeInTheDocument();
  });

  it('loja que já colou as chaves continua vendo os campos manuais ao lado do botão', () => {
    renderSection({
      mercadoPagoOauthAvailable: true,
      mercadoPagoConnectionType: 'MANUAL',
      mercadoPagoStoreAccessTokenConfigured: true,
      mercadoPagoAccessTokenLength: 32,
    });
    expect(screen.getByRole('button', { name: 'Conectar com Mercado Pago' })).toBeInTheDocument();
    expect(screen.getByLabelText('Access Token')).toHaveValue(secretInputMask(32));
    expect(screen.getByText(/Conectar pelo botão substitui essas chaves/)).toBeInTheDocument();
  });

  it('Mercado Pago desconectado com Pix e cartão ligados desliga os dois para a loja conseguir salvar', () => {
    const onSettingChange = jest.fn();
    renderSection({
      mercadoPagoOauthAvailable: true,
      deliveryOnlineProvider: 'MERCADOPAGO',
      onlinePixEnabled: true,
      onlineCardEnabled: true,
    }, onSettingChange);
    expect(onSettingChange).toHaveBeenCalledWith('onlinePixEnabled', null, false);
    expect(onSettingChange).toHaveBeenCalledWith('onlineCardEnabled', null, false);
  });

  it('Mercado Pago conectado mantém Pix e cartão ligados', () => {
    const onSettingChange = jest.fn();
    renderSection({
      mercadoPagoOauthAvailable: true,
      deliveryOnlineProvider: 'MERCADOPAGO',
      mercadoPagoConnectionType: 'OAUTH',
      mercadoPagoStoreAccessTokenConfigured: true,
      mercadoPagoPublicKeyConfigured: true,
      onlinePixEnabled: true,
      onlineCardEnabled: true,
    }, onSettingChange);
    expect(onSettingChange).not.toHaveBeenCalledWith('onlinePixEnabled', null, false);
    expect(onSettingChange).not.toHaveBeenCalledWith('onlineCardEnabled', null, false);
  });

  it('loja conectada vê a conta e o botão Desconectar, sem campos de chave', () => {
    renderSection({
      mercadoPagoOauthAvailable: true,
      mercadoPagoConnectionType: 'OAUTH',
      mercadoPagoAccountId: '241983636',
      mercadoPagoStoreAccessTokenConfigured: true,
      mercadoPagoPublicKeyConfigured: true,
    });
    expect(screen.getByText(/Mercado Pago conectado \(conta nº 241983636\)/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Desconectar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Conectar com Mercado Pago' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Access Token')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Pix online')).toBeEnabled();
    expect(screen.getByLabelText('Cartão de crédito online')).toBeEnabled();
  });

  it('mostra máscara com length exato quando já configurado e não coloca token da API', () => {
    renderSection({
      mercadoPagoConfigured: true,
      mercadoPagoAccessTokenConfigured: true,
      mercadoPagoPublicKeyConfigured: true,
      mercadoPagoWebhookSecretConfigured: true,
      mercadoPagoEnvironment: 'test',
      mercadoPagoAccessTokenLength: 32,
      mercadoPagoPublicKeyLength: 20,
      mercadoPagoWebhookSecretLength: 16,
      mercadoPagoAccessToken: '',
      mercadoPagoPublicKey: '',
      mercadoPagoWebhookSecret: '',
    });
    expect(screen.getByLabelText('Access Token')).toHaveValue(secretInputMask(32));
    expect(screen.getByLabelText('Public Key')).toHaveValue(secretInputMask(20));
    expect(screen.getByLabelText('Webhook secret')).toHaveValue(secretInputMask(16));
    expect(screen.getByLabelText('Access Token')).toHaveAttribute('placeholder', 'Configurado');
    expect(screen.getAllByText(/Já configurado\. Clique no campo para substituir\./).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByDisplayValue(/APP_USR|TEST-|access_token/i)).not.toBeInTheDocument();
  });

  it('length 0 ou ausente deixa o campo vazio mesmo com flag configurado', () => {
    renderSection({
      mercadoPagoConfigured: true,
      mercadoPagoAccessTokenConfigured: true,
      mercadoPagoPublicKeyConfigured: true,
      mercadoPagoWebhookSecretConfigured: true,
      mercadoPagoEnvironment: 'test',
      mercadoPagoAccessTokenLength: 0,
      mercadoPagoPublicKeyLength: undefined,
      mercadoPagoWebhookSecretLength: null,
    });
    expect(screen.getByLabelText('Access Token')).toHaveValue('');
    expect(screen.getByLabelText('Public Key')).toHaveValue('');
    expect(screen.getByLabelText('Webhook secret')).toHaveValue('');
    expect(screen.getAllByText(/Salvo no servidor\. O valor não volta para esta tela\./).length).toBe(3);
  });

  it('em Produção configurada mostra máscara do tamanho informado', () => {
    renderSection({
      mercadoPagoEnvironment: 'prod',
      mercadoPagoStoreAccessTokenConfigured: true,
      mercadoPagoPublicKeyConfigured: true,
      mercadoPagoWebhookSecretConfigured: true,
      mercadoPagoAccessTokenLength: 40,
      mercadoPagoPublicKeyLength: 24,
      mercadoPagoWebhookSecretLength: 10,
      mercadoPagoAccessToken: '',
      mercadoPagoPublicKey: '',
      mercadoPagoWebhookSecret: '',
    });
    expect(screen.getByText(/Mercado Pago · produção · configurado/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Access Token')).toHaveValue(secretInputMask(40));
    expect(screen.getByLabelText('Public Key')).toHaveValue(secretInputMask(24));
    expect(screen.getByLabelText('Webhook secret')).toHaveValue(secretInputMask(10));
  });

  it('campo não configurado fica vazio sem máscara', () => {
    renderSection({
      mercadoPagoEnvironment: 'prod',
      mercadoPagoStoreAccessTokenConfigured: false,
      mercadoPagoPublicKeyConfigured: false,
      mercadoPagoWebhookSecretConfigured: false,
      mercadoPagoAccessTokenLength: 0,
      mercadoPagoPublicKeyLength: 0,
      mercadoPagoWebhookSecretLength: 0,
    });
    expect(screen.getByLabelText('Access Token')).toHaveValue('');
    expect(screen.getByLabelText('Public Key')).toHaveValue('');
    expect(screen.getByLabelText('Webhook secret')).toHaveValue('');
  });

  it('ao focar limpa a máscara para digitar valor novo', () => {
    const onSettingChange = jest.fn();
    renderSection({
      mercadoPagoConfigured: true,
      mercadoPagoAccessTokenConfigured: true,
      mercadoPagoEnvironment: 'test',
      mercadoPagoAccessTokenLength: 32,
      mercadoPagoAccessToken: '',
    }, onSettingChange);
    fireEvent.focus(screen.getByLabelText('Access Token'));
    expect(onSettingChange).toHaveBeenCalledWith('mercadoPagoAccessToken', null, '');
    expect(screen.getByLabelText('Access Token')).toHaveValue('');
  });

  it('Limpar remove a máscara e marca o segredo para apagar', () => {
    const onSettingChange = jest.fn();
    renderSection({
      mercadoPagoConfigured: true,
      mercadoPagoWebhookSecretConfigured: true,
      mercadoPagoEnvironment: 'test',
      mercadoPagoWebhookSecretLength: 16,
      mercadoPagoWebhookSecret: '',
    }, onSettingChange);
    fireEvent.click(screen.getByRole('button', { name: 'Limpar Webhook secret' }));
    expect(onSettingChange).toHaveBeenCalledWith('mercadoPagoWebhookSecret', null, CLEAR_STORED_SECRET);
    expect(screen.getByLabelText('Webhook secret')).toHaveValue('');
    expect(screen.getByText(/Será removido ao salvar/)).toBeInTheDocument();
  });

  it('permite substituir a máscara digitando um valor novo', () => {
    const onSettingChange = jest.fn();
    renderSection({
      mercadoPagoConfigured: true,
      mercadoPagoAccessTokenConfigured: true,
      mercadoPagoEnvironment: 'test',
      mercadoPagoAccessTokenLength: 32,
      mercadoPagoAccessToken: '',
    }, onSettingChange);
    fireEvent.change(screen.getByLabelText('Access Token'), { target: { value: 'token-novo-digitado' } });
    expect(onSettingChange).toHaveBeenCalledWith('mercadoPagoAccessToken', null, 'token-novo-digitado');
  });

  it('permite ligar Pix online quando o servidor está configurado', () => {
    renderSection({ mercadoPagoConfigured: true, mercadoPagoEnvironment: 'test' });
    expect(screen.getByLabelText('Pix online')).not.toBeDisabled();
    expect(screen.getByText(/Mercado Pago · teste · configurado/i)).toBeInTheDocument();
  });

  it('permite ligar Pix online ao digitar Access Token novo', () => {
    const onSettingChange = jest.fn();
    renderSection({ mercadoPagoAccessToken: 'token-novo-digitado' }, onSettingChange);
    expect(screen.getByLabelText('Pix online')).not.toBeDisabled();
    fireEvent.click(screen.getByLabelText('Pix online'));
    expect(onSettingChange).toHaveBeenCalledWith('onlinePixEnabled', null, true);
  });

  it('mantém cartão desligado sem Public Key mesmo com Access Token', () => {
    renderSection({ mercadoPagoAccessToken: 'token-novo-digitado' });
    expect(screen.getByLabelText('Pix online')).not.toBeDisabled();
    expect(screen.getByLabelText('Cartão de crédito online')).toBeDisabled();
    expect(screen.getByText(/ligar o cartão online/i)).toBeInTheDocument();
  });

  it('permite ligar cartão com Access Token e Public Key digitados', () => {
    const onSettingChange = jest.fn();
    renderSection(
      { mercadoPagoAccessToken: 'token-novo', mercadoPagoPublicKey: 'pk-novo' },
      onSettingChange,
    );
    expect(screen.getByLabelText('Cartão de crédito online')).not.toBeDisabled();
    fireEvent.click(screen.getByLabelText('Cartão de crédito online'));
    expect(onSettingChange).toHaveBeenCalledWith('onlineCardEnabled', null, true);
  });

  it('permite ligar cartão quando o servidor já tem Public Key configurada', () => {
    renderSection({
      mercadoPagoEnvironment: 'prod',
      mercadoPagoConfigured: true,
      mercadoPagoStoreAccessTokenConfigured: true,
      mercadoPagoAccessTokenConfigured: true,
      mercadoPagoPublicKeyConfigured: true,
    });
    expect(screen.getByLabelText('Cartão de crédito online')).not.toBeDisabled();
  });

  it('ao selecionar Teste com credencial do servidor marca configurado sem preencher inputs', () => {
    getCurrentUser.mockReturnValue({ role: 'MASTER' });
    const onSettingChange = jest.fn();
    renderSection({
      mercadoPagoEnvironment: 'prod',
      mercadoPagoConfigured: false,
      mercadoPagoStoreAccessTokenConfigured: false,
      mercadoPagoServerTestCredentialsAvailable: true,
      mercadoPagoServerTestPublicKeyAvailable: true,
    }, onSettingChange);
    const native = screen.getByLabelText('Ambiente').parentElement.querySelector('input');
    fireEvent.change(native, { target: { value: 'test' } });
    expect(onSettingChange).toHaveBeenCalledWith('mercadoPagoEnvironment', null, 'test');
    expect(onSettingChange).toHaveBeenCalledWith('mercadoPagoConfigured', null, true);
    expect(onSettingChange).toHaveBeenCalledWith('mercadoPagoAccessTokenConfigured', null, true);
    expect(onSettingChange).toHaveBeenCalledWith('mercadoPagoPublicKeyConfigured', null, true);
    expect(screen.getByLabelText('Access Token')).toHaveValue('');
  });

  it('em Teste com flag do servidor habilita Pix e mostra máscara pelo length', () => {
    renderSection({
      mercadoPagoEnvironment: 'test',
      mercadoPagoServerTestCredentialsAvailable: true,
      mercadoPagoAccessTokenLength: 28,
    });
    expect(screen.getByText(/Mercado Pago · teste · configurado/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Pix online')).not.toBeDisabled();
    expect(screen.getByLabelText('Access Token')).toHaveValue(secretInputMask(28));
    expect(screen.getByLabelText('Access Token')).toHaveAttribute('placeholder', 'Configurado');
  });

  it('em Produção sem credencial da loja não usa fallback do servidor', () => {
    renderSection({
      mercadoPagoEnvironment: 'prod',
      mercadoPagoServerTestCredentialsAvailable: true,
      mercadoPagoServerTestPublicKeyAvailable: true,
      mercadoPagoStoreAccessTokenConfigured: false,
    });
    expect(screen.getByText(/Mercado Pago · produção · não configurado/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Pix online')).toBeDisabled();
  });

  it('depois de salvar restaura a máscara de configurado', () => {
    const props = {
      onSettingChange: jest.fn(),
      onSave: jest.fn(),
      switchStyles: {},
    };
    const { rerender } = render(
      <OnlineDeliveryPayments
        {...props}
        saving
        settings={{
          mercadoPagoEnvironment: 'test',
          mercadoPagoAccessToken: 'token-novo-digitado',
          mercadoPagoPublicKey: 'pk-nova',
          mercadoPagoWebhookSecret: 'whsec-novo',
        }}
      />,
    );
    fireEvent.focus(screen.getByLabelText('Access Token'));
    expect(screen.getByLabelText('Access Token')).toHaveValue('token-novo-digitado');

    rerender(
      <OnlineDeliveryPayments
        {...props}
        saving={false}
        settings={{
          mercadoPagoEnvironment: 'test',
          mercadoPagoConfigured: true,
          mercadoPagoAccessTokenConfigured: true,
          mercadoPagoStoreAccessTokenConfigured: true,
          mercadoPagoPublicKeyConfigured: true,
          mercadoPagoWebhookSecretConfigured: true,
          mercadoPagoAccessTokenLength: 19,
          mercadoPagoPublicKeyLength: 7,
          mercadoPagoWebhookSecretLength: 10,
          mercadoPagoAccessToken: '',
          mercadoPagoPublicKey: '',
          mercadoPagoWebhookSecret: '',
        }}
      />,
    );

    expect(screen.getByLabelText('Access Token')).toHaveValue(secretInputMask(19));
    expect(screen.getByLabelText('Public Key')).toHaveValue(secretInputMask(7));
    expect(screen.getByLabelText('Webhook secret')).toHaveValue(secretInputMask(10));
    expect(screen.getAllByText(/Já configurado\. Clique no campo para substituir\./).length).toBe(3);
    expect(screen.queryByDisplayValue('token-novo-digitado')).not.toBeInTheDocument();
  });

  it('salva como pagamentos online do delivery', () => {
    const onSave = jest.fn();
    renderSection({}, jest.fn(), onSave);
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSave).toHaveBeenCalledWith('onlinePayments');
  });

  it('PagBank com Pix herdado desliga o Pix e pede para salvar o token antes', () => {
    const onSettingChange = jest.fn();
    renderSection({
      deliveryOnlineProvider: 'PAGBANK',
      pagbankAccessTokenConfigured: false,
      pagbankCardPublicKeyConfigured: false,
      onlinePixEnabled: true,
      onlineCardEnabled: true,
    }, onSettingChange);
    expect(onSettingChange).toHaveBeenCalledWith('onlinePixEnabled', null, false);
    expect(onSettingChange).toHaveBeenCalledWith('onlineCardEnabled', null, false);
    expect(screen.getByText('Salve o token primeiro e só depois ligue o Pix.')).toBeInTheDocument();
  });

  it('ao selecionar PagBank sem token gravado desliga Pix e cartão herdados', () => {
    const onSettingChange = jest.fn();
    renderSection({
      deliveryOnlineProvider: 'MERCADOPAGO',
      mercadoPagoConfigured: true,
      pagbankAccessTokenConfigured: false,
      onlinePixEnabled: true,
      onlineCardEnabled: true,
    }, onSettingChange);
    const native = screen.getByLabelText('Provedor de pagamento do Delivery').parentElement.querySelector('input');
    fireEvent.change(native, { target: { value: 'PAGBANK' } });
    expect(onSettingChange).toHaveBeenCalledWith('deliveryOnlineProvider', null, 'PAGBANK');
    expect(onSettingChange).toHaveBeenCalledWith('pagbankEnvironment', null, 'prod');
    expect(onSettingChange).toHaveBeenCalledWith('onlinePixEnabled', null, false);
    expect(onSettingChange).toHaveBeenCalledWith('onlineCardEnabled', null, false);
  });

  it('Pix ligado sem credencial PagBank pode ser desligado', () => {
    const onSettingChange = jest.fn();
    renderSection({
      deliveryOnlineProvider: 'PAGBANK',
      pagbankAccessTokenConfigured: false,
      onlinePixEnabled: true,
    }, onSettingChange);
    const pix = screen.getByLabelText('Pix online');
    expect(pix).not.toBeDisabled();
    fireEvent.click(pix);
    expect(onSettingChange).toHaveBeenCalledWith('onlinePixEnabled', null, false);
  });

  it('salvar envia o token lido do input do PagBank', () => {
    const onSave = jest.fn();
    renderSection({
      deliveryOnlineProvider: 'PAGBANK',
      pagbankAccessTokenConfigured: false,
      onlinePixEnabled: false,
      pagbankAccessToken: '',
    }, jest.fn(), onSave);
    const input = screen.getByLabelText('Token da conta');
    const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    valueSetter.call(input, 'token-sandbox-loja-teste');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSave).toHaveBeenCalledWith('onlinePayments', {
      paymentOverrides: { pagbankAccessToken: 'token-sandbox-loja-teste' },
    });
  });

  it('mostra o token do PagBank sem o segredo de webhook do Mercado Pago', () => {
    renderSection({ deliveryOnlineProvider: 'PAGBANK' });
    expect(screen.getByLabelText('Token da conta')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Testar conexão' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Webhook secret')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Access Token')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Pix online')).toBeDisabled();
    expect(screen.getByLabelText('Cartão de crédito online')).toBeDisabled();
  });

  it('mostra campos Asaas da loja sem misturar Mercado Pago', () => {
    renderSection({ deliveryOnlineProvider: 'ASAAS' });
    expect(screen.getByLabelText('API key da loja')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Testar conexão' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Chave pública (cartão)')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Token do webhook de delivery')).toBeInTheDocument();
    expect(screen.queryByLabelText('Access Token')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Token da conta')).not.toBeInTheDocument();
    expect(screen.getByText(/nunca a chave da assinatura Weper/i)).toBeInTheDocument();
    expect(screen.getByText(/tokenização roda no servidor Weper/i)).toBeInTheDocument();
  });

  it('ao selecionar Asaas sem API key desliga Pix e cartão herdados', () => {
    const onSettingChange = jest.fn();
    renderSection({
      deliveryOnlineProvider: 'MERCADOPAGO',
      mercadoPagoConfigured: true,
      asaasApiKeyConfigured: false,
      onlinePixEnabled: true,
      onlineCardEnabled: true,
    }, onSettingChange);
    const native = screen.getByLabelText('Provedor de pagamento do Delivery').parentElement.querySelector('input');
    fireEvent.change(native, { target: { value: 'ASAAS' } });
    expect(onSettingChange).toHaveBeenCalledWith('deliveryOnlineProvider', null, 'ASAAS');
    expect(onSettingChange).toHaveBeenCalledWith('asaasEnvironment', null, 'prod');
    expect(onSettingChange).toHaveBeenCalledWith('onlinePixEnabled', null, false);
    expect(onSettingChange).toHaveBeenCalledWith('onlineCardEnabled', null, false);
  });

  it('salvar envia a API key Asaas lida do input', () => {
    const onSave = jest.fn();
    renderSection({
      deliveryOnlineProvider: 'ASAAS',
      asaasApiKeyConfigured: false,
      onlinePixEnabled: false,
      asaasApiKey: '',
    }, jest.fn(), onSave);
    const input = screen.getByLabelText('API key da loja');
    const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    valueSetter.call(input, 'aact_loja_sandbox');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSave).toHaveBeenCalledWith('onlinePayments', {
      paymentOverrides: { asaasApiKey: 'aact_loja_sandbox' },
    });
  });

  it('com API key Asaas configurada libera Pix online e mostra máscara', () => {
    renderSection({
      deliveryOnlineProvider: 'ASAAS',
      asaasApiKeyConfigured: true,
      asaasApiKeyLength: 18,
      asaasPublicKeyConfigured: true,
      asaasPublicKeyLength: 12,
      asaasApiKey: '',
      asaasPublicKey: '',
      onlinePixEnabled: false,
    });
    expect(screen.getByLabelText('API key da loja')).toHaveValue(secretInputMask(18));
    expect(screen.getByText(/Asaas · produção · configurado/)).toBeInTheDocument();
    expect(screen.getByLabelText('Pix online')).not.toBeDisabled();
  });

  it('avisa por que o Pix manual não foi salvo e não dispara o save', () => {
    const onSave = jest.fn();
    const onToast = jest.fn();
    renderSection({ deliveryCheckoutMode: 'MANUAL_PIX' }, jest.fn(), onSave, onToast);
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(onToast).toHaveBeenCalledWith('Informe a chave Pix.', 'error');
    expect(screen.getByText('Informe a chave Pix.')).toBeInTheDocument();
  });

  it('pede a caixa de confirmação antes de gravar o Pix manual', () => {
    const onSave = jest.fn();
    const onToast = jest.fn();
    const onSettingChange = jest.fn();
    renderSection({
      deliveryCheckoutMode: 'MANUAL_PIX',
      manualPixKeyType: 'EMAIL',
      manualPixKey: 'financeiro@loja.com.br',
      manualPixBeneficiaryName: 'Loja',
      manualPixTermsAccepted: false,
    }, onSettingChange, onSave, onToast);
    fireEvent.click(screen.getByRole('checkbox', { name: /Estou ciente/ }));
    expect(onSettingChange).toHaveBeenCalledWith('manualPixTermsAccepted', null, true);
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(onToast.mock.calls[0][0]).toMatch(/Estou ciente/);
  });

  it('salva o Pix manual quando a chave, o beneficiário e o aceite estão preenchidos', () => {
    const onSave = jest.fn();
    renderSection({
      deliveryCheckoutMode: 'MANUAL_PIX',
      manualPixKeyType: 'EMAIL',
      manualPixKey: 'financeiro@loja.com.br',
      manualPixBeneficiaryName: 'Loja',
      manualPixTermsAccepted: true,
    }, jest.fn(), onSave);
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSave).toHaveBeenCalledWith('onlinePayments');
  });
});
