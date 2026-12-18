import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DeliveryOrders } from './DeliveryOrders';
import { fetchIfoodEntregaAvailability } from '../../../../services/ifoodEntrega';
import { confirmManualPix, discardUnpaidOrder, finishDeliveryOrder, listDeliveryOrders } from '../service/deliveryOrderService';
import {
  canDiscardUnpaidOnlineOrder,
  deliveryOrderTotal,
  deliveryPaymentLabel,
  isDeliveryRouteEligible,
  isOpenDeliveryOrder,
  isPendingStoreCharge,
  needsDeliveryRouteAddress,
} from '../utils/deliveryOrderView';

jest.mock('../service/deliveryOrderService', () => ({
  listDeliveryOrders: jest.fn(),
  confirmManualPix: jest.fn(),
  discardUnpaidOrder: jest.fn(),
  finishDeliveryOrder: jest.fn(),
}));

jest.mock('../../../../services/ifoodEntrega', () => ({
  ...jest.requireActual('../../../../services/ifoodEntrega'),
  fetchIfoodEntregaAvailability: jest.fn(() => Promise.resolve(false)),
}));

jest.mock('react-beautiful-dnd', () => ({
  DragDropContext: ({ children }) => children,
  Droppable: ({ children }) => children({ innerRef: jest.fn(), droppableProps: {}, placeholder: null }, {}),
  Draggable: ({ children }) => children({ innerRef: jest.fn(), draggableProps: {}, dragHandleProps: {} }, { isDragging: false }),
}));

const pickup = {
  id: 33,
  status: 'ACTIVE',
  customerName: 'Lucas Calderon',
  displayCode: '0033',
  orderSource: 'PICKUP',
  deliveryFulfillment: 'PICKUP',
  kitchenStatus: 'NEW',
  onlinePayment: false,
  customerPhone: '11999998888',
  products: [{ id: 1, name: 'Cerveja Heineken', quantity: 1, value: 12 }],
};

const entrega = {
  id: 40,
  status: 'ACTIVE',
  customerName: 'Ana Souza',
  displayCode: '0040',
  orderSource: 'DELIVERY',
  deliveryFulfillment: 'DELIVERY',
  kitchenStatus: 'IN_PREPARATION',
  onlinePayment: false,
  deliveryFee: 5,
  products: [
    { id: 2, name: 'Batata', quantity: 2, value: 8 },
    { id: 3, name: 'Refrigerante', quantity: 1, value: 6 },
  ],
};

const paidOnline = {
  id: 44,
  status: 'ACTIVE',
  customerName: 'Pedro Pago',
  displayCode: '0044',
  orderSource: 'PICKUP',
  deliveryFulfillment: 'PICKUP',
  kitchenStatus: 'READY',
  onlinePayment: true,
  products: [{ id: 4, name: 'Água', quantity: 1, value: 4 }],
};

const closed = {
  id: 50,
  status: 'CLOSED',
  customerName: 'Já Fechado',
  displayCode: '0050',
  orderSource: 'PICKUP',
  deliveryFulfillment: 'PICKUP',
  products: [{ id: 5, name: 'Suco', quantity: 1, value: 7 }],
};

const cancelled = {
  id: 51,
  status: 'CANCELLED',
  customerName: 'Cancelado',
  displayCode: '0051',
  orderSource: 'DELIVERY',
  deliveryFulfillment: 'DELIVERY',
  products: [{ id: 6, name: 'Pizza', quantity: 1, value: 30 }],
};

function renderList(props = {}) {
  listDeliveryOrders.mockResolvedValue({
    data: [pickup, entrega, paidOnline, closed, cancelled],
  });
  return render(<DeliveryOrders onOpenAccount={jest.fn()} floorVersion={0} {...props} />);
}

describe('delivery no atendimento', () => {
  beforeEach(() => {
    fetchIfoodEntregaAvailability.mockResolvedValue(false);
    jest.clearAllMocks();
  });

  it('desconto de primeira compra sai dos produtos e não da taxa de entrega', () => {
    const order = {
      id: 10,
      status: 'ACTIVE',
      customerName: 'Jeniffer',
      promoLabel: 'Primeira compra',
      promoDiscountAmount: 4.8,
      deliveryFee: 3,
      totalAmount: 46.17,
      products: [
        { id: 1, name: 'DOG 02 QUEIJO', quantity: 2, value: 15.99 },
        { id: 2, name: 'DOG 02 QUEIJO', quantity: 1, value: 15.99 },
      ],
    };
    expect(deliveryOrderTotal(order)).toBeCloseTo(46.17, 2);
    expect(deliveryOrderTotal({ ...order, promoDiscountAmount: 0 })).toBeCloseTo(50.97, 2);

    const freeDelivery = {
      products: [{ id: 1, name: 'Dog', quantity: 1, value: 20 }],
      deliveryFee: 0,
      promoDeliveryDiscount: 5,
      totalAmount: 20,
    };
    expect(deliveryOrderTotal(freeDelivery)).toBe(20);

    const storedOnly = { totalAmount: 46.17, deliveryFee: 3, promoDiscountAmount: 4.8 };
    expect(deliveryOrderTotal(storedOnly)).toBeCloseTo(46.17, 2);
  });

  it('lista o valor a receber já com o desconto de primeira compra', async () => {
    listDeliveryOrders.mockResolvedValue({
      data: [{
        id: 10,
        status: 'ACTIVE',
        customerName: 'Jeniffer',
        displayCode: '10',
        orderSource: 'DELIVERY',
        deliveryFulfillment: 'DELIVERY',
        kitchenStatus: 'NEW',
        onlinePayment: false,
        promoLabel: 'Primeira compra',
        promoDiscountAmount: 4.8,
        deliveryFee: 3,
        totalAmount: 46.17,
        products: [
          { id: 1, name: 'DOG 02 QUEIJO', quantity: 2, value: 15.99 },
          { id: 2, name: 'DOG 02 QUEIJO', quantity: 1, value: 15.99 },
        ],
      }],
    });
    render(<DeliveryOrders onOpenAccount={jest.fn()} />);
    const card = await screen.findByRole('button', { name: /Receber pagamento do pedido 10/ });
    expect(card).toHaveTextContent('R$ 46,17');
    expect(card).toHaveTextContent('Desconto primeira compra − R$ 4,80');
    expect(card).not.toHaveTextContent('R$ 50,97');
  });

  it('não trata pago, fechado ou cancelado como cobrança pendente', () => {
    expect(isOpenDeliveryOrder(closed)).toBe(false);
    expect(isOpenDeliveryOrder(cancelled)).toBe(false);
    expect(isPendingStoreCharge(paidOnline)).toBe(false);
    expect(isPendingStoreCharge(pickup)).toBe(true);
    expect(deliveryPaymentLabel(paidOnline)).toBe('Pago online');
    expect(deliveryPaymentLabel(cancelled)).toBe('Cancelado');
    expect(deliveryPaymentLabel(closed)).toBe('Pago');
    expect(deliveryPaymentLabel(pickup)).toBe('A receber na retirada');
    expect(deliveryPaymentLabel(entrega)).toBe('A receber na entrega');
  });

  it('lista retirada e entrega em aberto com número, cliente, itens e status', async () => {
    renderList();

    const pickupCard = await screen.findByRole('button', { name: /Receber pagamento do pedido 0033/ });
    expect(pickupCard).toHaveTextContent('#0033');
    expect(pickupCard).toHaveTextContent('Lucas Calderon');
    expect(pickupCard).toHaveTextContent('1x Cerveja Heineken');
    expect(pickupCard).toHaveTextContent('Retirada');
    expect(pickupCard).toHaveTextContent('Novo');
    expect(pickupCard).toHaveTextContent('A receber na retirada');

    const deliveryCard = screen.getByRole('button', { name: /Receber pagamento do pedido 0040/ });
    expect(deliveryCard).toHaveTextContent('#0040');
    expect(deliveryCard).toHaveTextContent('Ana Souza');
    expect(deliveryCard).toHaveTextContent('2x Batata');
    expect(deliveryCard).toHaveTextContent('Entrega');
    expect(deliveryCard).toHaveTextContent('Em produção');
    expect(deliveryCard).toHaveTextContent('A receber na entrega');

    expect(screen.getByText('Pedro Pago')).toBeInTheDocument();
    expect(screen.getByText(/Feito/)).toBeInTheDocument();
    expect(screen.getByText(/Pago online/)).toBeInTheDocument();
    expect(screen.queryByText('Já Fechado')).not.toBeInTheDocument();
    expect(screen.queryByText('Cancelado')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pedro Pago/ })).not.toBeInTheDocument();
  });

  it('abre a cobrança só no pedido pendente e recarrega com floorVersion', async () => {
    const onOpenAccount = jest.fn();
    const view = renderList({ onOpenAccount });

    fireEvent.click(await screen.findByRole('button', { name: /Receber pagamento do pedido 0033/ }));
    expect(onOpenAccount).toHaveBeenCalledWith({
      kind: 'delivery',
      id: 33,
      number: '0033',
      customerName: 'Lucas Calderon',
      fulfillment: 'PICKUP',
    });

    fireEvent.click(screen.getByRole('button', { name: /Receber pagamento do pedido 0040/ }));
    expect(onOpenAccount).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'delivery',
      id: 40,
      fulfillment: 'DELIVERY',
    }));

    view.rerender(<DeliveryOrders onOpenAccount={onOpenAccount} floorVersion={1} />);
    await waitFor(() => {
      expect(listDeliveryOrders).toHaveBeenCalledTimes(2);
    });
  });

  it('lista retirada HELD sem pagamento para o caixa receber e fechar', async () => {
    const heldPickup = {
      id: 77,
      status: 'HELD',
      customerName: 'Cliente Retirada',
      displayCode: '0077',
      orderSource: 'PICKUP',
      deliveryFulfillment: 'PICKUP',
      kitchenStatus: 'NEW',
      onlinePayment: false,
      products: [{ id: 7, name: 'X-Burger', quantity: 1, value: 25 }],
    };
    const heldOnline = {
      id: 32,
      status: 'HELD',
      customerName: 'Pix Pendente',
      displayCode: '0032',
      orderSource: 'PICKUP',
      deliveryFulfillment: 'PICKUP',
      kitchenStatus: 'NEW',
      onlinePayment: true,
      products: [{ id: 8, name: 'Suco', quantity: 1, value: 9 }],
    };
    listDeliveryOrders.mockResolvedValue({ data: [heldPickup, heldOnline, closed] });
    const onOpenAccount = jest.fn();
    render(<DeliveryOrders onOpenAccount={onOpenAccount} floorVersion={0} />);

    expect(isOpenDeliveryOrder(heldPickup)).toBe(true);
    expect(isOpenDeliveryOrder(heldOnline)).toBe(true);
    expect(isPendingStoreCharge(heldPickup)).toBe(true);
    expect(isPendingStoreCharge(heldOnline)).toBe(false);
    expect(deliveryPaymentLabel(heldPickup)).toBe('Aguardando pagamento');
    expect(deliveryPaymentLabel(heldOnline)).toBe('Aguardando pagamento online');

    const pickupCard = await screen.findByRole('button', { name: /Receber pagamento do pedido 0077/ });
    expect(pickupCard).toHaveTextContent('#0077');
    expect(pickupCard).toHaveTextContent('Retirada');
    expect(pickupCard).toHaveTextContent('Aguardando pagamento');
    fireEvent.click(pickupCard);
    expect(onOpenAccount).toHaveBeenCalledWith({
      kind: 'delivery',
      id: 77,
      number: '0077',
      customerName: 'Cliente Retirada',
      fulfillment: 'PICKUP',
    });

    expect(screen.queryByRole('button', { name: /Receber pagamento do pedido 0032/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Já Fechado')).not.toBeInTheDocument();
  });

  it('não oferece seleção de rota nem rotas recentes', async () => {
    const pronto = {
      id: 70,
      status: 'ACTIVE',
      customerName: 'Rota Pronta',
      displayCode: '0070',
      orderSource: 'DELIVERY',
      deliveryFulfillment: 'DELIVERY',
      kitchenStatus: 'READY',
      deliveryStreet: 'Rua das Flores',
      deliveryNumber: '100',
      deliveryNeighborhood: 'Centro',
      onlinePayment: false,
      products: [{ id: 9, name: 'Pizza', quantity: 1, value: 30 }],
    };
    listDeliveryOrders.mockResolvedValue({ data: [pronto, entrega, pickup] });
    render(<DeliveryOrders onOpenAccount={jest.fn()} floorVersion={0} active />);

    expect(await screen.findByText('#0070')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gerar rota de entrega' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rotas recentes' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Pedidos selecionados para a rota' })).not.toBeInTheDocument();
    expect(screen.queryByText(/pedido selecionado/i)).not.toBeInTheDocument();
  });

  it('lista entregas sem checkbox, inclusive sem rua', async () => {
    const novo = {
      id: 1,
      status: 'ACTIVE',
      customerName: 'Duds',
      displayCode: '1',
      orderSource: 'DELIVERY',
      deliveryFulfillment: 'DELIVERY',
      kitchenStatus: 'NEW',
      deliveryStreet: 'Rua das Flores',
      deliveryNumber: '100',
      onlinePayment: false,
      products: [{ id: 1, name: 'teste', quantity: 1, value: 2 }],
    };
    const saiu = {
      id: 2,
      status: 'ACTIVE',
      customerName: 'Ana',
      displayCode: '0001',
      orderSource: 'DELIVERY',
      deliveryFulfillment: 'DELIVERY',
      kitchenStatus: 'DELIVERED',
      deliveryStreet: 'Rua A',
      deliveryNumber: '10',
      onlinePayment: false,
      products: [{ id: 2, name: 'X-Burger', quantity: 1, value: 42 }],
    };
    const semRua = {
      id: 3,
      status: 'ACTIVE',
      customerName: 'Sem Endereço',
      displayCode: '3',
      orderSource: 'DELIVERY',
      deliveryFulfillment: 'DELIVERY',
      kitchenStatus: 'NEW',
      deliveryStreet: ' ',
      deliveryNumber: '',
      onlinePayment: false,
      products: [{ id: 3, name: 'teste', quantity: 1, value: 2 }],
    };

    expect(isDeliveryRouteEligible(novo)).toBe(true);
    expect(isDeliveryRouteEligible({ ...novo, kitchenStatus: 'IN_PREPARATION', deliveryFulfillment: null })).toBe(true);
    expect(isDeliveryRouteEligible(saiu)).toBe(false);
    expect(isDeliveryRouteEligible(semRua)).toBe(false);
    expect(needsDeliveryRouteAddress(semRua)).toBe(true);
    expect(needsDeliveryRouteAddress(saiu)).toBe(false);
    expect(needsDeliveryRouteAddress(novo)).toBe(false);

    listDeliveryOrders.mockResolvedValue({ data: [novo, saiu, semRua] });
    render(<DeliveryOrders onOpenAccount={jest.fn()} floorVersion={0} active />);

    expect(await screen.findByText('#1')).toBeInTheDocument();
    expect(screen.getByText('#0001')).toBeInTheDocument();
    expect(screen.getByText('#3')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByText('Informe o endereço para incluir na rota')).not.toBeInTheDocument();
  });

  it('confirma o Pix manual sem abrir a cobrança da entrega', async () => {
    confirmManualPix.mockResolvedValue({
      data: {
        id: 70,
        status: 'ACTIVE',
        manualPix: true,
        manualPixStatus: 'APPROVED',
        onlinePayment: false,
      },
    });
    listDeliveryOrders.mockResolvedValue({
      data: [{
        id: 70,
        status: 'HELD',
        customerName: 'Cliente Pix',
        displayCode: '0070',
        orderSource: 'DELIVERY',
        deliveryFulfillment: 'DELIVERY',
        kitchenStatus: 'NEW',
        onlinePayment: false,
        manualPix: true,
        manualPixStatus: 'PENDING_CONFIRMATION',
        manualPixReportedAt: '2026-12-03T15:04:00',
        totalAmount: 49.9,
        products: [{ id: 1, name: 'Suco', quantity: 1, value: 49.9 }],
      }],
    });
    const onOpenAccount = jest.fn();
    render(<DeliveryOrders onOpenAccount={onOpenAccount} floorVersion={0} />);

    expect(await screen.findByText('Forma de pagamento: Pix manual')).toBeInTheDocument();
    expect(screen.getByText('Status financeiro: Aguardando conferência')).toBeInTheDocument();
    expect(screen.getByText(/Cliente informou o pagamento em/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar recebimento' }));
    expect(await screen.findByText(/Você verificou o recebimento de R\$ 49,90/)).toBeInTheDocument();
    const actions = screen.getAllByRole('button', { name: 'Confirmar recebimento' });
    fireEvent.click(actions[actions.length - 1]);

    await waitFor(() => expect(confirmManualPix).toHaveBeenCalledWith(70));
    expect(onOpenAccount).not.toHaveBeenCalled();
    expect(await screen.findByText(/Pix manual . pago/)).toBeInTheDocument();
    expect(screen.getByText('Status financeiro: Pagamento confirmado')).toBeInTheDocument();
  });

  it('finaliza o pedido pago online que já saiu e não oferece isso ao que está em produção', async () => {
    const paidDelivery = { ...entrega, onlinePayment: true };
    listDeliveryOrders.mockResolvedValue({
      data: [
        { ...paidDelivery, id: 8, displayCode: '8', kitchenStatus: 'DELIVERED' },
        { ...paidDelivery, id: 13, displayCode: '13', kitchenStatus: 'IN_PREPARATION' },
        { ...paidDelivery, id: 10, displayCode: '10', kitchenStatus: 'NEW', status: 'HELD' },
      ],
    });
    finishDeliveryOrder.mockRejectedValueOnce({ response: { data: { message: 'Sem conexão' } } });
    render(<DeliveryOrders onOpenAccount={jest.fn()} floorVersion={0} />);

    const finish = await screen.findByRole('button', { name: 'Finalizar pedido 8' });
    expect(screen.getAllByRole('button', { name: /^Finalizar pedido/ })).toHaveLength(1);

    fireEvent.click(finish);
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem conexão');
    expect(screen.getByText('#8')).toBeInTheDocument();

    finishDeliveryOrder.mockResolvedValueOnce({ data: {} });
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar pedido 8' }));
    await waitFor(() => expect(screen.queryByText('#8')).not.toBeInTheDocument());
    expect(finishDeliveryOrder).toHaveBeenCalledWith(8);
    expect(screen.getByText('#13')).toBeInTheDocument();
  });

  it('mostra o erro da API', async () => {
    listDeliveryOrders.mockRejectedValue({ response: { data: { message: 'Falha ao listar' } } });
    render(<DeliveryOrders floorVersion={0} />);
    expect(await screen.findByText('Falha ao listar')).toBeInTheDocument();
  });
});

describe('pedido online não pago', () => {
  const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60000).toISOString().replace('Z', '');
  const unpaid = (overrides = {}) => ({
    id: 316,
    status: 'HELD',
    customerName: 'Cliente Pix',
    displayCode: '6',
    orderSource: 'DELIVERY',
    deliveryFulfillment: 'DELIVERY',
    kitchenStatus: 'NEW',
    onlinePayment: true,
    createdAt: minutesAgo(60),
    products: [{ id: 9, name: 'Dogão', quantity: 1, value: 17.9 }],
    ...overrides,
  });

  beforeEach(() => {
    fetchIfoodEntregaAvailability.mockResolvedValue(false);
    jest.clearAllMocks();
  });

  it('só deixa descartar depois do prazo do pagamento', () => {
    expect(canDiscardUnpaidOnlineOrder(unpaid())).toBe(true);
    expect(canDiscardUnpaidOnlineOrder(unpaid({ createdAt: minutesAgo(10) }))).toBe(false);
    expect(canDiscardUnpaidOnlineOrder(unpaid({ createdAt: null }))).toBe(false);
    expect(canDiscardUnpaidOnlineOrder(unpaid({ status: 'ACTIVE' }))).toBe(false);
    expect(canDiscardUnpaidOnlineOrder(unpaid({ onlinePayment: false }))).toBe(false);
  });

  it('fica em seção própria, fora da contagem, sem Receber e finalizar', async () => {
    listDeliveryOrders.mockResolvedValue({ data: [unpaid({ createdAt: minutesAgo(5) })] });
    const onCountChange = jest.fn();
    render(<DeliveryOrders onOpenAccount={jest.fn()} onCountChange={onCountChange} />);

    const section = await screen.findByRole('region', { name: 'Aguardando pagamento online' });
    expect(section).toHaveTextContent('Cliente Pix');
    expect(section).toHaveTextContent('O cliente ainda pode pagar.');
    expect(screen.queryByText('Receber e finalizar')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Descartar pedido/ })).not.toBeInTheDocument();
    expect(onCountChange).toHaveBeenLastCalledWith(0);
  });

  it('descarta só depois da confirmação e tira da lista', async () => {
    listDeliveryOrders.mockResolvedValue({ data: [unpaid()] });
    discardUnpaidOrder.mockResolvedValue({ data: {} });
    render(<DeliveryOrders onOpenAccount={jest.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: /Descartar pedido/ }));
    expect(discardUnpaidOrder).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(discardUnpaidOrder).toHaveBeenCalledWith(316));
    await waitFor(() => expect(screen.queryByText('Cliente Pix')).not.toBeInTheDocument());
  });

  it('explica quando o usuário não tem permissão e mantém o pedido', async () => {
    listDeliveryOrders.mockResolvedValue({ data: [unpaid()] });
    discardUnpaidOrder.mockRejectedValue({ response: { status: 403 } });
    render(<DeliveryOrders onOpenAccount={jest.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: /Descartar pedido/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Peça ao gerente da loja');
    expect(screen.getByText('Cliente Pix')).toBeInTheDocument();
  });

  it('recebe por fora só depois de confirmar', async () => {
    listDeliveryOrders.mockResolvedValue({ data: [unpaid()] });
    const onOpenAccount = jest.fn();
    render(<DeliveryOrders onOpenAccount={onOpenAccount} />);

    fireEvent.click(await screen.findByRole('button', { name: /Recebi por fora/ }));
    expect(onOpenAccount).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toHaveTextContent('outro pedido igual');
    fireEvent.click(screen.getByRole('button', { name: 'Sim, já recebi' }));
    expect(onOpenAccount).toHaveBeenCalledWith(expect.objectContaining({ kind: 'delivery', id: 316 }));
  });
});
