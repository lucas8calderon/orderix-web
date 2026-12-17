import { parseApiDateTime } from '../../../../services/apiDateTime';
import { resolveSalesChannel } from '../../../../services/salesChannel';
import { normalizeSearch } from './catalogView';

export function isOpenCounterOrder(order) {
  const status = String(order?.status || 'ACTIVE').toUpperCase();
  if (status === 'CLOSED') return false;
  if (status !== 'CANCELLED') return true;
  const cancelledAt = parseApiDateTime(order?.cancelledAt);
  if (!cancelledAt) return true;
  return Date.now() - cancelledAt.getTime() < 24 * 60 * 60 * 1000;
}

/** A lista do balcão na API traz também entrega e retirada, que têm a aba Delivery. */
export function isDeliveryChannelOrder(order) {
  return resolveSalesChannel(order) === 'delivery';
}

export function isActiveCounterSale(order) {
  const status = String(order?.status || 'ACTIVE').toUpperCase();
  return status !== 'CLOSED' && status !== 'CANCELLED';
}

function recencyMillis(order) {
  const date = parseApiDateTime(order?.createdAt);
  return date ? date.getTime() : null;
}

/** Mais novo no topo. Empate de createdAt (ou data ausente) desempata pelo id maior. */
export function compareCounterOrdersNewestFirst(left, right) {
  const leftTime = recencyMillis(left);
  const rightTime = recencyMillis(right);
  if (leftTime !== rightTime) {
    if (leftTime == null) return 1;
    if (rightTime == null) return -1;
    return rightTime - leftTime;
  }
  const leftId = Number(left?.id);
  const rightId = Number(right?.id);
  const safeLeft = Number.isFinite(leftId) ? leftId : Number.NEGATIVE_INFINITY;
  const safeRight = Number.isFinite(rightId) ? rightId : Number.NEGATIVE_INFINITY;
  return safeRight - safeLeft;
}

export function sortCounterOrdersNewestFirst(orders) {
  return [...(Array.isArray(orders) ? orders : [])].sort(compareCounterOrdersNewestFirst);
}

export function counterOrderMatches(order, query) {
  const needle = normalizeSearch(query).replace(/^#/, '');
  if (!needle) return true;
  const name = normalizeSearch(order?.customerName);
  // A busca segue o número que aparece no card: a contagem do dia, ou o id nos pedidos sem ela.
  const number = normalizeSearch(order?.displayCode || order?.id);
  return name.includes(needle) || number.includes(needle);
}

export function elapsedLabel(value, now = Date.now()) {
  if (!value) return '';
  const date = parseApiDateTime(value);
  if (!date) return '';
  const minutes = Math.max(0, Math.floor((now - date.getTime()) / 60000));
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  return `${Math.floor(hours / 24)} d`;
}

export function counterStatusLabel(order) {
  const status = String(order?.status || 'ACTIVE').toUpperCase();
  if (status === 'CANCELLED') return { label: 'Cancelado', tone: 'danger' };
  if (status === 'CLOSED') return { label: 'Finalizado', tone: 'neutral' };
  if (status === 'HELD') return { label: 'Aguardando pagamento', tone: 'warning' };
  return { label: 'Em aberto', tone: 'info' };
}

const SETTLED_PAYMENT_STATUSES = new Set(['APPROVED', 'PAID', 'PAID_EXTERNALLY']);

/** Pedido de balcão finalizado: o fechamento da conta é a cobrança. */
export function isClosedCounterOrder(order) {
  return String(order?.status || '').toUpperCase() === 'CLOSED';
}

export function isCounterOrderPaid(order) {
  if (isClosedCounterOrder(order)) return true;
  return SETTLED_PAYMENT_STATUSES.has(String(order?.paymentStatus || '').toUpperCase());
}

function startOfToday(now) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return today;
}

/**
 * Finalizado desde a abertura do caixa (sem caixa aberto, desde o começo do dia).
 * Sem data de fechamento, vale a data de criação.
 */
export function isClosedCounterOrderSince(order, since, now = Date.now()) {
  if (!isClosedCounterOrder(order)) return false;
  const start = parseApiDateTime(since) || startOfToday(now);
  const closedAt = parseApiDateTime(order?.closedAt) || parseApiDateTime(order?.createdAt);
  return Boolean(closedAt) && closedAt.getTime() >= start.getTime();
}

export function counterPaymentLabel(order) {
  if (isCounterOrderPaid(order)) return { label: 'Pago', tone: 'success' };
  return { label: 'Não pago', tone: 'warning' };
}

export function matchesCounterPaymentFilter(order, paymentFilter) {
  if (paymentFilter !== 'paid' && paymentFilter !== 'unpaid') return true;
  const paid = isCounterOrderPaid(order);
  return paymentFilter === 'paid' ? paid : !paid;
}
