import { parseApiDateTime } from '../services/apiDateTime';
import { isScheduledOrder } from '../services/orderSchedule';

/** Relógio da comanda e do KDS: sempre America/Sao_Paulo, independente do fuso do navegador. */
export function receiptClockParts(date) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
}

export function receiptClock(date) {
  const part = (type) => receiptClockParts(date).find((item) => item.type === type)?.value || '';
  if (!part('hour') || !part('minute')) return '';
  return `${part('hour')}:${part('minute')}`;
}

function forecastMinutes(value) {
  const minutes = Number(value);
  if (!Number.isFinite(minutes)) return null;
  const whole = Math.trunc(minutes);
  if (whole < 1 || whole > 240) return null;
  return whole;
}

/** Mínimo e máximo gravados no pedido têm prioridade sobre a configuração atual da loja. */
function forecastWindow(order, options) {
  const savedMin = forecastMinutes(order?.slaMinMinutes);
  const savedMax = forecastMinutes(order?.slaMaxMinutes);
  if (savedMax != null && (savedMin == null || savedMin <= savedMax)) {
    return { min: savedMin ?? savedMax, max: savedMax };
  }
  const storeMin = forecastMinutes(options?.estimateMin);
  const storeMax = forecastMinutes(options?.estimateMax);
  if (storeMax != null && (storeMin == null || storeMin <= storeMax)) {
    return { min: storeMin ?? storeMax, max: storeMax };
  }
  return null;
}

/** Mesma regra da comanda: só pedido de entrega recebe a previsão. */
function isDeliveryOrder(order) {
  const explicit = String(order?.deliveryFulfillment || '').trim().toUpperCase();
  if (explicit === 'DELIVERY') return true;
  if (explicit === 'PICKUP') return false;
  return String(order?.orderSource || '').trim().toUpperCase() === 'DELIVERY';
}

/**
 * "20:08 - 20:38" quando mínimo e máximo diferem.
 * Com um único limite, só o horário do pedido somado a esse limite.
 * Vazio quando não há entrega ou máximo válido.
 */
export function deliveryForecastClock(order, options) {
  // Encomenda tem data combinada; previsão em minutos a partir do pedido estaria errada.
  if (isScheduledOrder(order)) return '';
  if (!isDeliveryOrder(order)) return '';
  const window = forecastWindow(order, options);
  const start = parseApiDateTime(order?.slaStartedAt) || parseApiDateTime(order?.createdAt);
  if (!window || !start) return '';
  const from = receiptClock(new Date(start.getTime() + window.min * 60000));
  const to = receiptClock(new Date(start.getTime() + window.max * 60000));
  if (!to) return '';
  if (window.min === window.max || !from || from === to) return to;
  return `${from} - ${to}`;
}

/** "Entrega prevista 20:08 - 20:38", ou vazio. */
export function deliveryForecastText(order, options) {
  const clock = deliveryForecastClock(order, options);
  return clock ? `Entrega prevista ${clock}` : '';
}
