import { fireEvent, render, screen } from '@testing-library/react';
import { IfoodIntegrationPanel } from './IfoodIntegrationPanel';
import { getIfoodConnection } from '../../../services/ifoodConnect';

jest.mock('../../../services/session', () => ({
  getCurrentUser: () => ({ role: 'STORE_ADMIN', storeId: 3 }),
}));

jest.mock('../../../services/ifoodConnect', () => {
  const actual = jest.requireActual('../../../services/ifoodConnect');
  return {
    ...actual,
    getIfoodConnection: jest.fn(),
    updateIfoodReceiving: jest.fn(),
    updateIfoodMerchant: jest.fn(),
    testIfoodConnection: jest.fn(),
  };
});

function connection(overrides) {
  return {
    enabled: true,
    mode: 'MOCK',
    provider: 'IFOOD',
    merchantId: 'fake-1',
    merchantName: 'Loja teste',
    connectionStatus: 'SIMULATED',
    receivingEnabled: true,
    lastSyncAt: null,
    ordersReceived: 2,
    failureCount: 0,
    simulatedEnvironment: true,
    ...overrides,
  };
}

describe('IfoodIntegrationPanel', () => {
  beforeEach(() => {
    getIfoodConnection.mockReset();
  });

  async function open(data) {
    getIfoodConnection.mockResolvedValue(data);
    const view = render(<IfoodIntegrationPanel />);
    await screen.findByText(/^(Ambiente simulado|Conectado ao sandbox|Conectado ao iFood|Falha de conexão)$/);
    return view;
  }

  it('mostra o simulador só com a integração habilitada em MOCK', async () => {
    const mockView = await open(connection());
    expect(screen.getByRole('button', { name: 'Abrir simulador de testes' })).toBeInTheDocument();
    expect(screen.getByText('Homologação')).toBeInTheDocument();
    expect(screen.getByText(/Ambiente de testes/)).toBeInTheDocument();
    expect(screen.queryByText(/homologado/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/comercialmente/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/99Food|Keeta|Rappi/)).not.toBeInTheDocument();
    mockView.unmount();

    const production = await open(connection({
      mode: 'PRODUCTION', environment: 'PRODUCTION', connectionStatus: 'PRODUCTION_CONNECTED',
    }));
    expect(screen.getByText('iFood (pedidos reais)')).toBeInTheDocument();
    expect(screen.queryByText(/Ambiente de testes/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Salvar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir simulador de testes' })).not.toBeInTheDocument();
    production.unmount();

    await open(connection({ enabled: false, mode: 'MOCK' }));
    expect(screen.queryByRole('button', { name: 'Abrir simulador de testes' })).not.toBeInTheDocument();
  });

  it('loja ligada ao sandbox do iFood não mostra simulador e pede o merchant da loja de teste', async () => {
    await open(connection({
      mode: 'SANDBOX',
      environment: 'SANDBOX',
      sandboxAvailable: true,
      connectionStatus: 'SANDBOX_CONNECTED',
    }));
    expect(screen.getByText('Conectado ao sandbox')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir simulador de testes' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Merchant ID da loja de teste')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salvar loja de teste' })).toBeInTheDocument();
  });

  it('mostra o último erro de conexão', async () => {
    await open(connection({
      mode: 'SANDBOX',
      environment: 'SANDBOX',
      sandboxAvailable: true,
      connectionStatus: 'CONNECTION_FAILED',
      lastError: 'Credenciais do iFood recusadas.',
    }));
    expect(screen.getByText('Falha de conexão')).toBeInTheDocument();
    expect(screen.getByText(/Credenciais do iFood recusadas/)).toBeInTheDocument();
  });

  it('abre o simulador com texto de pedido fictício', async () => {
    getIfoodConnection.mockResolvedValue(connection());
    render(<IfoodIntegrationPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir simulador de testes' }));
    expect(await screen.findByText(/Tudo o que sair daqui é fictício/)).toBeInTheDocument();
    expect(screen.getByLabelText('Usar dados fictícios do servidor')).toBeChecked();
    expect(screen.getByRole('button', { name: 'Gerar pedido fictício' })).toBeInTheDocument();
  });
});
