import { act, render } from '@testing-library/react';
import {
  describeKitchenTime,
  formatKitchenElapsed,
  kitchenElapsedTone,
} from './kitchenTime';
import { kitchenAttention, remainingItemsLabel, summarizeKitchenItems } from './kitchenCardSummary';
import { kitchenChannelTag, resolveKitchenFulfillment } from './kitchenFulfillment';
import { isWithinKitchenPeriod, kitchenPeriodStart } from './kitchenPeriod';
import { reconcileKitchenOrders } from './kitchenReconcile';
import { kitchenClockListenerCount, useKitchenNow } from '../hooks/useKitchenNow';

const MIN = 60 * 1000;

describe('kitchenTime', () => {
  it('formata o tempo decorrido de forma legível', () => {
    expect(formatKitchenElapsed(20 * 1000)).toBe('Agora');
    expect(formatKitchenElapsed(5 * MIN)).toBe('Há 5 min');
    expect(formatKitchenElapsed(18 * MIN)).toBe('Há 18 min');
    expect(formatKitchenElapsed(80 * MIN)).toBe('Há 1h 20min');
    expect(formatKitchenElapsed(120 * MIN)).toBe('Há 2h');
    expect(formatKitchenElapsed(2 * 24 * 60 * MIN)).toBe('Há 2 dias');
    expect(formatKitchenElapsed((616 * 60 + 27) * MIN)).toBe('Há 25 dias');
  });

  it('usa verde, laranja e vermelho só em Novo e Em Produção', () => {
    const now = Date.now();
    const at = (minutes, status = 'novo') => ({ status, createdAt: new Date(now - minutes * MIN) });
    expect(kitchenElapsedTone(at(5), now)).toBe('ok');
    expect(kitchenElapsedTone(at(16), now)).toBe('warn');
    expect(kitchenElapsedTone(at(20, 'em_producao'), now)).toBe('late');
    expect(kitchenElapsedTone(at(40, 'feito'), now)).toBe('neutral');
  });

  it('para o relógio de pedidos concluídos', () => {
    const now = Date.parse('2026-12-02T15:00:00');
    expect(describeKitchenTime({
      status: 'finalizado',
      createdAt: new Date('2026-12-02T12:00:00'),
      closedAt: new Date('2026-12-02T13:20:00'),
    }, now).text).toBe('Concluído em 1h 20min');
    expect(describeKitchenTime({
      status: 'entregue',
      createdAt: new Date('2026-11-28T09:05:00'),
    }, now).text).toBe('Criado em 28/11 09:05');
  });
});

describe('kitchenCardSummary', () => {
  it('conta linhas restantes e não agrupa itens', () => {
    const items = [{ label: 'a' }, { label: 'a' }, { label: 'b' }];
    expect(summarizeKitchenItems(items)).toEqual({ visible: items.slice(0, 2), remaining: 1 });
    expect(summarizeKitchenItems(items.slice(0, 1)).remaining).toBe(0);
    expect(remainingItemsLabel(0)).toBe('');
    expect(remainingItemsLabel(1)).toBe('+ 1 item');
    expect(remainingItemsLabel(3)).toBe('+ 3 itens');
  });

  it('classifica o indicador de atenção', () => {
    expect(kitchenAttention({ items: [{ extras: [], observation: '' }] })).toBeNull();
    expect(kitchenAttention({ items: [{ extras: [], observation: 'sem alface' }] }).label).toBe('Possui observações');
    expect(kitchenAttention({ notes: 'bem passada', items: [] }).label).toBe('Possui observações');
    expect(kitchenAttention({ items: [{ extras: ['Bacon'], observation: '' }] }).label).toBe('Possui adicionais');
    expect(kitchenAttention({ items: [{ extras: ['Bacon'], observation: 'sem cebola' }] }).label).toBe('Atenção ao preparo');
  });
});

describe('resolveKitchenFulfillment', () => {
  it('usa os dados reais do pedido', () => {
    expect(resolveKitchenFulfillment({ deliveryFulfillment: 'DELIVERY' }, 'delivery')).toBe('entrega');
    expect(resolveKitchenFulfillment({ deliveryFulfillment: 'PICKUP', orderSource: 'DELIVERY' }, 'delivery')).toBe('retirada');
    expect(resolveKitchenFulfillment({ orderSource: 'PICKUP' }, 'delivery')).toBe('retirada');
    expect(resolveKitchenFulfillment({}, 'delivery')).toBeNull();
    expect(resolveKitchenFulfillment({}, 'mesa')).toBe('consumo_local');
    expect(resolveKitchenFulfillment({ tableId: 4 }, 'garcom')).toBe('consumo_local');
    expect(resolveKitchenFulfillment({ tableId: 999 }, 'garcom')).toBeNull();
    expect(resolveKitchenFulfillment({}, 'balcao')).toBeNull();
  });
});

describe('kitchenPeriod', () => {
  const now = Date.parse('2026-12-02T15:00:00');

  it('nunca esconde pedido não concluído', () => {
    const old = { status: 'em_producao', createdAt: new Date('2025-01-01T10:00:00') };
    expect(isWithinKitchenPeriod(old, 'TODAY', now)).toBe(true);
    expect(isWithinKitchenPeriod({ ...old, status: 'feito' }, 'TODAY', now)).toBe(true);
  });

  it('filtra concluídos pelo horário de conclusão', () => {
    const delivered = {
      status: 'entregue',
      createdAt: new Date('2026-12-01T23:00:00'),
      kitchenDispatchedAt: new Date('2026-12-02T00:10:00'),
    };
    expect(isWithinKitchenPeriod(delivered, 'TODAY', now)).toBe(true);
    const yesterday = { ...delivered, kitchenDispatchedAt: new Date('2026-12-01T23:30:00') };
    expect(isWithinKitchenPeriod(yesterday, 'TODAY', now)).toBe(false);
    expect(isWithinKitchenPeriod(yesterday, 'LAST_24H', now)).toBe(true);
    expect(kitchenPeriodStart('LAST_7_DAYS', now)).toBe(now - 7 * 24 * 60 * MIN);
  });
});

describe('reconcileKitchenOrders', () => {
  const raw = (id, name) => ({ id, products: [{ name }] });
  const mapped = (id, name, status = 'novo') => ({ id, status, printAccount: { orders: [raw(id, name)] } });

  it('reaproveita pedidos iguais e troca só os alterados', () => {
    const previous = [mapped(1, 'A'), mapped(2, 'B')];
    const next = [mapped(1, 'A'), mapped(2, 'B', 'feito')];
    const merged = reconcileKitchenOrders(previous, next);
    expect(merged[0]).toBe(previous[0]);
    expect(merged[1]).toBe(next[1]);
  });

  it('devolve a mesma lista quando nada mudou', () => {
    const previous = [mapped(1, 'A')];
    expect(reconcileKitchenOrders(previous, [mapped(1, 'A')])).toBe(previous);
  });
});

describe('useKitchenNow', () => {
  function Probe() {
    useKitchenNow();
    return null;
  }

  it('usa um único relógio para todos os cards e desliga quando ninguém ouve', () => {
    jest.useFakeTimers();
    const spy = jest.spyOn(window, 'setInterval');
    try {
      const { unmount } = render(<><Probe /><Probe /><Probe /></>);
      expect(kitchenClockListenerCount()).toBe(3);
      expect(spy).toHaveBeenCalledTimes(1);
      act(() => { jest.advanceTimersByTime(30000); });
      unmount();
      expect(kitchenClockListenerCount()).toBe(0);
    } finally {
      spy.mockRestore();
      jest.useRealTimers();
    }
  });
});

describe('kitchenChannelTag', () => {
  test('marketplaces aparecem com o próprio nome, não como Balcão', () => {
    expect(kitchenChannelTag('ifood')).toBe('iFood');
    expect(kitchenChannelTag('food99')).toBe('99Food');
    expect(kitchenChannelTag('keeta')).toBe('Keeta');
    expect(kitchenChannelTag('desconhecido')).toBe('Balcão');
  });
});
