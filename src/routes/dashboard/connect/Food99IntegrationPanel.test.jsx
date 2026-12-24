import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Food99IntegrationPanel } from './Food99IntegrationPanel';
import { FOOD99_TEST_NOTICE, getFood99Connection, updateFood99Merchant, updateFood99Options } from '../../../services/food99Connect';

jest.mock('../../../services/session', () => ({
  getCurrentUser: () => ({ role: 'STORE_ADMIN', storeId: 3 }),
}));

jest.mock('../../../services/food99Connect', () => {
  const actual = jest.requireActual('../../../services/food99Connect');
  return {
    ...actual,
    getFood99Connection: jest.fn(),
    updateFood99Receiving: jest.fn(),
    updateFood99Options: jest.fn(),
    updateFood99Merchant: jest.fn(),
    testFood99Connection: jest.fn(),
  };
});

function connection(overrides) {
  return {
    enabled: true,
    mode: 'MOCK',
    provider: 'FOOD99',
    merchantId: 'fake-99',
    merchantName: 'Loja fictícia',
    connectionStatus: 'CONNECTED',
    receivingEnabled: false,
    lastSyncAt: null,
    ordersReceived: 0,
    failureCount: 0,
    simulatedEnvironment: true,
    ...overrides,
  };
}

describe('Food99IntegrationPanel', () => {
  beforeEach(() => {
    getFood99Connection.mockReset();
  });

  it('mostra o aviso de testes e o ambiente simulado no MOCK', async () => {
    getFood99Connection.mockResolvedValue(connection());
    render(<Food99IntegrationPanel />);
    expect(await screen.findByRole('button', { name: 'Abrir simulador de testes' })).toBeInTheDocument();
    expect(screen.getByText(FOOD99_TEST_NOTICE)).toBeInTheDocument();
    expect(screen.getAllByText('Ambiente simulado').length).toBeGreaterThan(0);
    expect(screen.queryByText('Conectado')).not.toBeInTheDocument();
    expect(screen.queryByText(/conectado oficialmente/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Keeta/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir simulador de testes' })).toBeInTheDocument();
  });

  it('vincula a loja em produção com o código próprio, sem aviso de teste', async () => {
    getFood99Connection.mockResolvedValue(connection({
      mode: 'PRODUCTION',
      merchantId: null,
      merchantName: null,
      connectionStatus: 'NOT_CONFIGURED',
      simulatedEnvironment: false,
      storeCode: 'weper-3',
      storeCodeEditable: false,
    }));
    updateFood99Merchant.mockResolvedValue({});
    render(<Food99IntegrationPanel />);
    expect(await screen.findByText('weper-3')).toBeInTheDocument();
    expect(screen.queryByText(FOOD99_TEST_NOTICE)).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Código da loja na 99Food')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Receber pedidos' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Já autorizei, confirmar vínculo' }));
    await waitFor(() => expect(updateFood99Merchant).toHaveBeenCalledWith({
      merchantId: 'weper-3', merchantName: '', receivingEnabled: false,
    }));
  });

  it('abre o simulador existente com o seletor na 99Food', async () => {
    getFood99Connection.mockResolvedValue(connection());
    render(<Food99IntegrationPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir simulador de testes' }));
    expect(await screen.findByLabelText('Integração')).toBeInTheDocument();
    expect(screen.getByLabelText('Integração')).toHaveTextContent('99Food');
    expect(screen.getByText(FOOD99_TEST_NOTICE)).toBeInTheDocument();
    expect(screen.queryByText(/Keeta/i)).not.toBeInTheDocument();
  });

  it('liga o aceite automático e a chave de impressão da 99Food', async () => {
    getFood99Connection.mockResolvedValue(connection({ receivingEnabled: true }));
    updateFood99Options.mockResolvedValue({});
    render(<Food99IntegrationPanel />);
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Aceitar pedidos automaticamente' }));
    await waitFor(() => expect(updateFood99Options).toHaveBeenCalledWith({ autoConfirm: true }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'A 99Food já imprime meus pedidos' }));
    await waitFor(() => expect(updateFood99Options).toHaveBeenCalledWith({ marketplacePrints: true }));
  });
});
