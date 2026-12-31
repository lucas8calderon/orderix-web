import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { getKitchenOrders, getKitchenSettings, updateKitchenOrderStatus } from './kitchenService';
import { Kitchen } from './Kitchen';

jest.mock('../atendimento/utils/accountTotals', () => ({
  resolveMandatorySelections: (product) => product.testSelections || [],
}));

jest.mock('./kitchenService', () => ({
  KDS_CARD_DISPLAY_MODES: { COMPACT: 'COMPACT', DETAILED: 'DETAILED' },
  getKitchenOrders: jest.fn(),
  getKitchenSettings: jest.fn(),
  updateKitchenOrderStatus: jest.fn(),
  cancelKitchenOrder: jest.fn(),
}));

jest.mock('../../../printing/ThermalPrintPanel', () => ({
  ThermalPrintPanel: () => null,
}));

let mockLastDragEnd = null;
jest.mock('react-beautiful-dnd', () => ({
  DragDropContext: ({ children, onDragEnd }) => {
    mockLastDragEnd = onDragEnd;
    return children;
  },
  Droppable: ({ children }) => children({
    innerRef: jest.fn(),
    droppableProps: {},
    placeholder: null,
  }, { isDraggingOver: false }),
  Draggable: ({ children }) => children({
    innerRef: jest.fn(),
    draggableProps: { style: {} },
    dragHandleProps: {},
  }, { isDragging: false }),
}));

function minutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString().slice(0, 19);
}

function product(id, name, extra = {}) {
  return { id, name, quantity: 1, ...extra };
}

function apiOrder(id, overrides = {}) {
  return {
    id,
    salesChannel: 'balcao',
    kitchenStatus: 'NEW',
    status: 'ACTIVE',
    createdAt: minutesAgo(5),
    customerName: `Cliente ${id}`,
    products: [product(1, 'Dog Bacon')],
    ...overrides,
  };
}

function column(name) {
  return screen.getByRole('region', { name });
}

function card(code) {
  return document.getElementById(`kitchen-order-${code}`);
}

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
  window.localStorage.clear();
  getKitchenSettings.mockResolvedValue({ cardDisplayMode: 'COMPACT' });
  updateKitchenOrderStatus.mockResolvedValue({ data: {} });
});

afterEach(() => {
  jest.clearAllMocks();
});

async function renderWith(orders) {
  getKitchenOrders.mockResolvedValue({ data: orders });
  render(<Kitchen />);
  await screen.findByText(`#${String(orders[0].id).padStart(4, '0')}`);
}

describe('card compacto do KDS', () => {
  it('mostra no máximo dois itens e conta as linhas restantes', async () => {
    const products = [
      product(1, 'Dog Bacon'),
      product(2, 'X-Salada', { quantity: 2 }),
      product(3, 'Batata Grande'),
      product(4, 'Coca-Cola 1 litro'),
      product(5, 'Dog Bacon'),
    ];
    await renderWith([apiOrder(13, { products })]);

    const item = card(13);
    expect(within(item).getByText('Dog Bacon')).toBeInTheDocument();
    expect(within(item).getByText('X-Salada')).toBeInTheDocument();
    expect(within(item).queryByText('Batata Grande')).not.toBeInTheDocument();
    expect(within(item).getByRole('button', { name: /Ver mais 3 itens/ })).toHaveTextContent('+ 3 itens');
  });

  it('não mostra "+ 0 itens" com dois produtos', async () => {
    await renderWith([apiOrder(2, { products: [product(1, 'A'), product(2, 'B')] })]);
    expect(within(card(2)).queryByText(/\+ \d+ ite/)).not.toBeInTheDocument();
  });

  it('abre o modal com todos os itens pelo "+ X itens" e não expande o card', async () => {
    const products = Array.from({ length: 32 }, (_, index) => product(index + 1, `Produto ${index + 1}`));
    await renderWith([apiOrder(31, { products })]);

    fireEvent.click(within(card(31)).getByRole('button', { name: /Ver mais 30 itens/ }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Produto 32')).toBeInTheDocument();
    expect(within(card(31)).queryByText('Produto 3')).not.toBeInTheDocument();
  });

  it('esconde telefone, endereço e pagamento do card e abre o modal com complementares expandidas', async () => {
    await renderWith([apiOrder(7, {
      salesChannel: 'delivery',
      orderSource: 'DELIVERY',
      deliveryFulfillment: 'DELIVERY',
      customerPhone: '11999998888',
      deliveryStreet: 'Rua das Flores',
      deliveryNumber: '10',
      paymentMethod: 'PIX',
    })]);

    expect(within(card(7)).queryByText(/11999998888/)).not.toBeInTheDocument();
    expect(within(card(7)).queryByText(/Rua das Flores/)).not.toBeInTheDocument();
    expect(within(card(7)).queryByText(/PIX/)).not.toBeInTheDocument();

    fireEvent.click(within(card(7)).getByRole('button', { name: /Detalhes do pedido/ }));
    const dialog = await screen.findByRole('dialog');
    const toggle = within(dialog).getByRole('button', { name: /Informações complementares/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(dialog).getByText('11999998888')).toBeInTheDocument();
    expect(within(dialog).getByText(/Rua das Flores, 10/)).toBeInTheDocument();
    expect(within(dialog).getByText('PIX')).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => {
      expect(within(dialog).queryByText('11999998888')).not.toBeInTheDocument();
    });
  });

  it('separa canal e modalidade: delivery para entrega, delivery para retirada, mesa, comanda e balcão', async () => {
    await renderWith([
      apiOrder(1, { salesChannel: 'delivery', orderSource: 'DELIVERY', deliveryFulfillment: 'DELIVERY' }),
      apiOrder(2, { salesChannel: 'delivery', orderSource: 'DELIVERY', deliveryFulfillment: 'PICKUP' }),
      apiOrder(3, { salesChannel: 'mesa', tableNumber: 6, customerName: '' }),
      apiOrder(4, { salesChannel: 'comanda', comandaNumber: 8 }),
      apiOrder(5, { salesChannel: 'balcao' }),
    ]);

    expect(within(card(1)).getByText('Delivery')).toBeInTheDocument();
    expect(within(card(1)).getByText('Entrega')).toBeInTheDocument();
    expect(within(card(2)).getByText('Delivery')).toBeInTheDocument();
    expect(within(card(2)).getByText('Retirada')).toBeInTheDocument();
    expect(within(card(3)).getByText('Mesa')).toBeInTheDocument();
    expect(within(card(3)).getByText('Mesa 6')).toBeInTheDocument();
    expect(within(card(3)).getByText('Consumo local')).toBeInTheDocument();
    expect(within(card(4)).getByText('Comanda')).toBeInTheDocument();
    expect(within(card(4)).getByText('Consumo local')).toBeInTheDocument();
    expect(within(card(5)).getByText('Balcão')).toBeInTheDocument();
    expect(within(card(5)).queryByText(/Entrega|Retirada|Consumo local/)).not.toBeInTheDocument();
  });

  it('indica observações e adicionais com texto e destaca a observação no modal', async () => {
    await renderWith([
      apiOrder(1, { products: [product(1, 'Dog Bacon', { observation: 'sem cebola' })] }),
      apiOrder(2, { products: [product(1, 'X-Salada', { extras: [{ name: 'Bacon' }] })] }),
      apiOrder(3, { observation: 'Carne bem passada', products: [product(1, 'X-Burger', { extras: [{ name: 'Cheddar' }] })] }),
      apiOrder(4),
    ]);

    expect(within(card(1)).getByRole('button', { name: /Possui observações/ })).toBeInTheDocument();
    expect(within(card(2)).getByRole('button', { name: /Possui adicionais/ })).toBeInTheDocument();
    expect(within(card(3)).getByRole('button', { name: /Atenção ao preparo/ })).toBeInTheDocument();
    expect(within(card(4)).queryByRole('button', { name: /Possui|Atenção/ })).not.toBeInTheDocument();

    fireEvent.click(within(card(1)).getByRole('button', { name: /Possui observações/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Atenção:')).toBeInTheDocument();
    expect(within(dialog).getByText(/sem cebola/)).toBeInTheDocument();
  });

  it('mostra um texto no lugar do nome quando o cliente não informou', async () => {
    await renderWith([apiOrder(9, { customerName: '' })]);
    expect(within(card(9)).getByText('Cliente não informado')).toBeInTheDocument();
  });
});

describe('quadro do KDS', () => {
  it('reverte o card e avisa quando a atualização de status falha', async () => {
    updateKitchenOrderStatus.mockRejectedValue(new Error('offline'));
    await renderWith([apiOrder(5)]);

    fireEvent.click(within(card(5)).getByRole('button', { name: /Mover pedido #0005 para Em Produção/ }));

    expect(await screen.findByText(/voltou para a etapa anterior/)).toBeInTheDocument();
    await waitFor(() => expect(within(column('Novo')).getByText('#0005')).toBeInTheDocument());
    expect(within(column('Em Produção')).queryByText('#0005')).not.toBeInTheDocument();
  });

  it('move o card entre colunas pelo arraste com o status atual da cozinha', async () => {
    await renderWith([apiOrder(6)]);

    act(() => {
      mockLastDragEnd({
        draggableId: '6',
        source: { droppableId: 'novo', index: 0 },
        destination: { droppableId: 'feito', index: 0 },
      });
    });

    expect(within(column('Feito')).getByText('#0006')).toBeInTheDocument();
    expect(updateKitchenOrderStatus).toHaveBeenCalledWith(6, 'READY');
  });

  it('não move para Finalizado um pedido ainda não pago', async () => {
    await renderWith([apiOrder(8, { kitchenStatus: 'DELIVERED' })]);

    act(() => {
      mockLastDragEnd({
        draggableId: '8',
        source: { droppableId: 'entregue', index: 0 },
        destination: { droppableId: 'finalizado', index: 0 },
      });
    });

    expect(updateKitchenOrderStatus).not.toHaveBeenCalled();
    expect(await screen.findByText(/Finalizado são pedidos já pagos/)).toBeInTheDocument();
  });

  it('finaliza entrega em dinheiro ainda não paga', async () => {
    await renderWith([apiOrder(257, {
      salesChannel: 'delivery',
      orderSource: 'DELIVERY',
      deliveryFulfillment: 'DELIVERY',
      paymentMethod: 'CASH',
      onlinePayment: false,
      status: 'ACTIVE',
      kitchenStatus: 'DELIVERED',
    })]);

    fireEvent.click(within(card(257)).getByRole('button', { name: /Mover pedido #0257 para Finalizado/ }));

    expect(updateKitchenOrderStatus).toHaveBeenCalledWith(257, 'FINALIZED');
  });

  it('finaliza entrega paga online pelo botão e pelo arraste', async () => {
    const paidOnline = {
      salesChannel: 'delivery',
      orderSource: 'DELIVERY',
      deliveryFulfillment: 'DELIVERY',
      paymentMethod: 'PIX',
      onlinePayment: true,
      paymentStatus: 'APPROVED',
      status: 'ACTIVE',
      kitchenStatus: 'DELIVERED',
    };
    await renderWith([apiOrder(8, paidOnline), apiOrder(9, paidOnline)]);

    fireEvent.click(within(card(8)).getByRole('button', { name: /Mover pedido #0008 para Finalizado/ }));
    expect(updateKitchenOrderStatus).toHaveBeenCalledWith(8, 'FINALIZED');

    act(() => {
      mockLastDragEnd({
        draggableId: '9',
        source: { droppableId: 'entregue', index: 0 },
        destination: { droppableId: 'finalizado', index: 0 },
      });
    });
    expect(updateKitchenOrderStatus).toHaveBeenCalledWith(9, 'FINALIZED');
    expect(screen.queryByText(/Finalizado são pedidos já pagos/)).not.toBeInTheDocument();
  });

  it('não finaliza Pix na entrega pela cozinha', async () => {
    await renderWith([apiOrder(258, {
      salesChannel: 'delivery',
      orderSource: 'DELIVERY',
      deliveryFulfillment: 'DELIVERY',
      paymentMethod: 'PIX',
      onlinePayment: false,
      status: 'ACTIVE',
      kitchenStatus: 'DELIVERED',
    })]);

    expect(within(card(258)).getByRole('button', { name: 'Etapa final' })).toBeDisabled();
    expect(updateKitchenOrderStatus).not.toHaveBeenCalled();
  });

  it('mantém pedido antigo em produção e esconde entregue antigo no filtro Hoje', async () => {
    await renderWith([
      apiOrder(11, { kitchenStatus: 'IN_PREPARATION', createdAt: '2026-01-10T10:00:00' }),
      apiOrder(12, {
        kitchenStatus: 'DELIVERED',
        createdAt: '2026-01-10T10:00:00',
        kitchenDispatchedAt: '2026-01-10T10:30:00',
      }),
    ]);

    expect(within(column('Em Produção')).getByText('#0011')).toBeInTheDocument();
    expect(screen.queryByText('#0012')).not.toBeInTheDocument();
    expect(getKitchenOrders).toHaveBeenCalledWith({ period: 'TODAY' });
  });

  it('busca de novo ao trocar o período e guarda a escolha no aparelho', async () => {
    await renderWith([apiOrder(1)]);

    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', { name: 'Últimos 7 dias' }));

    await waitFor(() => expect(getKitchenOrders).toHaveBeenCalledWith({ period: 'LAST_7_DAYS' }));
    expect(window.localStorage.getItem('kitchen.period')).toBe('LAST_7_DAYS');
  });

  it('mostra o tempo até a conclusão em vez de contar sem fim', async () => {
    await renderWith([apiOrder(20, {
      kitchenStatus: 'DELIVERED',
      createdAt: minutesAgo(60),
      kitchenDispatchedAt: minutesAgo(28),
    })]);
    expect(within(card(20)).getByText('Concluído em 32 min')).toBeInTheDocument();
  });

  it('respeita o modo detalhado da loja e lista todos os itens no card', async () => {
    getKitchenSettings.mockResolvedValue({ cardDisplayMode: 'DETAILED' });
    const products = [product(1, 'A1'), product(2, 'A2'), product(3, 'A3')];
    await renderWith([apiOrder(3, { products })]);

    await waitFor(() => expect(within(card(3)).getByText('A3')).toBeInTheDocument());
    expect(within(card(3)).queryByRole('button', { name: /Ver mais/ })).not.toBeInTheDocument();
  });

  it('cai no modo compacto quando a configuração não carrega', async () => {
    getKitchenSettings.mockRejectedValue(new Error('500'));
    await renderWith([apiOrder(4, { products: [product(1, 'B1'), product(2, 'B2'), product(3, 'B3')] })]);

    expect(within(card(4)).queryByText('B3')).not.toBeInTheDocument();
    expect(within(card(4)).getByText('+ 1 item')).toBeInTheDocument();
  });

  it('esconde a coluna Novo quando não há pedido novo e mostra de novo quando chega um', async () => {
    jest.useFakeTimers();
    try {
      getKitchenOrders.mockResolvedValue({ data: [apiOrder(1, { kitchenStatus: 'IN_PREPARATION' })] });
      render(<Kitchen />);
      await act(async () => { await Promise.resolve(); });
      expect(screen.getByText('#0001')).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Novo' })).not.toBeInTheDocument();
      expect(column('Em Produção')).toBeInTheDocument();

      getKitchenOrders.mockResolvedValue({
        data: [apiOrder(2), apiOrder(1, { kitchenStatus: 'IN_PREPARATION' })],
      });
      await act(async () => {
        jest.advanceTimersByTime(12000);
        await Promise.resolve();
      });
      expect(within(column('Novo')).getByText('#0002')).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  it('aplica no quadro um novo pedido vindo de outro aparelho no próximo poll', async () => {
    jest.useFakeTimers();
    try {
      getKitchenOrders.mockResolvedValue({ data: [apiOrder(1)] });
      render(<Kitchen />);
      await act(async () => { await Promise.resolve(); });
      expect(screen.getByText('#0001')).toBeInTheDocument();

      getKitchenOrders.mockResolvedValue({ data: [apiOrder(2), apiOrder(1, { kitchenStatus: 'READY' })] });
      await act(async () => {
        jest.advanceTimersByTime(12000);
        await Promise.resolve();
      });

      expect(within(column('Novo')).getByText('#0002')).toBeInTheDocument();
      expect(within(column('Feito')).getByText('#0001')).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });
});
