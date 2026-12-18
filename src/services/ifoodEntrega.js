import axios from 'axios';

const BASE = '/api/connect/ifood/shipping';

function idempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ifood-entrega-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** Statuses em que ainda há entregador iFood cuidando do pedido. */
export const ACTIVE_SHIPPING = ['REQUESTING', 'REQUESTED', 'ASSIGNED', 'IN_TRANSIT', 'CANCELLATION_REQUESTED'];

export function isShippingActive(shipping) {
  return Boolean(shipping) && ACTIVE_SHIPPING.includes(shipping.status);
}

export async function fetchIfoodEntregaAvailability() {
  const response = await axios.get(`${BASE}/availability`);
  return response.data?.enabled === true;
}

export async function fetchOrderShipping(orderId) {
  const response = await axios.get(`${BASE}/orders/${orderId}`);
  return response.status === 204 ? null : response.data || null;
}

export async function quoteOrderShipping(orderId) {
  const response = await axios.post(`${BASE}/orders/${orderId}/quote`);
  return response.data;
}

export async function requestOrderShipping(orderId, { quoteId, preparationMinutes, cardBrand }) {
  const response = await axios.post(`${BASE}/orders/${orderId}/request`, {
    quoteId,
    preparationMinutes: preparationMinutes == null ? null : Number(preparationMinutes),
    cardBrand: cardBrand || null,
  }, { headers: { 'Idempotency-Key': idempotencyKey() } });
  return response.data;
}

export async function fetchShippingCancellationReasons(orderId) {
  const response = await axios.get(`${BASE}/orders/${orderId}/cancellation-reasons`);
  return Array.isArray(response.data) ? response.data : [];
}

export async function cancelOrderShipping(orderId, code, reason) {
  const response = await axios.post(`${BASE}/orders/${orderId}/cancel`, { code, reason },
    { headers: { 'Idempotency-Key': idempotencyKey() } });
  return response.data;
}

export async function answerShippingAddressChange(orderId, accept) {
  const response = await axios.post(`${BASE}/orders/${orderId}/address-change`, { accept: accept === true });
  return response.data;
}

export function shippingErrorMessage(error, fallback) {
  const message = error?.response?.data?.message;
  if (typeof message === 'string' && message.trim()) return message.trim();
  return fallback;
}

/** Endereço novo que o cliente pediu, a partir do metadata do evento. */
export function describeAddressChange(details) {
  if (!details) return '';
  try {
    const data = typeof details === 'string' ? JSON.parse(details) : details;
    const parts = [data.streetName, data.streetNumber, data.complement, data.neighborhood, data.city]
      .filter((part) => typeof part === 'string' && part.trim());
    return parts.join(', ');
  } catch (error) {
    return '';
  }
}
