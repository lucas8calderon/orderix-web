import { render, screen } from '@testing-library/react';
import { KeetaIntegrationPanel } from './KeetaIntegrationPanel';
import { KEETA_TEST_NOTICE, getKeetaConnection, listKeetaEvents } from '../../../services/keetaConnect';

jest.mock('../../../services/keetaConnect', () => {
  const actual = jest.requireActual('../../../services/keetaConnect');
  return {
    ...actual,
    getKeetaConnection: jest.fn(),
    listKeetaEvents: jest.fn(),
    testKeetaConnection: jest.fn(),
    updateKeetaMerchant: jest.fn(),
    updateKeetaReceiving: jest.fn(),
  };
});

jest.mock('../../../services/session', () => ({
  getCurrentUser: () => ({ role: 'STORE_ADMIN' }),
}));

const connection = {
  enabled: true,
  mode: 'MOCK',
  provider: 'KEETA',
  merchantId: 'merchant-ficticio-keeta',
  merchantName: 'Loja fictícia',
  connectionStatus: 'CONNECTED',
  receivingEnabled: true,
  ordersReceived: 2,
  failureCount: 0,
  simulatedEnvironment: true,
};

describe('KeetaIntegrationPanel', () => {
  beforeEach(() => {
    getKeetaConnection.mockResolvedValue(connection);
    listKeetaEvents.mockResolvedValue([
      { id: 1, eventType: 'CREATED', status: 'PROCESSED', createdAt: '2026-11-26T12:00:00' },
    ]);
  });

  it('mostra ambiente simulado, o aviso de teste e o evento da API', async () => {
    render(<KeetaIntegrationPanel />);
    expect(await screen.findByText(KEETA_TEST_NOTICE)).toBeInTheDocument();
    expect((await screen.findAllByText('Ambiente simulado')).length).toBeGreaterThan(0);
    expect(await screen.findByText(/CREATED/)).toBeInTheDocument();
    expect(screen.queryByText(/conectado oficialmente/i)).not.toBeInTheDocument();
  });
});
