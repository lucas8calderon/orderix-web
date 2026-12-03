import axios from 'axios';

export const NEW_ORDER_POLL_MS = 8000;

/**
 * Pull dos eventos da loja (mesmo contrato do Android), limitado à loja do JWT.
 * O ping do STOMP em /ws/sync (services/storeSyncSocket) só avisa que há algo
 * novo; os eventos vêm daqui.
 */
export async function fetchStoreSyncStatus() {
  const response = await axios.get('/stores/me/sync-status');
  return response.data;
}

export async function fetchStoreSyncSince(after, etag) {
  const response = await axios.get('/stores/me/sync', {
    params: { after },
    headers: etag ? { 'If-None-Match': etag } : undefined,
    validateStatus: (status) => status === 200 || status === 304,
  });
  return {
    status: response.status,
    data: response.status === 304 ? null : response.data,
    etag: response.headers?.etag || null,
  };
}
