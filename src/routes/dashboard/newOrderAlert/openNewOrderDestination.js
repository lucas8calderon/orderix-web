import { canAccessRoute, PATHS } from '../../../services/accessControl';

export const SHOW_OPEN_ORDERS_EVENT = 'weper-show-open-orders';
export const FOCUS_NEW_ORDER_EVENT = 'weper-focus-new-order';

let pendingServiceTab = null;
let pendingKitchenFocusId = null;

export function requestOpenOrders(tab = 'counter') {
  pendingServiceTab = tab === 'orders' ? 'orders' : 'counter';
  window.dispatchEvent(new CustomEvent(SHOW_OPEN_ORDERS_EVENT));
}

export function takeOpenOrdersRequest() {
  const tab = pendingServiceTab;
  pendingServiceTab = null;
  return tab;
}

export function queueKitchenFocus(orderId) {
  pendingKitchenFocusId = orderId == null || orderId === '' ? null : String(orderId);
  window.dispatchEvent(new CustomEvent(FOCUS_NEW_ORDER_EVENT, {
    detail: { orderId: pendingKitchenFocusId },
  }));
}

export function peekKitchenFocusId() {
  return pendingKitchenFocusId;
}

export function clearKitchenFocusId(orderId) {
  if (pendingKitchenFocusId == null) return;
  if (orderId == null || String(orderId) === pendingKitchenFocusId) {
    pendingKitchenFocusId = null;
  }
}

export function openNewOrderDestination({ pathname, user, newestOrderId, navigate, externalOrder = false }) {
  const path = pathname || '';
  const onKitchen = path === PATHS.APP_COZINHA || path.startsWith(`${PATHS.APP_COZINHA}/`);
  if (!externalOrder && onKitchen) {
    queueKitchenFocus(newestOrderId);
    return 'kitchen-focus';
  }
  // Pedido de marketplace precisa ser confirmado antes de entrar na cozinha.
  if (externalOrder && canAccessRoute(user, PATHS.APP_ATENDIMENTO)) {
    if (typeof navigate === 'function') {
      navigate(PATHS.APP_ATENDIMENTO);
    }
    requestOpenOrders('orders');
    return 'connect-orders';
  }
  if (canAccessRoute(user, PATHS.APP_COZINHA)) {
    queueKitchenFocus(newestOrderId);
    if (typeof navigate === 'function') {
      navigate(PATHS.APP_COZINHA);
    }
    return 'kitchen';
  }
  if (canAccessRoute(user, PATHS.APP_ATENDIMENTO)) {
    if (typeof navigate === 'function') {
      navigate(PATHS.APP_ATENDIMENTO);
    }
    requestOpenOrders();
    return 'open-orders';
  }
  return 'stay';
}
