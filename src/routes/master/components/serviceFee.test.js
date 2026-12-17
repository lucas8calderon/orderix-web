import { fillDays, formatWhen, periodRange, splitStatus, todayInBrasilia } from './serviceFee';

describe('taxas de serviço', () => {
  it('usa o dia de Brasília', () => {
    expect(todayInBrasilia(new Date('2026-12-12T02:30:00Z'))).toBe('2026-12-11');
  });

  it('calcula os períodos, inclusive na virada do ano', () => {
    expect(periodRange('today', '2026-12-12')).toEqual({ from: '2026-12-12', to: '2026-12-12' });
    expect(periodRange('7d', '2026-12-03')).toEqual({ from: '2026-11-27', to: '2026-12-03' });
    expect(periodRange('30d', '2026-12-30')).toEqual({ from: '2026-12-01', to: '2026-12-30' });
    expect(periodRange('month', '2026-12-12')).toEqual({ from: '2026-12-01', to: '2026-12-12' });
    expect(periodRange('lastMonth', '2027-01-15')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });

  it('só chama de confirmado depois de um pagamento com a taxa', () => {
    expect(splitStatus({ splitStatus: 'READY', splitProven: false }).label).toContain('sem pagamento confirmado');
    expect(splitStatus({ splitStatus: 'READY', splitProven: true }).label).toBe('Confirmado');
    expect(splitStatus({ splitStatus: 'OAUTH_EXPIRED', splitProven: true }).label).toBe('Conexão vencida');
    expect(splitStatus({ splitStatus: 'RECONNECT_REQUIRED', splitProven: true }).label).toBe('Reconectar no aplicativo atual');
  });

  it('mostra os dias sem receita', () => {
    expect(fillDays([{ date: '2026-12-02', orders: 2, revenue: 1 }], '2026-12-01', '2026-12-03')).toEqual([
      { date: '2026-12-01', orders: 0, revenue: 0 },
      { date: '2026-12-02', orders: 2, revenue: 1 },
      { date: '2026-12-03', orders: 0, revenue: 0 },
    ]);
    expect(formatWhen('2026-12-02T14:05:33')).toBe('02/12/2026 14:05');
  });
});
