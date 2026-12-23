import {
  addIsoDays,
  addIsoMonths,
  cartScheduleLead,
  formatLeadTime,
  isMixedCart,
  leadTimeFields,
  leadTimeMinutes,
  longDateLabel,
  monthGrid,
  orderSchedule,
  scheduleBucket,
  scheduleItemsParam,
  scheduleLateMinutes,
} from './orderSchedule';

// 14:00 em São Paulo gravado em UTC, como a API devolve.
const order = { scheduledFor: '2026-12-26T17:00:00', scheduleTimeZone: 'America/Sao_Paulo' };

describe('orderSchedule', () => {
  it('mostra a data combinada no fuso da loja', () => {
    expect(orderSchedule(order)).toMatchObject({ date: '26/12/2026', time: '14:00', isoDate: '2026-12-26' });
    expect(orderSchedule({ ...order, scheduleTimeZone: 'America/Manaus' }).time).toBe('13:00');
    expect(orderSchedule({})).toBeNull();
    expect(longDateLabel('2026-12-26')).toBe('Sábado, 26 de dezembro de 2026');
  });

  it('separa imediato, hoje e próximos pelo dia da loja', () => {
    // 23:30 de 25/12 em São Paulo já é 26/12 em UTC.
    expect(scheduleBucket(order, Date.parse('2026-12-26T02:30:00Z'))).toBe('UPCOMING');
    expect(scheduleBucket(order, Date.parse('2026-12-26T03:30:00Z'))).toBe('TODAY');
    expect(scheduleBucket(order, Date.parse('2026-12-28T12:00:00Z'))).toBe('TODAY');
    expect(scheduleBucket({})).toBe('IMMEDIATE');
  });

  it('só conta atraso depois do horário combinado', () => {
    expect(scheduleLateMinutes(order, Date.parse('2026-12-26T16:59:00Z'))).toBe(0);
    expect(scheduleLateMinutes(order, Date.parse('2026-12-26T17:25:00Z'))).toBe(25);
  });

  it('formata e converte prazos', () => {
    expect([90, 1440, 2880, 4320].map(formatLeadTime)).toEqual(['1h30', '24h', '48h', '3 dias']);
    expect(formatLeadTime(null)).toBe('');
    expect(leadTimeFields(4320)).toEqual({ value: '3', unit: 'days' });
    expect(leadTimeFields(2880)).toEqual({ value: '48', unit: 'hours' });
    expect(leadTimeMinutes('2', 'days')).toBe(2880);
    expect(leadTimeMinutes('', 'days')).toBeNull();
    expect(leadTimeMinutes('1.5', 'hours')).toBeNull();
  });

  it('usa o maior prazo do carrinho e detecta mistura', () => {
    const products = new Map([['1', { scheduleLeadMinutes: 1440 }], ['2', { scheduleLeadMinutes: 4320 }], ['3', {}]]);
    expect(cartScheduleLead([{ productId: 1 }, { productId: 2 }, { productId: 3 }], products)).toBe(4320);
    expect(cartScheduleLead([{ productId: 3 }], products)).toBeNull();
    expect(isMixedCart([{ productId: 1 }, { productId: 3 }], products)).toBe(true);
    expect(isMixedCart([{ productId: 1 }, { productId: 2 }], products)).toBe(false);
    expect(scheduleItemsParam([
      { productId: 1, variationId: 9, quantity: 2 }, { productId: 1, quantity: 3 }, { productId: 3, quantity: 1 },
    ])).toBe('1:5,3:1');
  });

  it('monta a grade do mês', () => {
    const weeks = monthGrid('2026-12-15');
    expect(weeks[0][0]).toBe('2026-11-29');
    expect(weeks[weeks.length - 1][6]).toBe('2027-01-02');
    expect(addIsoDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addIsoMonths('2026-12-31', 2)).toBe('2027-02-01');
  });
});
