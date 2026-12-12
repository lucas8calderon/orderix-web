import axios from 'axios';
import { API_BASE_URL } from '../../../../services/apiConfig';

export function listDeliveryOrders() {
  return axios.get(`${API_BASE_URL}/delivery/orders`);
}

export function confirmManualPix(orderId) {
  return axios.post(`${API_BASE_URL}/delivery/orders/${orderId}/manual-pix/confirm`);
}

/** Cancela o pedido online que nunca foi pago. Ele não entra no faturamento. */
export function discardUnpaidOrder(orderId) {
  return axios.post(`${API_BASE_URL}/kitchen/orders/${orderId}/cancel`, {
    reason: 'Pagamento online não confirmado',
  });
}

/** Encerra o pedido já pago: entrega concluída ou retirada feita. O backend fecha a venda. */
export function finishDeliveryOrder(orderId) {
  return axios.patch(`${API_BASE_URL}/delivery/orders/${orderId}/status`, {
    trackingStatus: 'DELIVERED',
  });
}
