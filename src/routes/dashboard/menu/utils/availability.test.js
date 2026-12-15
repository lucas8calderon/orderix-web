import {
  availabilityFormFromApi,
  availabilityPayload,
  MODE_INACTIVE,
  MODE_SCHEDULED,
  validateAvailabilityForm,
  writableAvailability,
} from './availability';

const fridayLunch = {
  mode: 'SCHEDULED',
  outsideBehavior: 'HIDE',
  summary: 'Disponível às sextas-feiras, das 11h às 15h',
  schedule: {
    followStoreHours: false,
    days: [{ weekday: 5, enabled: true, intervals: [{ open: '11:00', close: '15:00' }] }],
  },
};

describe('Cardápio Inteligente: formulário de disponibilidade', () => {
  it('item sem programação abre como Sempre disponível / Herdar', () => {
    expect(availabilityFormFromApi(undefined, 'category').mode).toBe('ALWAYS');
    expect(availabilityFormFromApi(undefined, 'product').mode).toBe('INHERIT');
    expect(availabilityPayload(availabilityFormFromApi(undefined, 'product'), 'product'))
      .toEqual({ mode: 'INHERIT', outsideBehavior: 'HIDE' });
  });

  it('lê e devolve a programação da API', () => {
    const form = availabilityFormFromApi(fridayLunch, 'product');
    expect(form.mode).toBe(MODE_SCHEDULED);
    const payload = availabilityPayload(form, 'product');
    expect(payload.mode).toBe('SCHEDULED');
    expect(payload.schedule.days.find((day) => day.weekday === 5).intervals)
      .toEqual([{ open: '11:00', close: '15:00' }]);
    expect(payload.schedule.days).toHaveLength(7);
  });

  it('indisponível guarda a programação para quando reativar', () => {
    const form = availabilityFormFromApi(fridayLunch, 'product', false);
    expect(form.mode).toBe(MODE_INACTIVE);
    expect(availabilityPayload(form, 'product').mode).toBe('SCHEDULED');
  });

  it('horário da loja mantém o dia ligado e não manda intervalos', () => {
    const api = {
      mode: 'SCHEDULED',
      schedule: { followStoreHours: true, days: [{ weekday: 3, enabled: true, intervals: [] }] },
    };
    const form = availabilityFormFromApi(api, 'category');
    expect(form.days.find((day) => day.weekday === 3).enabled).toBe(true);
    const payload = availabilityPayload(form, 'category');
    expect(payload.schedule.followStoreHours).toBe(true);
    expect(payload.schedule.days.find((day) => day.weekday === 3)).toEqual({ weekday: 3, enabled: true, intervals: [] });
  });

  it('exige ao menos um dia', () => {
    const form = { ...availabilityFormFromApi(undefined, 'product'), mode: MODE_SCHEDULED };
    expect(validateAvailabilityForm(form)).toMatch(/ao menos um dia/);
    expect(validateAvailabilityForm(availabilityFormFromApi(fridayLunch, 'product'))).toBe('');
  });

  it('só envia os campos de escrita', () => {
    expect(writableAvailability(fridayLunch)).toEqual({
      mode: 'SCHEDULED', schedule: fridayLunch.schedule, outsideBehavior: 'HIDE',
    });
    expect(writableAvailability(undefined)).toBeUndefined();
  });
});

describe('Cardápio Inteligente: status e programação semanal', () => {
  const { availabilityBadge, dayScheduleText, shortHour, buildWeeklySchedule } = jest.requireActual('./availability');

  it('traduz a situação calculada no backend', () => {
    expect(availabilityBadge({ isAvailable: true })).toBeNull();
    expect(availabilityBadge({ isAvailable: false }).label).toBe('Inativo');
    expect(availabilityBadge({ active: false }, 'category').label).toBe('Inativa');
    expect(availabilityBadge({ availabilityNow: { status: 'OUT_OF_SCHEDULE', message: 'Disponível hoje a partir das 18h' } }))
      .toEqual({ label: 'Fora do horário', tone: 'info', title: 'Disponível hoje a partir das 18h' });
    expect(availabilityBadge({ availabilityNow: { status: 'SUSPENDED' } }, 'category').label).toBe('Temporariamente suspensa');
    expect(availabilityBadge({ availabilityNow: { status: 'SUSPENDED', inherited: true } }).label).toBe('Categoria suspensa');
    expect(availabilityBadge({ availabilityNow: { status: 'INACTIVE', inherited: true } }).label).toBe('Categoria inativa');
    expect(availabilityBadge({ availabilityNow: { status: 'AVAILABLE', scheduled: true } }).label).toBe('Disponível agora');
  });

  it('escreve os horários do dia', () => {
    expect(shortHour('11:00')).toBe('11h');
    expect(shortHour('07:30')).toBe('7h30');
    const schedule = { followStoreHours: false, days: [{ weekday: 5, enabled: true, intervals: [{ open: '11:00', close: '15:00' }, { open: '18:00', close: '02:00' }] }] };
    expect(dayScheduleText(schedule, 5)).toBe('11h–15h · 18h–2h');
    expect(dayScheduleText(schedule, 6)).toBe('');
    expect(dayScheduleText({ followStoreHours: true, days: [{ weekday: 6, enabled: true, intervals: [] }] }, 6)).toBe('Horário da loja');
  });

  it('lista categorias e produtos programados ou suspensos', () => {
    const rows = buildWeeklySchedule(
      [{ id: 1, name: 'Pratos', availability: { mode: 'SCHEDULED', schedule: { days: [] } } }, { id: 2, name: 'Bebidas' }],
      [
        { id: 5, name: 'Pudim', categoryId: 2, availability: { mode: 'INHERIT', suspensionMode: 'MANUAL' } },
        { id: 6, name: 'Arroz', categoryId: 1 },
      ]
    );
    expect(rows.map((row) => row.key)).toEqual(['category-1', 'product-5']);
    expect(rows[0].inheritedProducts).toBe(1);
    expect(rows[1].schedule).toBeNull();
  });
});
