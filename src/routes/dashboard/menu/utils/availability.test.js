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
