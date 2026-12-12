import axios from 'axios';
import { API_BASE_URL } from '../../../../services/apiConfig';

export function listDeliveryOrders() {
  return axios.get(`${API_BASE_URL}/delivery/orders`);
}

export function confirmManualPix(orderId) {
  return axios.post(`${API_BASE_URL}/delivery/orders/${orderId}/manual-pix/confirm`);
}

/** Encerra o pedido já pago: entrega concluída ou retirada feita. O backend fecha a venda. */
export function finishDeliveryOrder(orderId) {
  return axios.patch(`${API_BASE_URL}/delivery/orders/${orderId}/status`, {
    trackingStatus: 'DELIVERED',
  });
}
