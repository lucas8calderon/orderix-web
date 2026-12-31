import axios from 'axios';
import { API_BASE_URL } from './apiConfig';
import { newIdempotencyKey } from './deliveryRouteApi';

const STORE_URL = `${API_BASE_URL}/stores/me/cross-selling`;

export const MAX_ITEMS_OPTIONS = [4, 6, 8];

export const getCrossSelling = () => axios.get(STORE_URL).then((response) => response.data);

export const updateCrossSelling = (settings) => axios.put(STORE_URL, settings).then((response) => response.data);

/** `params` é o mesmo do dashboard: { period } ou { period, from, to }. */
export const getCrossSellingResults = (params, signal) => (
  axios.get(`${STORE_URL}/results`, { params, signal }).then((response) => response.data)
);

/** Métrica é complemento: falha de rede nunca atrapalha a compra. */
export function sendRecommendationEvents(slug, sessionId, events) {
  if (!slug || !events.length) return Promise.resolve();
  return Promise.resolve()
    .then(() => axios.post(
      `${API_BASE_URL}/api/public/delivery/${encodeURIComponent(slug)}/recommendation-events`,
      { sessionId, events }
    ))
    .catch(() => {});
}

const sessionKey = (slug) => `weper.delivery.recommendation.${slug}`;

/** Código sorteado por compra, sem ligação com o cliente. Vale do primeiro item até o pedido ser enviado. */
export function recommendationSession(slug) {
  try {
    const current = window.localStorage.getItem(sessionKey(slug));
    if (current) return current;
    const created = newIdempotencyKey();
    window.localStorage.setItem(sessionKey(slug), created);
    return created;
  } catch {
    return newIdempotencyKey();
  }
}

export function endRecommendationSession(slug) {
  try {
    window.localStorage.removeItem(sessionKey(slug));
  } catch {
    // Sem armazenamento, cada leitura já sorteia um código novo.
  }
}
