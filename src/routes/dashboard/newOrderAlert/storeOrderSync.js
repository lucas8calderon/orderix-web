export const CONNECT_ORDERS_RELOAD_EVENT = 'weper:connect-orders-reload';

// EXTERNAL_ORDER_DISPUTE: negociação do iFood aberta ou resolvida; o painel precisa mostrar na hora.
const RELOAD_TYPES = new Set(['ORDER_CREATED', 'EXTERNAL_ORDER_RECEIVED', 'EXTERNAL_ORDER_DISPUTE']);

export function syncEventsNeedReload(events) {
  return Array.isArray(events) && events.some((event) => RELOAD_TYPES.has(event?.type));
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
