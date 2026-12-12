import { act, fireEvent, render, screen } from '@testing-library/react';
import { ConnectOrdersPanel } from './ConnectOrdersPanel';
import {
  getIfoodCancellationReasons,
  getIfoodConnection,
  listConnectOrders,
  postIfoodOrderAction,
} from '../../../../services/ifoodConnect';

jest.mock('../../../../services/ifoodConnect', () => {
  const actual = jest.requireActual('../../../../services/ifoodConnect');
  return {
    ...actual,
    getIfoodCancellationReasons: jest.fn(),
    getIfoodConnection: jest.fn(),
    listConnectOrders: jest.fn(),
    postIfoodOrderAction: jest.fn(),
  };
});

jest.mock('../../../../printing/ThermalPrintPanel', () => ({
  ThermalPrintPanel: () => null,
}));

const ifoodOrder = {
  id: '10',
  origin: 'IFOOD',
  externalDisplayCode: '4821',
  simulated: true,
  customerName: 'Ana',
  items: [{ name: 'Smash Burger', quantity: 2, optionsText: 'Adicional de bacon', observation: 'Sem cebola', totalPrice: 59.8 }],
  total: 74.8,
  paymentSituation: 'PAID_ONLINE',
  paymentLabel: 'Pago online',
  deliveryMode: 'PLATFORM',
  deliveryLabel: 'Entrega pela plataforma',
  status: 'PLACED',
  externalSyncStatus: null,
  availableActions: ['confirm'],
  receivedAt: '2026-11-26T12:00:00',
};

const weperOrder = {
  id: '11',
  origin: 'WEPER',
  externalOrderId: null,
  externalDisplayCode: null,
  simulated: false,
  customerName: 'Bruno',
  items: [{ name: 'Combo Burger', quantity: 1, totalPrice: 42.9 }],
  total: 42.9,
  paymentLabel: 'Pago via PIX',
  status: 'PREPARING',
  availableActions: [],
};

describe('ConnectOrdersPanel', () => {
  beforeEach(() => {
    getIfoodConnection.mockResolvedValue({ enabled: true, mode: 'MOCK', connectionStatus: 'CONNECTED' });
    listConnectOrders.mockImplementation(async (origin) => {
      if (origin === 'WEPER') return [];
      if (origin === 'IFOOD') return [ifoodOrder];
      return [ifoodOrder, weperOrder];
    });
    postIfoodOrderAction.mockReset();
  });

  it('cancelamento iFood usa os motivos da API e mostra bandeira e código de coleta', async () => {
    const order = {
      ...ifoodOrder,
      availableActions: ['confirm', 'cancel'],
      cardBrand: 'VISA',
      pickupCode: '1234',
    };
    listConnectOrders.mockResolvedValue([order]);
    getIfoodCancellationReasons.mockResolvedValue([{ code: '503', description: 'ITEM INDISPONÍVEL' }]);
    postIfoodOrderAction.mockResolvedValue({ externalSyncStatus: 'PENDING', message: 'Cancelamento solicitado ao iFood.' });

    render(<ConnectOrdersPanel />);
    expect(await screen.findByText('Bandeira: Visa')).toBeInTheDocument();
    expect(screen.getByText('Código de coleta: 1234')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Cancelar/ }));
    expect(getIfoodCancellationReasons).toHaveBeenCalledWith('10');
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Motivo' }));
    fireEvent.click(await screen.findByRole('option', { name: '503 · ITEM INDISPONÍVEL' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Confirmar cancelamento' }));
    });
    expect(postIfoodOrderAction).toHaveBeenCalledWith('10', 'cancel', { reason: '503', reasonText: '' });
  });

  it('mostra o pedido concluído em português, na Weper e no iFood', async () => {
    listConnectOrders.mockResolvedValue([
      { ...ifoodOrder, status: 'CLOSED', externalStatus: 'CONCLUDED', availableActions: [] },
    ]);
    render(<ConnectOrdersPanel />);
    expect(await screen.findByText('Concluído')).toBeInTheDocument();
    expect(screen.getByText('Status externo: Concluído')).toBeInTheDocument();
    expect(screen.queryByText(/CLOSED|CONCLUDED/)).not.toBeInTheDocument();
  });

  it('sem motivo na API o cancelamento fica bloqueado', async () => {
    listConnectOrders.mockResolvedValue([{ ...ifoodOrder, availableActions: ['cancel'] }]);
    getIfoodCancellationReasons.mockResolvedValue([]);

    render(<ConnectOrdersPanel />);
    fireEvent.click(await screen.findByRole('button', { name: /Cancelar/ }));
    expect(await screen.findByText(/não permite cancelar este pedido agora/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmar cancelamento' })).toBeDisabled();
  });

  it('filtra pela origem, mostra o selo simulado e o confirmar só no pedido que permite', async () => {
    render(<ConnectOrdersPanel />);
    expect(await screen.findByText(/Ana/)).toBeInTheDocument();
    expect(listConnectOrders).toHaveBeenCalledWith('ALL');
    expect(screen.getByText('Simulado')).toBeInTheDocument();
    expect(screen.getAllByText('Simulado')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Confirmar pedido' })).toBeInTheDocument();
    expect(screen.getByText('Homologação')).toBeInTheDocument();
    expect(screen.getByText(/Ambiente de testes/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Weper' }));
    expect(await screen.findByText('Nenhum pedido neste filtro')).toBeInTheDocument();
    expect(listConnectOrders).toHaveBeenCalledWith('WEPER');
    expect(screen.queryByRole('button', { name: 'Confirmar pedido' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'iFood' }));
    expect(await screen.findByText(/Ana/)).toBeInTheDocument();
    expect(listConnectOrders).toHaveBeenCalledWith('IFOOD');
    expect(screen.queryByText(/Bruno/)).not.toBeInTheDocument();
  });

  it('não marca o confirmar como sincronizado antes da resposta SYNCED', async () => {
    listConnectOrders.mockResolvedValue([ifoodOrder]);
    let resolveAction;
    postIfoodOrderAction.mockImplementation(() => new Promise((resolve) => {
      resolveAction = resolve;
    }));
    render(<ConnectOrdersPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar pedido' }));
    expect((await screen.findAllByText('Enviando...')).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Sincronizado/)).not.toBeInTheDocument();

    await act(async () => {
      resolveAction({ orderId: '10', externalSyncStatus: 'PENDING', message: '' });
    });
    expect(await screen.findByText('Pendente de sincronização')).toBeInTheDocument();
    expect(screen.queryByText(/Sincronizado/)).not.toBeInTheDocument();

    let resolveSynced;
    postIfoodOrderAction.mockImplementation(() => new Promise((resolve) => {
      resolveSynced = resolve;
    }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }));
    expect(screen.queryByText(/Sincronizado/)).not.toBeInTheDocument();
    await act(async () => {
      resolveSynced({ orderId: '10', externalSyncStatus: 'SYNCED', message: '' });
    });
    expect(await screen.findByText('Sincronizado')).toBeInTheDocument();
  });
});
