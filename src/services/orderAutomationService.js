import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

/** Configurações → Automação de pedidos. Loja sem configuração = tudo desligado. */
export const DEFAULT_ORDER_AUTOMATION = Object.freeze({
  autoAcceptOrders: false,
  deliveryQrEnabled: false,
  deliveryCompletionEnabled: false,
});

export function normalizeOrderAutomation(data) {
  const qr = Boolean(data?.deliveryQrEnabled);
  return {
    autoAcceptOrders: Boolean(data?.autoAcceptOrders),
    deliveryQrEnabled: qr,
    // A confirmação de entrega usa o link do QR: sem QR, não há confirmação.
    deliveryCompletionEnabled: qr && Boolean(data?.deliveryCompletionEnabled),
  };
}

export async function getOrderAutomation() {
  const response = await axios.get(`${API_BASE_URL}/stores/me/order-automation`);
  return normalizeOrderAutomation(response?.data);
}

export async function updateOrderAutomation(settings) {
  const payload = normalizeOrderAutomation(settings);
  const response = await axios.put(`${API_BASE_URL}/stores/me/order-automation`, payload);
  return normalizeOrderAutomation(response?.data);
}

export function getOrderStatusHistory(orderId) {
  return axios.get(`${API_BASE_URL}/delivery/orders/${orderId}/status-history`);
}

/**
 * Etapas do fluxo com as escolhas atuais, para a prévia das configurações.
 * `tone`: production (laranja), route (azul), done (verde) ou neutral.
 */
export function automationFlowSteps(settings) {
  const value = normalizeOrderAutomation(settings);
  return [
    { id: 'received', label: 'Pedido recebido', tone: 'neutral', by: 'Cliente' },
    {
      id: 'production',
      label: value.autoAcceptOrders ? 'Em produção' : 'Aceite manual',
      tone: 'production',
      by: value.autoAcceptOrders ? 'Automático' : 'Equipe',
      automatic: value.autoAcceptOrders,
    },
    {
      id: 'route',
      label: value.deliveryQrEnabled ? 'Em rota via QR' : 'Em rota pelo painel',
      tone: 'route',
      by: value.deliveryQrEnabled ? 'Entregador' : 'Equipe',
      automatic: false,
    },
    {
      id: 'done',
      label: value.deliveryCompletionEnabled ? 'Entregue pelo entregador' : 'Entregue manualmente',
      tone: 'done',
      by: value.deliveryCompletionEnabled ? 'Entregador' : 'Equipe',
      automatic: false,
    },
  ];
}
