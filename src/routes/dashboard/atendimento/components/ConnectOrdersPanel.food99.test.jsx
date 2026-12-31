import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConnectOrdersPanel } from './ConnectOrdersPanel';
import { getIfoodConnection, listConnectOrders } from '../../../../services/ifoodConnect';
import { getFood99CancellationReasons, postFood99OrderAction } from '../../../../services/food99Connect';

jest.mock('../../../../services/ifoodConnect', () => ({
  ...jest.requireActual('../../../../services/ifoodConnect'),
  getIfoodConnection: jest.fn(),
  listConnectOrders: jest.fn(),
}));

jest.mock('../../../../services/food99Connect', () => ({
  ...jest.requireActual('../../../../services/food99Connect'),
  getFood99CancellationReasons: jest.fn(),
  postFood99OrderAction: jest.fn(),
}));

jest.mock('../../../../printing/ThermalPrintPanel', () => ({ ThermalPrintPanel: () => null }));

const order = {
  id: 16,
  origin: 'FOOD99',
  externalDisplayCode: '12',
  items: [{ name: 'X-Burger', quantity: 1, totalPrice: 20 }],
  total: 20,
  paymentLabel: 'Dinheiro · cobrar na entrega',
  deliveryMode: 'MERCHANT',
  status: 'DISPATCHED',
  availableActions: ['conclude', 'cancel'],
};

describe('ConnectOrdersPanel na 99Food', () => {
  beforeEach(() => {
    getIfoodConnection.mockResolvedValue({ enabled: true, mode: 'PRODUCTION' });
    listConnectOrders.mockResolvedValue([order]);
    postFood99OrderAction.mockResolvedValue({ externalSyncStatus: 'SYNCED' });
    getFood99CancellationReasons.mockResolvedValue([
      { code: '1010', description: 'Item esgotado' },
      { code: '1080', description: 'Outro motivo' },
    ]);
  });

  it('avisa a entrega feita pela loja', async () => {
    render(<ConnectOrdersPanel />);
    expect(await screen.findByText('Dinheiro · cobrar na entrega')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pedido entregue' }));
    await waitFor(() => expect(postFood99OrderAction).toHaveBeenCalledWith(16, 'conclude', undefined));
  });

  it('cancela com motivo oficial e exige o detalhe em "Outro motivo"', async () => {
    render(<ConnectOrdersPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar pedido' }));
    fireEvent.mouseDown(await screen.findByLabelText('Motivo'));
    fireEvent.click(await screen.findByRole('option', { name: 'Outro motivo' }));
    const confirm = screen.getByRole('button', { name: 'Confirmar cancelamento' });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Detalhe (obrigatório)'), { target: { value: 'Forno quebrou' } });
    fireEvent.click(confirm);
    await waitFor(() => expect(postFood99OrderAction).toHaveBeenCalledWith(
      16, 'cancel', { reason: '1080', reasonText: 'Forno quebrou' },
    ));
  });
});
