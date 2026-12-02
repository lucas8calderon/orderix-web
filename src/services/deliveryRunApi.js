import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

function idempotencyHeaders(idempotencyKey) {
  return idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined;
}

/** Painel: link do entregador para a via motoboy. `enabled=false` = segue o QR da rota. */
export function ensureDeliveryRunLink(orderId) {
  return axios.post(`${API_BASE_URL}/delivery/orders/${orderId}/delivery-run-link`);
}

/** Painel: troca o link (o anterior deixa de abrir). */
export function regenerateDeliveryRunLink(orderId) {
  return axios.post(`${API_BASE_URL}/delivery/orders/${orderId}/delivery-run-link/regenerate`);
}

// Página pública do entregador. O token só vai no caminho da API da própria Weper.
export function getDeliveryRun(token) {
  return axios.get(`${API_BASE_URL}/api/public/delivery-runs/${encodeURIComponent(token)}`);
}

export function startDeliveryRun(token, idempotencyKey) {
  return axios.post(
    `${API_BASE_URL}/api/public/delivery-runs/${encodeURIComponent(token)}/start`,
    {},
    idempotencyHeaders(idempotencyKey),
  );
}

export function completeDeliveryRun(token, idempotencyKey) {
  return axios.post(
    `${API_BASE_URL}/api/public/delivery-runs/${encodeURIComponent(token)}/complete`,
    {},
    idempotencyHeaders(idempotencyKey),
  );
}

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/;

export function isDeliveryRunToken(value) {
  return TOKEN_SHAPE.test(String(value || ''));
}

/** Só /entrega/{token}, sem usuário, query nem fragmento (o QR não carrega outro destino). */
export function isSafeDeliveryRunUrl(value) {
  try {
    const url = new URL(value, 'https://www.weper.com.br');
    if (url.username || url.password || url.search || url.hash) return false;
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
    const match = url.pathname.match(/^\/entrega\/([^/]+)$/);
    return Boolean(match) && isDeliveryRunToken(match[1]);
  } catch {
    return false;
  }
}
