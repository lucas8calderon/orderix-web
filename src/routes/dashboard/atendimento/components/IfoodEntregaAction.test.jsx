import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { IfoodEntregaAction } from './IfoodEntregaAction';
import { publishOrderUpdates } from '../../newOrderAlert/storeOrderSync';
import {
  answerShippingAddressChange,
  cancelOrderShipping,
  fetchOrderShipping,
  fetchShippingCancellationReasons,
  quoteOrderShipping,
  requestOrderShipping,
} from '../../../../services/ifoodEntrega';

jest.mock('../../../../services/ifoodEntrega', () => ({
  ...jest.requireActual('../../../../services/ifoodEntrega'),
  fetchOrderShipping: jest.fn(),
  quoteOrderShipping: jest.fn(),
  requestOrderShipping: jest.fn(),
  fetchShippingCancellationReasons: jest.fn(),
  cancelOrderShipping: jest.fn(),
  answerShippingAddressChange: jest.fn(),
}));

const order = { id: 41, status: 'ACTIVE', deliveryFulfillment: 'DELIVERY', onlinePayment: true };

describe('IfoodEntregaAction', () => {
  beforeEach(() => jest.clearAllMocks());

  test('consulta o preço e chama o entregador com a bandeira do cartão', async () => {
    fetchOrderShipping.mockResolvedValue(null);
    quoteOrderShipping.mockResolvedValue({
      quoteId: 'q-1', deliveryCost: 7.99, distanceMeters: 3000, minMinutes: 20, maxMinutes: 30,
      suggestedPreparationMinutes: 12, paymentMethod: 'CREDIT', needsCardBrand: true,
      paymentOptions: [{ id: 'p1', method: 'CREDIT', brand: 'Visa' }, { id: 'p2', method: 'CASH', brand: '' }],
    });
    requestOrderShipping.mockResolvedValue({ status: 'REQUESTED', statusLabel: 'Procurando entregador', simulated: true });

    render(<IfoodEntregaAction order={order} />);
    fireEvent.click(await screen.findByRole('button', { name: /Chamar entregador iFood para o pedido 41/ }));

    expect(await screen.findByText(/cobrado da loja pelo iFood/)).toBeInTheDocument();
    expect(screen.getByText(/3,0 km · entrega em 20 a 30 min/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Chamar entregador' }));

    await waitFor(() => expect(requestOrderShipping).toHaveBeenCalledWith(41,
      { quoteId: 'q-1', preparationMinutes: 12, cardBrand: 'Visa' }));
    expect(await screen.findByText('Procurando entregador')).toBeInTheDocument();
    expect(screen.getByText('Teste')).toBeInTheDocument();
  });

  test('pedido não pago não oferece o entregador; Pix confirmado pela loja oferece', async () => {
    fetchOrderShipping.mockResolvedValue(null);
    const cash = { ...order, onlinePayment: false, paymentMethod: 'CASH' };
    const { rerender } = render(<IfoodEntregaAction order={cash} />);
    expect(await screen.findByText(/só para pedido já pago/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Chamar entregador iFood/ })).not.toBeInTheDocument();
    rerender(<IfoodEntregaAction order={{ ...cash, paymentMethod: 'PIX', manualPixStatus: 'APPROVED' }} />);
    expect(screen.getByRole('button', { name: /Chamar entregador iFood/ })).toBeInTheDocument();
  });

  test('mostra o motivo quando o iFood recusa a cotação', async () => {
    fetchOrderShipping.mockResolvedValue(null);
    quoteOrderShipping.mockRejectedValue({ response: { data: { message: 'Endereço fora da área atendida pelo iFood Entrega.' } } });

    render(<IfoodEntregaAction order={order} />);
    fireEvent.click(await screen.findByRole('button', { name: /Chamar entregador iFood/ }));

    expect(await screen.findByText('Endereço fora da área atendida pelo iFood Entrega.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chamar entregador' })).toBeDisabled();
  });

  test('entrega em andamento: códigos, troca de endereço e cancelamento com motivo da API', async () => {
    fetchOrderShipping.mockResolvedValue({
      status: 'ASSIGNED', statusLabel: 'Entregador a caminho da loja', pickupCode: '1234', dropCode: '7777',
      trackingUrl: 'https://meupedido.ifood.com.br/x', addressChangePending: true,
      addressChangeDetails: '{"streetName":"Rua B","streetNumber":"20"}',
    });
    answerShippingAddressChange.mockResolvedValue({ status: 'ASSIGNED', statusLabel: 'Entregador a caminho da loja' });
    fetchShippingCancellationReasons.mockResolvedValue([{ code: '817', description: 'O cliente cancelou o pedido' }]);
    cancelOrderShipping.mockResolvedValue({ status: 'CANCELLATION_REQUESTED', statusLabel: 'Cancelamento solicitado' });

    render(<IfoodEntregaAction order={order} />);
    expect(await screen.findByText('1234')).toBeInTheDocument();
    expect(screen.getByText('7777')).toBeInTheDocument();
    expect(screen.getByText(/Rua B, 20/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Chamar entregador iFood/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Aceitar' }));
    await waitFor(() => expect(answerShippingAddressChange).toHaveBeenCalledWith(41, true));

    const cancel = screen.getByRole('button', { name: 'Cancelar entregador iFood' });
    await waitFor(() => expect(cancel).toBeEnabled());
    fireEvent.click(cancel);
    fireEvent.click(await screen.findByLabelText('O cliente cancelou o pedido'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar entrega' }));
    await waitFor(() => expect(cancelOrderShipping).toHaveBeenCalledWith(41, '817', 'O cliente cancelou o pedido'));
    expect(await screen.findByText('Cancelamento solicitado')).toBeInTheDocument();
  });

  test('pedido do iFood: não pede preparo nem motivo, e cancela só o entregador', async () => {
    fetchOrderShipping.mockResolvedValue(null);
    quoteOrderShipping.mockResolvedValue({
      quoteId: 'q-2', deliveryCost: 9.99, suggestedPreparationMinutes: 12, needsCardBrand: false, paymentOptions: [],
    });
    requestOrderShipping.mockResolvedValue({ status: 'REQUESTED', statusLabel: 'Procurando entregador' });
    cancelOrderShipping.mockResolvedValue({ status: 'CANCELLATION_REQUESTED', statusLabel: 'Cancelamento solicitado' });

    render(<IfoodEntregaAction order={order} fromIfood />);
    fireEvent.click(await screen.findByRole('button', { name: /Chamar entregador iFood para o pedido 41/ }));
    expect(await screen.findByText(/já tem o endereço e o pagamento/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Tempo até o pedido/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Chamar entregador' }));
    await waitFor(() => expect(requestOrderShipping).toHaveBeenCalledWith(41,
      { quoteId: 'q-2', preparationMinutes: null, cardBrand: null }));

    const cancel = await screen.findByRole('button', { name: 'Cancelar entregador iFood' });
    await waitFor(() => expect(cancel).toBeEnabled());
    fireEvent.click(cancel);
    expect(await screen.findByText(/O pedido continua com a sua loja/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar entregador' }));
    await waitFor(() => expect(cancelOrderShipping).toHaveBeenCalledWith(41, null, undefined));
    expect(fetchShippingCancellationReasons).not.toHaveBeenCalled();
    expect(await screen.findByText('Cancelamento solicitado')).toBeInTheDocument();
  });

  test('atualiza sozinho quando o iFood responde, sem consultar por outro pedido', async () => {
    fetchOrderShipping.mockResolvedValue({ status: 'REQUESTED', statusLabel: 'Procurando entregador' });
    render(<IfoodEntregaAction order={order} fromIfood />);
    expect(await screen.findByText('Procurando entregador')).toBeInTheDocument();

    fetchOrderShipping.mockResolvedValue({ status: 'ASSIGNED', statusLabel: 'Entregador a caminho da loja' });
    act(() => publishOrderUpdates([{ type: 'ORDER_UPDATED', entityId: 99 }]));
    expect(fetchOrderShipping).toHaveBeenCalledTimes(1);
    act(() => publishOrderUpdates([{ type: 'ORDER_UPDATED', entityId: 41 }]));
    expect(await screen.findByText('Entregador a caminho da loja')).toBeInTheDocument();
  });

  test('pedido do iFood com entregador cancelado não oferece chamar outro', async () => {
    fetchOrderShipping.mockResolvedValue({ status: 'CANCELLED', statusLabel: 'Entrega cancelada' });
    render(<IfoodEntregaAction order={order} fromIfood />);
    expect(await screen.findByText('Entrega cancelada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Chamar entregador iFood/ })).not.toBeInTheDocument();
  });
});
