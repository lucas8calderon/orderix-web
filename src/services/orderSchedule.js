import axios from 'axios';
import { API_BASE_URL } from './apiConfig';
import { formatApiDateTime, parseApiDateTime } from './apiDateTime';
import { STORE_HOURS_TIMEZONE } from './storeHoursService';

/** Encomendas e agendamentos do delivery próprio. O backend decide datas e capacidade; aqui só se exibe. */
export const SCHEDULING_MODES = {
  READY_ONLY: 'READY_ONLY',
  SCHEDULED_ONLY: 'SCHEDULED_ONLY',
  MIXED: 'MIXED',
};

export const MADE_TO_ORDER_NOTICE = 'Este produto é preparado sob encomenda. Você poderá selecionar a data e o horário de entrega ou retirada ao finalizar seu pedido.';
export const MIXED_CART_NOTICE = 'Seu carrinho contém produtos sob encomenda. Todos os itens serão preparados para a data e o horário selecionados.';

const HOUR = 60;
const DAY = 24 * HOUR;
const MINUTE_MS = 60 * 1000;

/** 2880 → "48h"; 4320 → "3 dias"; 90 → "1h30". */
export function formatLeadTime(minutes) {
  const value = Number(minutes);
  if (!Number.isFinite(value) || value <= 0) return '';
  if (value % DAY === 0 && value >= 3 * DAY) return `${value / DAY} dias`;
  const hours = Math.floor(value / HOUR);
  const rest = value % HOUR;
  if (!hours) return `${rest} min`;
  return rest ? `${hours}h${String(rest).padStart(2, '0')}` : `${hours}h`;
}

/** Prazo em minutos ↔ campo com número e unidade. */
export function leadTimeFields(minutes) {
  const value = Number(minutes);
  if (!Number.isFinite(value) || value <= 0) return { value: '', unit: 'hours' };
  if (value % DAY === 0 && value >= 3 * DAY) return { value: String(value / DAY), unit: 'days' };
  return { value: String(Math.round(value / HOUR)), unit: 'hours' };
}

export function leadTimeMinutes(value, unit) {
  const number = Number(value);
  if (value === '' || !Number.isInteger(number) || number < 1) return null;
  return number * (unit === 'days' ? DAY : HOUR);
}

function capitalize(text) {
  return text ? text.charAt(0).toLocaleUpperCase('pt-BR') + text.slice(1) : '';
}

/** Data de calendário (yyyy-MM-dd), sem fuso: meio-dia UTC nunca muda de dia. */
function calendarDate(iso) {
  return new Date(`${iso}T12:00:00Z`);
}

export function formatIsoDate(iso, options) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return '';
  return calendarDate(iso).toLocaleDateString('pt-BR', { ...options, timeZone: 'UTC' });
}

/** "Sábado, 26 de dezembro de 2026". */
export function longDateLabel(iso) {
  return capitalize(formatIsoDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
}

export function addIsoDays(iso, days) {
  const date = calendarDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** 0 = domingo. */
export function isoWeekday(iso) {
  return calendarDate(iso).getUTCDay();
}

/** Semanas (dom→sáb) do mês de `iso`, com as datas vizinhas que completam a grade. */
export function monthGrid(iso) {
  const first = `${iso.slice(0, 7)}-01`;
  let day = addIsoDays(first, -isoWeekday(first));
  const weeks = [];
  do {
    const start = day;
    weeks.push(Array.from({ length: 7 }, (_, index) => addIsoDays(start, index)));
    day = addIsoDays(day, 7);
  } while (day.slice(0, 7) === iso.slice(0, 7));
  return weeks;
}

export function addIsoMonths(iso, months) {
  const date = calendarDate(`${iso.slice(0, 7)}-01`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}

export function isScheduledOrder(order) {
  return Boolean(order?.scheduledFor);
}

/** Data e horário combinados no fuso da loja. Nulo em pedido imediato. */
export function orderSchedule(order) {
  const moment = parseApiDateTime(order?.scheduledFor);
  if (!moment) return null;
  const timeZone = order.scheduleTimeZone || STORE_HOURS_TIMEZONE;
  const date = formatApiDateTime(moment, { timeZone, day: '2-digit', month: '2-digit', year: 'numeric' });
  const time = formatApiDateTime(moment, { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const [day, month, year] = date.split('/');
  return { date, time, isoDate: `${year}-${month}-${day}`, at: moment.getTime() };
}

/** Data de hoje no fuso, para separar "Hoje" de "Próximos". */
export function isoToday(timeZone, now = Date.now()) {
  const [day, month, year] = new Date(now).toLocaleDateString('pt-BR', {
    timeZone: timeZone || STORE_HOURS_TIMEZONE, day: '2-digit', month: '2-digit', year: 'numeric',
  }).split('/');
  return `${year}-${month}-${day}`;
}

/** IMMEDIATE, TODAY (inclui data vencida ainda em aberto) ou UPCOMING. */
export function scheduleBucket(order, now = Date.now()) {
  const schedule = orderSchedule(order);
  if (!schedule) return 'IMMEDIATE';
  return schedule.isoDate <= isoToday(order.scheduleTimeZone, now) ? 'TODAY' : 'UPCOMING';
}

/** Minutos de atraso em relação ao combinado; 0 enquanto está no prazo. */
export function scheduleLateMinutes(order, now = Date.now()) {
  const schedule = orderSchedule(order);
  return schedule ? Math.max(0, Math.floor((now - schedule.at) / MINUTE_MS)) : 0;
}

// ---- Loja -------------------------------------------------------------------

export function getOrderScheduling() {
  return axios.get(`${API_BASE_URL}/stores/me/order-scheduling`).then((response) => response.data);
}

export function updateOrderScheduling(settings) {
  return axios.put(`${API_BASE_URL}/stores/me/order-scheduling`, settings).then((response) => {
    window.dispatchEvent(new CustomEvent(SCHEDULING_CHANGED, { detail: response.data?.mode }));
    return response.data;
  });
}

export const SCHEDULING_CHANGED = 'weper:order-scheduling-changed';

export function getScheduledOrders(from, to) {
  return axios.get(`${API_BASE_URL}/scheduled-orders`, { params: { from, to } }).then((response) => response.data);
}

// ---- Cardápio público -------------------------------------------------------

/** Quantidade por produto, somando variações, no formato da API ("12:2,15:100"). */
export function scheduleItemsParam(items) {
  const totals = new Map();
  (items || []).forEach((item) => {
    totals.set(item.productId, (totals.get(item.productId) || 0) + Number(item.quantity || 0));
  });
  return [...totals].map(([id, quantity]) => `${id}:${quantity}`).join(',');
}

export function getScheduleAvailability(slug, fulfillment, items) {
  return axios.get(`${API_BASE_URL}/api/public/delivery/${encodeURIComponent(slug)}/schedule`, {
    params: { fulfillment, items: scheduleItemsParam(items) },
  }).then((response) => response.data);
}

/** Prazo que o carrinho exige agora, a partir do catálogo. Nulo = pronta entrega. */
export function cartScheduleLead(items, productsById) {
  const leads = (items || [])
    .map((item) => productsById.get(String(item.productId))?.scheduleLeadMinutes)
    .filter((minutes) => minutes != null);
  return leads.length ? Math.max(...leads) : null;
}

/** Há item de pronta entrega junto com item sob encomenda. */
export function isMixedCart(items, productsById) {
  const made = (items || []).filter((item) => productsById.get(String(item.productId))?.scheduleLeadMinutes != null).length;
  return made > 0 && made < (items || []).length;
}
