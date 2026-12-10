jest.mock('../atendimento/utils/accountTotals', () => ({
  resolveMandatorySelections: () => [],
}));

jest.mock('./kitchenService', () => ({
  getKitchenOrders: jest.fn(),
  updateKitchenOrderStatus: jest.fn(),
  cancelKitchenOrder: jest.fn(),
}));

jest.mock('../../../printing/thermalPrint', () => ({
  thermalEnabled: () => true,
  openThermalPrint: jest.fn(() => ({ state: 'print_requested' })),
  diagnosticReport: jest.fn(),
  TEST_ACCOUNT: { orders: [] },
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
import {
  kitchenOrderNeedsConnectItems,
  mapKitchenOrder,
  overlayConnectSnapshot,
  sortKitchenOrdersNewestFirst,
} from './kitchenOrderMap';
import axios from 'axios';
import { SALES_CHANNEL_FILTERS } from '../../../services/salesChannel';
import { getKitchenOrders } from './kitchenService';
import { openThermalPrint } from '../../../printing/thermalPrint';
import { Kitchen } from './Kitchen';

describe('Kitchen channel filters', () => {
  it('expõe todos os canais de venda nos filtros', () => {
    const ids = SALES_CHANNEL_FILTERS.map((item) => item.id);
    expect(ids).toEqual(['todos', 'garcom', 'delivery', 'mesa', 'comanda', 'balcao', 'pedido_cliente', 'ifood', 'food99', 'keeta']);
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
    expect(mapped.notes).toContain('ID: Camiseta vermelha');
  });

  it('mostra a forma de pagamento em português na observação', () => {
    const notesFor = (paymentMethod) => mapKitchenOrder({
      id: 159,
      orderSource: 'PICKUP',
      paymentMethod,
      kitchenStatus: 'NEW',
      products: [],
    }).notes;
    expect(notesFor('CASH')).toContain('Pagamento: Dinheiro');
    expect(notesFor('CREDIT')).toContain('Pagamento: Crédito');
    expect(notesFor('DEBIT')).toContain('Pagamento: Débito');
    expect(notesFor('PIX')).toContain('Pagamento: PIX');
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

  it('mostra código externo, complemento e selo simulado do iFood', () => {
    const mapped = mapKitchenOrder({
      id: 9,
      origin: 'IFOOD',
      externalDisplayCode: '4821',
      simulated: true,
      customerName: 'Ana',
      kitchenStatus: 'NEW',
      products: [{ name: 'Smash Burger', quantity: 2, optionsText: 'Adicional de bacon', observation: 'Sem cebola' }],
    });
    expect(mapped.orderType).toBe('ifood');
    expect(mapped.orderNumber).toBe('#4821');
    expect(mapped.simulated).toBe(true);
    expect(mapped.locationLabel).toBe('iFood #4821');
    expect(mapped.items[0].complements).toEqual(['Adicional de bacon']);
    expect(mapped.items[0].observation).toBe('Sem cebola');
  });

  it('reconhece o JSON da cozinha e completa itens pelo snapshot do connect', () => {
    const kitchen = {
      id: 9,
      orderSource: 'IFOOD',
      salesChannel: 'delivery',
      displayCode: '7',
      tableId: 999,
      waiterId: 999,
      kitchenStatus: 'NEW',
      customerName: 'Ana',
      products: [],
    };
    expect(kitchenOrderNeedsConnectItems(kitchen)).toBe(true);
    expect(kitchenOrderNeedsConnectItems({ id: 1, salesChannel: 'balcao', products: [] })).toBe(false);
    const merged = overlayConnectSnapshot(kitchen, {
      id: 9,
      origin: 'IFOOD',
      externalDisplayCode: '4821',
      simulated: true,
      notes: 'Pedido fictício',
      products: [{
        name: 'Smash Burger',
        quantity: 2,
        observation: 'Sem cebola',
        extras: [{ name: 'Queijo extra' }],
      }],
      items: [{ name: 'Smash Burger', quantity: 2, optionsText: 'Queijo extra', observation: 'Sem cebola' }],
    });
    const mapped = mapKitchenOrder(merged);
    expect(mapped.orderType).toBe('ifood');
    expect(mapped.orderNumber).toBe('#4821');
    expect(mapped.simulated).toBe(true);
    expect(mapped.locationLabel).toBe('iFood #4821');
    expect(mapped.items[0].extras).toEqual(['Queijo extra']);
    expect(mapped.items[0].observation).toBe('Sem cebola');
    expect(mapped.notes).toContain('Pedido fictício');
    expect(mapKitchenOrder({ id: 4, origin: 'WEPER', salesChannel: 'balcao', products: [] }).orderType).toBe('balcao');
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
  });

  async function renderKitchen() {
    render(<Kitchen />);
    await screen.findByText('#0001');
  }

  function chip(name) {
    return screen.getByRole('button', { name });
  }

  it('completa o card quando a cozinha zera os produtos do iFood', async () => {
    getKitchenOrders.mockResolvedValue({
      data: [
        {
          id: 9,
          orderSource: 'IFOOD',
          salesChannel: 'delivery',
          displayCode: '7',
          customerName: 'Ana',
          kitchenStatus: 'NEW',
          createdAt: new Date().toISOString(),
          products: [],
        },
        apiOrder(4, 'balcao', 'NEW', new Date().toISOString()),
      ],
    });
    axios.get.mockResolvedValue({
      data: [{
        id: 9,
        origin: 'IFOOD',
        externalDisplayCode: '4821',
        simulated: true,
        products: [{ name: 'Smash Burger', quantity: 1, observation: 'Sem cebola', extras: [{ name: 'Queijo extra' }] }],
        items: [{ name: 'Smash Burger', quantity: 1, optionsText: 'Queijo extra', observation: 'Sem cebola' }],
      }],
    });
    render(<Kitchen />);
    expect(await screen.findByText('#4821')).toBeInTheDocument();
    expect(screen.getByText('Extra: Queijo extra')).toBeInTheDocument();
    expect(screen.getByText('Simulado')).toBeInTheDocument();
    expect(screen.getByText('#0004')).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith('/api/connect/orders', { params: { origin: 'IFOOD' } });
    expect(axios.get).toHaveBeenCalledWith('/api/connect/orders', { params: { origin: 'FOOD99' } });
    expect(axios.get).toHaveBeenCalledWith('/api/connect/orders', { params: { origin: 'KEETA' } });
  });

  it('renderiza o card iFood com código, complemento e selo simulado', async () => {
    getKitchenOrders.mockResolvedValue({
      data: [{
        id: 9,
        origin: 'IFOOD',
        externalDisplayCode: '4821',
        simulated: true,
        customerName: 'Ana',
        kitchenStatus: 'NEW',
        createdAt: new Date().toISOString(),
        products: [{ name: 'Smash Burger', quantity: 2, optionsText: 'Adicional de bacon', observation: 'Sem cebola' }],
      }],
    });
    render(<Kitchen />);
    expect(await screen.findByText('#4821')).toBeInTheDocument();
    expect(screen.getByText('Simulado')).toBeInTheDocument();
    expect(screen.getByText('Adicional de bacon')).toBeInTheDocument();
    expect(screen.getByText(/Sem cebola/)).toBeInTheDocument();
    expect(screen.getAllByText('iFood').length).toBeGreaterThan(0);
  });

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
