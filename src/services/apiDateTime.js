import { STORE_HOURS_TIMEZONE } from './storeHoursService';

/**
 * A API manda LocalDateTime sem fuso. Em produção a JVM grava UTC; sem o Z
 * o navegador lia 01:46 como hora local e o pedido das 22:46 aparecia de madrugada.
 */
export function parseApiDateTime(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (Array.isArray(value)) {
    const [year, month = 1, day = 1, hour = 0, minute = 0, second = 0, nanos = 0] = value;
    if (!Number.isFinite(Number(year))) return null;
    return new Date(Date.UTC(
      year,
      month - 1,
      day,
      hour,
      minute,
      second,
      Math.floor(Number(nanos) / 1e6),
    ));
  }
  const raw = String(value).trim();
  let iso = raw.includes('T') ? raw : raw.replace(' ', 'T');
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(iso) && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(iso)) {
    iso = `${iso}Z`;
  }
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatApiDateTime(value, options = {}) {
  const date = parseApiDateTime(value);
  if (!date) return '';
  return date.toLocaleString('pt-BR', {
    ...options,
    timeZone: options.timeZone || STORE_HOURS_TIMEZONE,
  });
}

export function formatApiTime(value) {
  return formatApiDateTime(value, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}
