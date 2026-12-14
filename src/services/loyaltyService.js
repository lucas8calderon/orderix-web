import axios from 'axios';
import { API_BASE_URL } from './apiConfig';
import { getDeliveryCustomerToken } from './deliveryCustomerSession';

/* Weper Fideliza. O backend decide selos, brindes e preços; aqui só transportamos. */

const ADMIN_URL = `${API_BASE_URL}/stores/me/loyalty`;

function customerHeaders() {
  const token = getDeliveryCustomerToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function deliveryUrl(slug) {
  return `${API_BASE_URL}/api/public/delivery/${encodeURIComponent(slug)}/loyalty`;
}

// ---------------------------------------------------------------- painel da loja

export function getLoyaltyProgram() {
  return axios.get(`${ADMIN_URL}/program`);
}

export function updateLoyaltyProgram(payload) {
  return axios.put(`${ADMIN_URL}/program`, payload);
}

export function getLoyaltyProducts() {
  return axios.get(`${ADMIN_URL}/products`);
}

export function updateLoyaltyProducts(productIds) {
  return axios.put(`${ADMIN_URL}/products`, { productIds });
}

export function getLoyaltyDashboard({ from, to } = {}) {
  return axios.get(`${ADMIN_URL}/dashboard`, { params: { from, to } });
}

export function getLoyaltyCustomers({ search, filter, sort = 'STAMPS_DESC', page = 0, size = 20 } = {}) {
  return axios.get(`${ADMIN_URL}/customers`, {
    params: {
      search: search || undefined,
      filter: filter || undefined,
      sort: sort || undefined,
      page,
      size,
    },
  });
}

export function getLoyaltyCustomerHistory(customerId) {
  return axios.get(`${ADMIN_URL}/customers/${encodeURIComponent(customerId)}/history`);
}

export function getLoyaltyRewards({ status, page = 0, size = 20 } = {}) {
  return axios.get(`${ADMIN_URL}/rewards`, { params: { status: status || undefined, page, size } });
}

export function revokeLoyaltyReward(rewardId, reason) {
  return axios.post(`${ADMIN_URL}/rewards/${encodeURIComponent(rewardId)}/revoke`, { reason });
}

// ---------------------------------------------------------------- delivery

export function getDeliveryLoyaltyProgram(slug) {
  return axios.get(`${deliveryUrl(slug)}/program`);
}

export function getDeliveryLoyaltyProgress(slug) {
  return axios.get(`${deliveryUrl(slug)}/me`, { headers: customerHeaders() });
}

export function getDeliveryLoyaltyEligibleProducts(slug) {
  return axios.get(`${deliveryUrl(slug)}/eligible-products`);
}

/** claimKey é gerado uma vez por tentativa: repetir a chamada devolve o mesmo brinde. */
export function claimDeliveryLoyaltyReward(slug, { productId, claimKey }) {
  return axios.post(`${deliveryUrl(slug)}/me/rewards/claim`, { productId, claimKey }, { headers: customerHeaders() });
}

export function getDeliveryLoyaltyAccount() {
  return axios.get(`${API_BASE_URL}/api/public/delivery/account/loyalty`, { headers: customerHeaders() });
}

export function newClaimKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `claim-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
