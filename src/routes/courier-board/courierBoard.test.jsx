import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { getKitchenOrders } from '../dashboard/kitchen/kitchenService';
import { buildCourierBoard, detectNewlyReady, readySpeechText } from './courierBoardOrders';
import { CourierBoardPage } from './CourierBoardPage';

jest.mock('../dashboard/kitchen/kitchenService', () => ({
  getKitchenOrders: jest.fn(),
}));

jest.mock('../../services/storeSyncSocket', () => ({
  startAdaptivePoll: () => () => {},
}));

jest.mock('./courierBoardAlert', () => ({
  canSpeak: () => true,
  playCourierChime: jest.fn(() => 0),
  speakCourierCall: jest.fn(),
  unlockCourierBoardAudio: jest.fn(),
}));

function minutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString().slice(0, 19);
}

function delivery(id, overrides = {}) {
  return {
    id,
    displayCode: String(1000 + id),
    orderSource: 'DELIVERY',
    salesChannel: 'delivery',
    deliveryFulfillment: 'DELIVERY',
    deliveryNeighborhood: 'Centro',
    customerName: 'Maria Cliente',
    customerPhone: '11999990000',
    deliveryStreet: 'Rua Secreta',
    kitchenStatus: 'IN_PREPARATION',
    status: 'ACTIVE',
    createdAt: minutesAgo(10),
    products: [],
    ...overrides,
  };
}

describe('buildCourierBoard', () => {
  it('mostra só entregas, nas colunas certas', () => {
    const board = buildCourierBoard([
      delivery(1, { kitchenStatus: 'NEW' }),
      delivery(2, { kitchenStatus: 'IN_PREPARATION' }),
      delivery(3, { kitchenStatus: 'READY', kitchenReadyAt: minutesAgo(2) }),
      delivery(4, { kitchenStatus: 'DELIVERED' }),
      delivery(5, { status: 'CANCELLED' }),
      delivery(6, { deliveryFulfillment: 'PICKUP', orderSource: 'PICKUP' }),
      delivery(7, { salesChannel: 'balcao', orderSource: 'COUNTER', deliveryFulfillment: null }),
      delivery(8, { status: 'CLOSED', kitchenStatus: 'READY' }),
    ]);
    expect(board.preparing.map((o) => o.id)).toEqual(['1', '2']);
    expect(board.ready.map((o) => o.id)).toEqual(['3']);
  });

  it('inclui marketplace com entrega e deixa de fora a retirada', () => {
    const board = buildCourierBoard([
      delivery(1, { origin: 'IFOOD', orderSource: 'IFOOD', salesChannel: null, deliveryFulfillment: 'DELIVERY' }),
      delivery(2, { origin: 'IFOOD', orderSource: 'IFOOD', salesChannel: null, deliveryFulfillment: 'TAKEOUT' }),
    ]);
    expect(board.preparing.map((o) => o.id)).toEqual(['1']);
    expect(board.preparing[0].platform).toBe('ifood');
    expect(board.preparing[0].platformLabel).toBe('iFood');
  });

  it('marca cada pedido com a plataforma de origem', () => {
    const board = buildCourierBoard([
      delivery(1),
      delivery(2, { origin: 'FOOD99', orderSource: 'FOOD99', salesChannel: null }),
      delivery(3, { origin: 'KEETA', orderSource: 'KEETA', salesChannel: null }),
    ]);
    expect(board.preparing.map((o) => [o.platform, o.platformLabel])).toEqual([
      ['weper', 'Weper'],
      ['food99', '99Food'],
      ['keeta', 'Keeta'],
    ]);
  });

  it('não leva nome, telefone, endereço nem bairro para a TV', () => {
    const [order] = buildCourierBoard([delivery(1)]).preparing;
    expect(order.code).toBe('1001');
    expect(JSON.stringify(order)).not.toMatch(/Maria|11999990000|Secreta|Centro/);
  });

  it('tira da TV o pronto mais antigo que o limite, sem perder no readyAll', () => {
    const orders = [
      delivery(1, { kitchenStatus: 'READY', kitchenReadyAt: minutesAgo(25) }),
      delivery(2, { kitchenStatus: 'READY', kitchenReadyAt: minutesAgo(5) }),
      delivery(3, { kitchenStatus: 'READY', kitchenReadyAt: null }),
    ];
    const limited = buildCourierBoard(orders, { readyLimitMin: 20, nowMs: Date.now() });
    expect(limited.ready.map((o) => o.id).sort()).toEqual(['2', '3']);
    expect(limited.readyAll).toHaveLength(3);
    const off = buildCourierBoard(orders, { readyLimitMin: 0, nowMs: Date.now() });
    expect(off.ready).toHaveLength(3);
  });

  it('mostra só as plataformas escolhidas, sem perder no readyAll', () => {
    const orders = [
      delivery(1),
      delivery(2, { origin: 'IFOOD', orderSource: 'IFOOD', salesChannel: null }),
      delivery(3, { origin: 'KEETA', orderSource: 'KEETA', salesChannel: null, kitchenStatus: 'READY', kitchenReadyAt: minutesAgo(1) }),
    ];
    const board = buildCourierBoard(orders, { platforms: ['ifood'] });
    expect(board.preparing.map((o) => o.id)).toEqual(['2']);
    expect(board.ready).toHaveLength(0);
    expect(board.readyAll.map((o) => o.id)).toEqual(['3']);
  });

  it('ordena do mais antigo para o mais novo', () => {
    const board = buildCourierBoard([
      delivery(1, { createdAt: minutesAgo(3) }),
      delivery(2, { createdAt: minutesAgo(20) }),
    ]);
    expect(board.preparing.map((o) => o.id)).toEqual(['2', '1']);
  });
});

describe('anúncios', () => {
  it('não anuncia o que já estava pronto quando a TV ligou', () => {
    const first = detectNewlyReady([{ id: '1' }], null);
    expect(first.fresh).toEqual([]);
    const second = detectNewlyReady([{ id: '1' }, { id: '2' }], first.seen);
    expect(second.fresh.map((o) => o.id)).toEqual(['2']);
  });

  it('fala o número dígito a dígito', () => {
    expect(readySpeechText('0042')).toBe('Pedido 0, 0, 4, 2, pronto!');
    expect(readySpeechText(['12', '13'])).toBe('Pedidos 1, 2; 1, 3; prontos!');
  });
});

describe('CourierBoardPage', () => {
  beforeEach(() => {
    localStorage.clear();
    getKitchenOrders.mockReset();
  });

  it('desenha as duas colunas com os pedidos de entrega', async () => {
    getKitchenOrders.mockResolvedValue({
      data: [
        delivery(1),
        delivery(2, { kitchenStatus: 'READY', kitchenReadyAt: minutesAgo(1), deliveryNeighborhood: 'Vila Nova' }),
        delivery(3, { salesChannel: 'balcao', orderSource: 'COUNTER', deliveryFulfillment: null }),
      ],
      headers: {},
    });
    render(<MemoryRouter><CourierBoardPage /></MemoryRouter>);
    await screen.findByText('1001');
    const prep = screen.getByRole('region', { name: 'Em preparo' });
    const ready = screen.getByRole('region', { name: 'Pronto' });
    expect(within(prep).getByText('1001')).toBeInTheDocument();
    expect(within(ready).getByText('1002')).toBeInTheDocument();
    expect(screen.queryByText('Vila Nova')).not.toBeInTheDocument();
    expect(screen.queryByText(/min$/)).not.toBeInTheDocument();
    expect(screen.queryByText('1003')).not.toBeInTheDocument();
    expect(screen.queryByText(/Maria/)).not.toBeInTheDocument();
    expect(getKitchenOrders).toHaveBeenCalledWith({ period: 'TODAY' });
  });

  it('mostra o aviso grande quando um pedido passa para Pronto', async () => {
    jest.useFakeTimers();
    try {
      let polled = null;
      jest.spyOn(require('../../services/storeSyncSocket'), 'startAdaptivePoll').mockImplementation((task) => {
        polled = task;
        return () => {};
      });
      getKitchenOrders.mockResolvedValueOnce({ data: [delivery(1)], headers: {} });
      render(<MemoryRouter><CourierBoardPage /></MemoryRouter>);
      await act(async () => {});
      expect(screen.queryByTestId('courier-call')).not.toBeInTheDocument();

      getKitchenOrders.mockResolvedValueOnce({
        data: [delivery(1, { kitchenStatus: 'READY', kitchenReadyAt: minutesAgo(0) })],
        headers: {},
      });
      await act(async () => { await polled(); });
      const call = screen.getByTestId('courier-call');
      expect(within(call).getByText('1001')).toBeInTheDocument();

      act(() => { jest.advanceTimersByTime(8000); });
      expect(screen.queryByTestId('courier-call')).not.toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  it('troca para o tema claro e guarda a escolha', async () => {
    getKitchenOrders.mockResolvedValue({ data: [delivery(1)], headers: {} });
    const { container } = render(<MemoryRouter><CourierBoardPage /></MemoryRouter>);
    await screen.findByText('1001');
    const viewport = container.querySelector('.cb-viewport');
    expect(viewport).not.toHaveClass('cb-theme-light');
    fireEvent.click(screen.getByRole('button', { name: 'Configurações do painel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Claro' }));
    expect(viewport).toHaveClass('cb-theme-light');
    expect(JSON.parse(localStorage.getItem('courierBoard.prefs')).theme).toBe('claro');
  });

  it('esconde a plataforma desligada na engrenagem', async () => {
    getKitchenOrders.mockResolvedValue({
      data: [delivery(1), delivery(2, { origin: 'IFOOD', orderSource: 'IFOOD', salesChannel: null })],
      headers: {},
    });
    render(<MemoryRouter><CourierBoardPage /></MemoryRouter>);
    await screen.findByText('1002');
    fireEvent.click(screen.getByRole('button', { name: 'Configurações do painel' }));
    fireEvent.click(screen.getByRole('button', { name: /iFood/ }));
    expect(screen.queryByText('1002')).not.toBeInTheDocument();
    expect(screen.getByText('1001')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('courierBoard.prefs')).platforms).toEqual(['weper', 'food99', 'keeta']);
  });
});
