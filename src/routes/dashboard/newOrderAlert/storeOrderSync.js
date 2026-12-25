export const CONNECT_ORDERS_RELOAD_EVENT = 'weper:connect-orders-reload';
export const ORDER_UPDATED_EVENT = 'weper:order-updated';

// EXTERNAL_ORDER_DISPUTE: negociação do iFood aberta ou resolvida; o painel precisa mostrar na hora.
const RELOAD_TYPES = new Set(['ORDER_CREATED', 'EXTERNAL_ORDER_RECEIVED', 'EXTERNAL_ORDER_DISPUTE']);

export function syncEventsNeedReload(events) {
  return Array.isArray(events) && events.some((event) => RELOAD_TYPES.has(event?.type));
}

/** Avisa quais pedidos mudaram, para quem acompanha um pedido específico (ex.: entregador iFood). */
export function publishOrderUpdates(events) {
  if (typeof window === 'undefined' || !Array.isArray(events)) return;
  const ids = [...new Set(events
    .filter((event) => event?.type === 'ORDER_UPDATED')
    .map((event) => String(event.entityId)))];
  if (ids.length) window.dispatchEvent(new CustomEvent(ORDER_UPDATED_EVENT, { detail: ids }));
}

export function subscribeOrderUpdate(orderId, listener) {
  if (typeof window === 'undefined') return () => {};
  const handler = (event) => {
    if (event.detail?.includes(String(orderId))) listener();
  };
  window.addEventListener(ORDER_UPDATED_EVENT, handler);
  return () => window.removeEventListener(ORDER_UPDATED_EVENT, handler);
}

export function publishConnectOrdersReload() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(CONNECT_ORDERS_RELOAD_EVENT));
}

export function subscribeConnectOrdersReload(listener) {
  if (typeof window === 'undefined') return () => {};
  const handler = () => listener();
  window.addEventListener(CONNECT_ORDERS_RELOAD_EVENT, handler);
  return () => window.removeEventListener(CONNECT_ORDERS_RELOAD_EVENT, handler);
}
