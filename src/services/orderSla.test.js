import {
  calculateOrderSla,
  collectNewSlaAlerts,
  formatSlaMinutes,
  getOrderSlaSeverity,
  orderNow,
  rememberServerDate,
  resetOrderClockOffset,
  resolveSlaColumnOrder,
  seedSlaAlerts,
  slaConclusionLabel,
  slaConsumedLabel,
  slaFlagLabel,
  slaHeadlineMinutes,
  slaRemainingLabel,
  slaWindowLabel,
  sortOrdersBySla,
} from './orderSla';

const START = Date.parse('2026-12-06T21:00:00Z');
const MAX = 60;

function at(minutes) {
  return START + minutes * 60000;
}

function order(elapsedMinutes, extra = {}) {
  return {
    id: extra.id || 8,
    orderStatus: 'ACTIVE',
    status: 'em_producao',
    fulfillment: 'entrega',
    slaStartedAt: new Date(START),
    slaDeadlineAt: new Date(at(MAX)),
    slaMinMinutes: 20,
    slaMaxMinutes: MAX,
    ...extra,
  };
}

describe('criticidade do prazo', () => {
  it('classifica pelos cortes exatos do percentual', () => {
    expect(getOrderSlaSeverity(0)).toBe('NORMAL');
    expect(getOrderSlaSeverity(49)).toBe('NORMAL');
    expect(getOrderSlaSeverity(49.999)).toBe('NORMAL');
    expect(getOrderSlaSeverity(50)).toBe('ATTENTION');
    expect(getOrderSlaSeverity(69.999)).toBe('ATTENTION');
    expect(getOrderSlaSeverity(70)).toBe('PRIORITY');
    expect(getOrderSlaSeverity(84.999)).toBe('PRIORITY');
    expect(getOrderSlaSeverity(85)).toBe('CRITICAL');
    expect(getOrderSlaSeverity(89.999)).toBe('CRITICAL');
    expect(getOrderSlaSeverity(90)).toBe('NEAR_DEADLINE');
    expect(getOrderSlaSeverity(99.999)).toBe('NEAR_DEADLINE');
    expect(getOrderSlaSeverity(100)).toBe('OVERDUE');
    expect(getOrderSlaSeverity(130)).toBe('OVERDUE');
  });

  it('um prazo de 60 minutos segue o exemplo da loja', () => {
    const fresh = calculateOrderSla(order(), at(0));
    expect(fresh.severity).toBe('NORMAL');
    expect(slaRemainingLabel(fresh)).toBe('60 min restantes');

    const attention = calculateOrderSla(order(), at(30));
    expect(attention.consumed).toBe(50);
    expect(attention.severity).toBe('ATTENTION');
    expect(slaRemainingLabel(attention)).toBe('30 min restantes');
    expect(slaHeadlineMinutes(attention)).toBe('30 min');
    expect(slaConsumedLabel(attention)).toBe('50% do prazo consumido');
    expect(slaWindowLabel(attention)).toBe('20-60 min');

    const priority = calculateOrderSla(order(), at(42));
    expect(priority.severity).toBe('PRIORITY');

    const critical = calculateOrderSla(order(), at(51));
    expect(critical.severity).toBe('CRITICAL');
    expect(slaRemainingLabel(critical)).toBe('9 min restantes');
    expect(slaHeadlineMinutes(critical)).toBe('9 min');

    const near = calculateOrderSla(order(), at(54));
    expect(near.severity).toBe('NEAR_DEADLINE');
    expect(slaRemainingLabel(near)).toBe('6 min restantes');

    const reached = calculateOrderSla(order(), at(60));
    expect(reached.severity).toBe('OVERDUE');
    expect(reached.progress).toBe(100);
    expect(slaFlagLabel(reached)).toBe('Prazo atingido');

    const late = calculateOrderSla(order(), at(68));
    expect(late.severity).toBe('OVERDUE');
    expect(late.progress).toBe(100);
    expect(slaFlagLabel(late)).toBe('Atrasado');
    expect(slaRemainingLabel(late)).toBe('+8 min');
    expect(slaHeadlineMinutes(late)).toBe('+8 min');
  });

  it('o tempo mínimo não muda a criticidade', () => {
    const early = calculateOrderSla(order(), at(10));
    expect(early.severity).toBe('NORMAL');
    expect(early.minMinutes).toBe(20);
  });

  it('49% ainda está dentro do prazo', () => {
    const sla = calculateOrderSla(order(), START + 0.49 * 60 * 60000);
    expect(sla.consumed).toBeCloseTo(49, 5);
    expect(sla.severity).toBe('NORMAL');
  });
});

describe('encerramento do contador', () => {
  it('concluído dentro do prazo e exatamente no limite', () => {
    const onTime = calculateOrderSla(order(0, {
      orderStatus: 'CLOSED',
      status: 'finalizado',
      closedAt: new Date(at(52)),
    }), at(200));
    expect(onTime.completed).toBe(true);
    expect(onTime.onTime).toBe(true);
    expect(slaFlagLabel(onTime)).toBe('Dentro do prazo');
    expect(slaConclusionLabel(onTime)).toBe('Concluído em 52 min');

    const exact = calculateOrderSla(order(0, {
      orderStatus: 'CLOSED',
      status: 'finalizado',
      closedAt: new Date(at(60)),
    }), at(200));
    expect(exact.onTime).toBe(true);
    expect(exact.overdueMs).toBe(0);
  });

  it('concluído depois do limite mostra o atraso e não continua contando', () => {
    const late = calculateOrderSla(order(0, {
      orderStatus: 'CLOSED',
      status: 'finalizado',
      closedAt: new Date(at(68)),
    }), at(400));
    expect(late.completed).toBe(true);
    expect(late.onTime).toBe(false);
    expect(slaFlagLabel(late)).toBe('Concluído com atraso');
    expect(slaConclusionLabel(late)).toBe('8 min de atraso');
    expect(late.overdueMs).toBe(8 * 60000);
  });

  it('entrega em rota continua; retirada concluída encerra', () => {
    const enRoute = calculateOrderSla(order(0, {
      status: 'entregue',
      fulfillment: 'entrega',
      kitchenDispatchedAt: new Date(at(40)),
    }), at(45));
    expect(enRoute.completed).toBe(false);
    expect(enRoute.remainingMs).toBe(15 * 60000);

    const picked = calculateOrderSla(order(0, {
      status: 'entregue',
      fulfillment: 'retirada',
      orderStatus: 'CLOSED',
      closedAt: new Date(at(40)),
    }), at(90));
    expect(picked.completed).toBe(true);
    expect(picked.onTime).toBe(true);
  });

  it('cancelado, sem prazo e prazo inválido não aparecem', () => {
    expect(calculateOrderSla(order(0, { orderStatus: 'CANCELLED', status: 'CANCELLED' }), at(80)).visible).toBe(false);
    expect(calculateOrderSla({ id: 1, orderStatus: 'ACTIVE' }, at(10)).visible).toBe(false);
    expect(calculateOrderSla(order(0, { slaMaxMinutes: 0 }), at(10)).visible).toBe(false);
    expect(calculateOrderSla(order(0, { slaMinMinutes: 90, slaMaxMinutes: 20 }), at(10)).visible).toBe(false);
    expect(calculateOrderSla(order(0, { slaDeadlineAt: new Date(START) }), at(10)).visible).toBe(false);
  });

  it('troca de status não reinicia o prazo já copiado', () => {
    const received = calculateOrderSla(order(0, { status: 'novo' }), at(10));
    const cooking = calculateOrderSla(order(0, { status: 'em_producao', slaMaxMinutes: 60 }), at(30));
    expect(cooking.startedAt).toBe(received.startedAt);
    expect(cooking.deadlineAt).toBe(received.deadlineAt);
    expect(cooking.remainingMs).toBe(30 * 60000);
    expect(cooking.maxMinutes).toBe(60);
  });
});

describe('alertas e ordenação', () => {
  it('não alerta o que já estava crítico ao abrir, nem pedido concluído', () => {
    const late = order(54, { id: 1 });
    const seen = seedSlaAlerts([late], at(54));
    expect(collectNewSlaAlerts([late], at(55), seen)).toEqual([]);
    const crossed = order(54, { id: 2 });
    expect(collectNewSlaAlerts([late, crossed], at(54), seen)).toEqual([2]);
    const done = order(0, {
      id: 3,
      orderStatus: 'CLOSED',
      status: 'finalizado',
      closedAt: new Date(at(70)),
    });
    expect(collectNewSlaAlerts([done], at(80), new Set())).toEqual([]);
  });

  it('ordena por criticidade e, no empate, pelo limite mais próximo', () => {
    const now = at(54);
    const window = (id, elapsed, max) => ({
      id,
      orderStatus: 'ACTIVE',
      status: 'em_producao',
      fulfillment: 'entrega',
      slaStartedAt: new Date(now - elapsed * 60000),
      slaDeadlineAt: new Date(now - elapsed * 60000 + max * 60000),
      slaMinMinutes: 0,
      slaMaxMinutes: max,
    });
    const normal = window(1, 0, 60);
    const attention = window(2, 30, 60);
    const sooner = window(4, 54, 60);
    const laterNear = window(5, 90, 100);
    const overdue = window(3, 68, 60);
    const sorted = sortOrdersBySla([normal, laterNear, attention, sooner, overdue], now);
    expect(sorted.map((item) => item.id)).toEqual([3, 4, 5, 2, 1]);
  });

  it('o arraste congela a ordem e não reordena no meio do gesto', () => {
    const frozen = [order(0, { id: 1 }), order(68, { id: 2 })];
    const moved = resolveSlaColumnOrder(
      [order(68, { id: 2 }), order(0, { id: 1 })],
      at(68),
      { prioritize: true, dragging: true, frozen },
    );
    expect(moved).toBe(frozen);
    expect(resolveSlaColumnOrder(frozen, at(68), { prioritize: false, dragging: false })).toBeNull();
  });

  it('o relógio do servidor corrige o relógio local', () => {
    resetOrderClockOffset();
    const local = at(0);
    jest.spyOn(Date, 'now').mockReturnValue(local);
    rememberServerDate(new Date(local + 3 * 60000).toUTCString());
    expect(orderNow(local)).toBe(local + 3 * 60000);
    expect(formatSlaMinutes(orderNow(local) - local)).toBe('3 min');
    jest.restoreAllMocks();
    resetOrderClockOffset();
  });
});
