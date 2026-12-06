import axios from 'axios';
import { API_BASE_URL } from '../../../services/apiConfig';

export const KDS_CARD_DISPLAY_MODES = {
  COMPACT: 'COMPACT',
  DETAILED: 'DETAILED',
};

export function getKitchenOrders({ period } = {}) {
  return axios.get(`${API_BASE_URL}/kitchen/orders`, {
    params: period ? { period } : undefined,
  });
}

export function updateKitchenOrderStatus(orderId, kitchenStatus) {
  return axios.patch(`${API_BASE_URL}/kitchen/orders/${orderId}/status`, {
    kitchenStatus,
  });
}

export function cancelKitchenOrder(orderId, reason) {
  return axios.post(`${API_BASE_URL}/kitchen/orders/${orderId}/cancel`, { reason });
}

/** Modo inválido ou ausente cai no compacto. */
export function normalizeKdsCardDisplayMode(value) {
  return String(value || '').toUpperCase() === KDS_CARD_DISPLAY_MODES.DETAILED
    ? KDS_CARD_DISPLAY_MODES.DETAILED
    : KDS_CARD_DISPLAY_MODES.COMPACT;
}

export function readSlaPrefs(data = {}) {
  return {
    monitoring: data.slaMonitoringEnabled !== false,
    border: data.slaBorderEnabled !== false,
    sound: data.slaSoundEnabled === true,
    prioritize: data.slaPrioritizeEnabled === true,
    pulse: data.slaOverdueAnimationEnabled === true,
  };
}

export async function getKitchenSettings() {
  const response = await axios.get(`${API_BASE_URL}/kitchen/settings`);
  return {
    cardDisplayMode: normalizeKdsCardDisplayMode(response.data?.cardDisplayMode),
    sla: readSlaPrefs(response.data),
  };
}

export async function updateKitchenSettings({ cardDisplayMode }) {
  const response = await axios.put(`${API_BASE_URL}/kitchen/settings`, {
    cardDisplayMode: normalizeKdsCardDisplayMode(cardDisplayMode),
  });
  return { cardDisplayMode: normalizeKdsCardDisplayMode(response.data?.cardDisplayMode) };
}
