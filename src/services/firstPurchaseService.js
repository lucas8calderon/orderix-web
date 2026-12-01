import axios from 'axios';
import { API_BASE_URL } from './apiConfig';
import { getDeliveryCustomerToken } from './deliveryCustomerSession';

/* Weper Primeira Compra. O backend decide elegibilidade e valores; aqui só transportamos. */

const ADMIN_URL = `${API_BASE_URL}/stores/me/marketing/first-purchase`;

function customerHeaders() {
  const token = getDeliveryCustomerToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const deliveryUrl = (slug) => `${API_BASE_URL}/api/public/delivery/${encodeURIComponent(slug)}/marketing`;

export const getFirstPurchaseCampaign = () => axios.get(ADMIN_URL);
export const saveFirstPurchaseCampaign = (payload) => axios.put(ADMIN_URL, payload);
export const activateFirstPurchaseCampaign = () => axios.post(`${ADMIN_URL}/activate`);
export const pauseFirstPurchaseCampaign = () => axios.post(`${ADMIN_URL}/pause`);
export const getFirstPurchaseDashboard = ({ from, to } = {}) => axios.get(`${ADMIN_URL}/dashboard`, { params: { from, to } });
export const getFirstPurchaseRedemptions = ({ page = 0, size = 20 } = {}) => axios.get(`${ADMIN_URL}/redemptions`, { params: { page, size } });

export const getFirstPurchaseOffer = (slug) => axios.get(`${deliveryUrl(slug)}/first-purchase`);
export const getFirstPurchaseEligibility = (slug) => axios.get(`${deliveryUrl(slug)}/first-purchase/eligibility`, { headers: customerHeaders() });
export const previewFirstPurchase = (slug, payload) => axios.post(`${deliveryUrl(slug)}/first-purchase/preview`, payload, { headers: customerHeaders() });

const SESSION_KEY = 'weper.marketing.session';
const SOURCE_KEY = 'weper.marketing.source';

/** Identificador anônimo da visita (só para deduplicar métricas; nunca concede benefício). */
export function marketingSessionId() {
  try {
    let id = window.sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = (window.crypto?.randomUUID?.() || `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`).replace(/[^A-Za-z0-9-]/g, '');
      window.sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch (error) {
    return null;
  }
}

/** Guarda utm_source/medium da URL para atribuição. O parâmetro não dá desconto: só o backend decide. */
export function captureCampaignSource(search = typeof window !== 'undefined' ? window.location.search : '') {
  try {
    const params = new URLSearchParams(search);
    const source = params.get('utm_source');
    if (source) {
      window.sessionStorage.setItem(SOURCE_KEY, JSON.stringify({ source, medium: params.get('utm_medium') || null }));
    }
    const raw = window.sessionStorage.getItem(SOURCE_KEY);
    return raw ? JSON.parse(raw) : { source: null, medium: null };
  } catch (error) {
    return { source: null, medium: null };
  }
}

const sentEvents = new Set();

/** Evento do funil, no máximo uma vez por sessão e tipo neste navegador (o backend deduplica de novo). */
export function trackFirstPurchaseEvent(slug, eventType) {
  const key = `${slug}:${eventType}`;
  if (!slug || sentEvents.has(key)) return Promise.resolve();
  sentEvents.add(key);
  const { source, medium } = captureCampaignSource();
  return Promise.resolve()
    .then(() => axios.post(`${deliveryUrl(slug)}/events`, { eventType, sessionId: marketingSessionId(), source, medium }, { headers: customerHeaders() }))
    .catch(() => {});
}
