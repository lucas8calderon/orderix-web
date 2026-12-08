import { formatApiTime, parseApiDateTime } from './apiDateTime';

test('horário UTC sem fuso vira o relógio de São Paulo', () => {
  expect(formatApiTime('2026-12-06T01:46:00')).toBe('22:46');
  expect(formatApiTime('2026-12-06T01:46:00.123456')).toBe('22:46');
});

test('instante que já traz fuso não é deslocado de novo', () => {
  expect(formatApiTime('2026-12-05T22:46:00-03:00')).toBe('22:46');
  expect(formatApiTime('2026-12-06T01:46:00Z')).toBe('22:46');
});

test('lista Jackson também é UTC', () => {
  expect(formatApiTime([2026, 12, 6, 1, 46, 0])).toBe('22:46');
});

test('valor vazio não vira data', () => {
  expect(parseApiDateTime(null)).toBeNull();
  expect(parseApiDateTime('')).toBeNull();
  expect(formatApiTime('')).toBe('');
});
