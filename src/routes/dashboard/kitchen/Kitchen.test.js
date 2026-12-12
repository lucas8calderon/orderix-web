jest.mock('../atendimento/utils/accountTotals', () => ({
  resolveMandatorySelections: () => [],
}));

jest.mock('./kitchenService', () => ({
  KDS_CARD_DISPLAY_MODES: { COMPACT: 'COMPACT', DETAILED: 'DETAILED' },
  getKitchenOrders: jest.fn(),
  getKitchenSettings: jest.fn(),
  updateKitchenOrderStatus: jest.fn(),
  cancelKitchenOrder: jest.fn(),
}));

jest.mock('../../../printing/thermalPrint', () => ({
  thermalEnabled: () => true,
  openThermalPrint: jest.fn(() => ({ state: 'print_requested' })),
  diagnosticReport: jest.fn(),
  TEST_ACCOUNT: { orders: [] },
  RECEIPT_COPY: { KITCHEN: 'kitchen', COURIER: 'courier' },
  isDeliveryReceiptAccount: (account) => {
    const orders = account?.orders || [];
    return orders.length > 0 && orders.every((order) => {
      const fulfillment = String(order?.deliveryFulfillment || '').toUpperCase();
      if (fulfillment === 'DELIVERY') return true;
      if (fulfillment === 'PICKUP') return false;
      return String(order?.orderSource || '').toUpperCase() === 'DELIVERY';
    });
  },
  loadDeliveryReceiptOptions: jest.fn(async () => ({})),
}));

jest.mock('react-beautiful-dnd', () => ({
  DragDropContext: ({ children }) => children,
  Droppable: ({ children }) => children({
    innerRef: jest.fn(),
    droppableProps: {},
    placeholder: null,
  }, {}),
  Draggable: ({ children }) => children({
    innerRef: jest.fn(),
    draggableProps: { style: {} },
    dragHandleProps: {},
  }, { isDragging: false }),
}));

import { fireEvent, render, screen } from '@testing-library/react';
import { canFinalizeDeliveryOrder, mapKitchenOrder, sortKitchenOrdersNewestFirst } from './kitchenOrderMap';
import { SALES_CHANNEL_FILTERS } from '../../../services/salesChannel';
import { getKitchenOrders, getKitchenSettings } from './kitchenService';
import { openThermalPrint } from '../../../printing/thermalPrint';
import { Kitchen } from './Kitchen';

describe('Kitchen channel filters', () => {
  it('expõe todos os canais de venda nos filtros', () => {
    const ids = SALES_CHANNEL_FILTERS.map((item) => item.id);
    expect(ids).toEqual(['todos', 'garcom', 'delivery', 'mesa', 'comanda', 'balcao', 'pedido_cliente', 'ifood', 'food99', 'keeta']);
  });

  it('pedido do iFood vira card de marketplace com o código do iFood e a marca de simulado', () => {
    const mapped = mapKitchenOrder({
      id: 77,
      orderSource: 'IFOOD',
      origin: 'IFOOD',
      displayCode: '4821',
      externalDisplayCode: '4821',
      simulated: true,
      externalDeliveredBy: 'IFOOD',
      kitchenStatus: 'NEW',
      createdAt: '2026-12-10T12:00:00',
      products: [{ name: 'Smash Burger', quantity: 2, extras: [{ name: 'Bacon', quantity: 1 }] }],
    });
    expect(mapped.orderType).toBe('ifood');
    expect(mapped.marketplace).toBe(true);
    expect(mapped.simulated).toBe(true);
    expect(mapped.deliveredBy).toBe('IFOOD');
    expect(mapped.orderNumber).toBe('#4821');
    expect(mapped.items[0].label).toBe('2x Smash Burger');
  });

  it('pedido Weper não é marketplace nem simulado', () => {
    const mapped = mapKitchenOrder({ id: 78, orderSource: 'COUNTER', kitchenStatus: 'NEW', products: [] });
    expect(mapped.marketplace).toBe(false);
    expect(mapped.simulated).toBe(false);
  });

  it('mapeia pedido por cliente com código e identificação', () => {
    const mapped = mapKitchenOrder({
      id: 42,
      orderSource: 'CUSTOMER_ORDER',
      customerName: 'Rafael',
      customerIdentificationNote: 'Camiseta vermelha',
      kitchenStatus: 'IN_PREPARATION',
      products: [{ id: 1, name: 'Café', quantity: 1 }],
    });
    expect(mapped.orderType).toBe('pedido_cliente');
    expect(mapped.orderNumber).toBe('#0042');
    expect(mapped.locationLabel).toBe('#0042');
    expect(mapped.identification).toBe('Camiseta vermelha');
    expect(mapped.notes).toBe('');
  });

  it('leva a forma de pagamento em português para as informações complementares', () => {
    const paymentFor = (paymentMethod) => mapKitchenOrder({
      id: 159,
      orderSource: 'PICKUP',
      paymentMethod,
      kitchenStatus: 'NEW',
      products: [],
    }).complementary.find((entry) => entry.label === 'Pagamento')?.value;
    expect(paymentFor('CASH')).toBe('Dinheiro');
    expect(paymentFor('CREDIT')).toBe('Crédito');
    expect(paymentFor('DEBIT')).toBe('Débito');
    expect(paymentFor('PIX')).toBe('PIX');
  });

  it('destaca a entrega prevista copiada do pedido nas informações complementares', () => {
    const forecastFor = (overrides) => mapKitchenOrder({
      id: 263,
      orderSource: 'DELIVERY',
      deliveryFulfillment: 'DELIVERY',
      kitchenStatus: 'NEW',
      createdAt: '2026-09-08T22:38:00',
      products: [],
      ...overrides,
    }).complementary.find((entry) => entry.label === 'Entrega prevista');

    const range = forecastFor({ slaStartedAt: '2026-09-08T22:38:00', slaMinMinutes: 30, slaMaxMinutes: 60 });
    expect(range).toMatchObject({ value: '20:08 - 20:38', emphasis: true });

    const single = forecastFor({ slaStartedAt: '2026-12-06T00:30:00', slaMinMinutes: 30, slaMaxMinutes: 30 });
    expect(single.value).toBe('22:00');

    expect(forecastFor({ slaMinMinutes: 30 })).toBeUndefined();
    expect(forecastFor({
      deliveryFulfillment: 'PICKUP',
      slaStartedAt: '2026-09-08T22:38:00',
      slaMinMinutes: 30,
      slaMaxMinutes: 60,
    })).toBeUndefined();
  });

  it('permite finalizar entrega paga ou em dinheiro e mantém no caixa o que falta receber', () => {
    const mapped = (overrides) => mapKitchenOrder({
      id: 257,
      orderSource: 'DELIVERY',
      deliveryFulfillment: 'DELIVERY',
      kitchenStatus: 'DELIVERED',
      status: 'ACTIVE',
      products: [],
      ...overrides,
    });
    expect(canFinalizeDeliveryOrder(mapped({ paymentMethod: 'CASH', onlinePayment: false }))).toBe(true);
    expect(canFinalizeDeliveryOrder(mapped({ paymentMethod: 'PIX', onlinePayment: false }))).toBe(false);
    expect(canFinalizeDeliveryOrder(mapped({ paymentMethod: 'CREDIT', onlinePayment: true }))).toBe(true);
    expect(canFinalizeDeliveryOrder(mapped({ paymentMethod: 'PIX', onlinePayment: true }))).toBe(true);
    expect(canFinalizeDeliveryOrder(mapped({ paymentMethod: 'PIX', onlinePayment: true, status: 'HELD' }))).toBe(false);
    expect(canFinalizeDeliveryOrder(mapped({ paymentMethod: 'PIX', onlinePayment: false, paymentStatus: 'PAID_EXTERNALLY' }))).toBe(true);
    expect(canFinalizeDeliveryOrder(mapped({ paymentMethod: 'PIX', manualPix: true, manualPixStatus: 'PENDING_CONFIRMATION' }))).toBe(false);
    expect(canFinalizeDeliveryOrder(mapped({ paymentMethod: 'PIX', manualPix: true, manualPixStatus: 'APPROVED' }))).toBe(true);
    expect(canFinalizeDeliveryOrder(mapped({ orderSource: 'COUNTER', deliveryFulfillment: null, paymentStatus: 'APPROVED' }))).toBe(false);
    expect(canFinalizeDeliveryOrder(mapped({
      paymentMethod: 'CASH',
      orderSource: 'COUNTER',
      deliveryFulfillment: null,
    }))).toBe(false);
  });

  it('classifica pedido de garçom mesmo com mesa', () => {
    const mapped = mapKitchenOrder({
      id: 1,
      orderSource: 'WAITER',
      waiterId: 4,
      waiterName: 'Ana',
      tableId: 8,
      fromTable: true,
      kitchenStatus: 'NEW',
      products: [],
    });
    expect(mapped.orderType).toBe('garcom');
  });

  it('prioriza salesChannel da API e classifica delivery', () => {
    expect(mapKitchenOrder({
      id: 2,
      salesChannel: 'comanda',
      orderSource: 'DELIVERY',
      kitchenStatus: 'NEW',
      products: [],
    }).orderType).toBe('comanda');

    expect(mapKitchenOrder({
      id: 3,
      orderSource: 'PICKUP',
      kitchenStatus: 'NEW',
      products: [],
    }).orderType).toBe('delivery');
  });
});

function minutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString();
}

function apiOrder(id, salesChannel, kitchenStatus, createdAt) {
  return {
    id,
    salesChannel,
    kitchenStatus,
    status: 'ACTIVE',
    createdAt,
    customerName: `Cliente ${id}`,
    products: [{ id, name: 'Item', quantity: 1 }],
  };
}

describe('ordem dos cards da cozinha', () => {
  it('coloca o mais novo acima e desempata pelo id', () => {
    const sorted = sortKitchenOrdersNewestFirst([
      mapKitchenOrder(apiOrder(139, 'balcao', 'NEW', '2026-11-07T10:00:00')),
      mapKitchenOrder(apiOrder(140, 'balcao', 'NEW', '2026-11-07T13:27:00')),
      mapKitchenOrder(apiOrder(138, 'balcao', 'NEW', '2026-11-07T13:27:00')),
    ]);
    expect(sorted.map((order) => order.id)).toEqual([140, 138, 139]);
  });
});

describe('Kitchen filter chips', () => {
  const orders = [
    apiOrder(1, 'mesa', 'NEW', minutesAgo(5)),
    apiOrder(2, 'comanda', 'NEW', minutesAgo(5)),
    apiOrder(3, 'delivery', 'NEW', minutesAgo(5)),
    apiOrder(4, 'mesa', 'NEW', minutesAgo(25)),
    apiOrder(5, 'balcao', 'IN_PREPARATION', minutesAgo(30)),
  ];

  beforeAll(() => {
    if (typeof window.matchMedia !== 'function') {
      window.matchMedia = (query) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      });
    }
  });

  beforeEach(() => {
    getKitchenOrders.mockResolvedValue({ data: orders });
    getKitchenSettings.mockResolvedValue({ cardDisplayMode: 'COMPACT' });
  });

  async function renderKitchen() {
    render(<Kitchen />);
    await screen.findByText('#0001');
  }

  function chip(name) {
    return screen.getByRole('button', { name });
  }

  it('mostra o pedido mais novo acima do mais velho na coluna Novo', async () => {
    getKitchenOrders.mockResolvedValue({
      data: [
        apiOrder(139, 'balcao', 'NEW', '2026-11-07T10:00:00'),
        apiOrder(140, 'balcao', 'NEW', '2026-11-07T13:27:00'),
      ],
    });
    render(<Kitchen />);
    const older = await screen.findByText('#0139');
    const newer = screen.getByText('#0140');
    expect(newer.compareDocumentPosition(older) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('seleciona Mesas e Comandas, volta para Todos e depois um canal', async () => {
    await renderKitchen();
    expect(chip('Todos')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Mesas')).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(chip('Mesas'));
    expect(chip('Mesas')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Todos')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('#0001')).toBeInTheDocument();
    expect(screen.getByText('#0004')).toBeInTheDocument();
    expect(screen.queryByText('#0002')).not.toBeInTheDocument();
    expect(screen.queryByText('#0003')).not.toBeInTheDocument();

    fireEvent.click(chip('Comandas'));
    expect(chip('Mesas')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Comandas')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('#0002')).toBeInTheDocument();
    expect(screen.queryByText('#0003')).not.toBeInTheDocument();

    fireEvent.click(chip('Todos'));
    expect(chip('Todos')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Mesas')).toHaveAttribute('aria-pressed', 'false');
    expect(chip('Comandas')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('#0003')).toBeInTheDocument();
    expect(screen.getByText('#0005')).toBeInTheDocument();

    fireEvent.click(chip('Delivery'));
    expect(chip('Delivery')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Todos')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('#0003')).toBeInTheDocument();
    expect(screen.queryByText('#0001')).not.toBeInTheDocument();

    fireEvent.click(chip('Delivery'));
    expect(chip('Todos')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('#0001')).toBeInTheDocument();
    expect(screen.getByLabelText('Mostrar finalizados')).not.toBeChecked();
  });

  it('imprime a comanda do pedido aberto no card', async () => {
    await renderKitchen();
    fireEvent.click(screen.getByText('#0001'));

    fireEvent.click(await screen.findByRole('button', { name: 'Imprimir' }));
    expect(openThermalPrint).toHaveBeenCalledWith(
      { orders: [orders[0]] },
      expect.objectContaining({ test: false }),
    );
  });

  it('combina Atrasados com um canal sem desligar o outro ao voltar só para o atraso', async () => {
    await renderKitchen();
    fireEvent.click(chip('Atrasados'));
    expect(chip('Atrasados')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Todos')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('#0004')).toBeInTheDocument();
    expect(screen.getByText('#0005')).toBeInTheDocument();
    expect(screen.queryByText('#0001')).not.toBeInTheDocument();

    fireEvent.click(chip('Mesas'));
    expect(chip('Mesas')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Atrasados')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('#0004')).toBeInTheDocument();
    expect(screen.queryByText('#0005')).not.toBeInTheDocument();
    expect(screen.queryByText('#0001')).not.toBeInTheDocument();

    fireEvent.click(chip('Mesas'));
    expect(chip('Atrasados')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Todos')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('#0005')).toBeInTheDocument();

    fireEvent.click(chip('Todos'));
    expect(chip('Todos')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Atrasados')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('#0001')).toBeInTheDocument();
  });
});
