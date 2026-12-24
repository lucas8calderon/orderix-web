import axios from 'axios';

export const FOOD99_TEST_NOTICE = 'Integração em desenvolvimento. Esta integração está disponível exclusivamente para testes. Os pedidos recebidos neste ambiente são simulados ou provenientes de uma loja oficial de testes.';

const ACTION_PATH = {
  confirm: 'confirm',
  startPreparation: 'start-preparation',
  ready: 'ready',
  dispatch: 'dispatch',
  conclude: 'conclude',
  cancel: 'cancel',
};

/** "Outro motivo" na lista oficial da 99Food: exige o detalhe escrito. */
export const FOOD99_OTHER_REASON = '1080';

/** Retirada e entrega da loja terminam com avisos diferentes para a 99Food. */
export function food99ConcludeLabel(order) {
  return order?.deliveryMode === 'PICKUP' ? 'Cliente retirou' : 'Pedido entregue';
}

function newIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `food99-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function isFood99Order(order) {
  if (!order) return false;
  if (String(order.origin || '').toUpperCase() === 'FOOD99') return true;
  if (String(order.orderSource || '').toUpperCase() === 'FOOD99') return true;
  const channel = String(order.salesChannel || order.channel || order.orderType || '').toLowerCase();
  return channel === 'food99';
}

export function showFood99Simulator(connection) {
  return connection?.enabled === true && connection?.mode === 'MOCK';
}

export function food99StatusLabel(connection) {
  if (connection?.mode === 'MOCK') return 'Ambiente simulado';
  if (connection?.connectionStatus === 'DISABLED') return 'Desativado';
  if (connection?.connectionStatus === 'NOT_CONFIGURED') return 'Não configurado';
  if (connection?.connectionStatus === 'SANDBOX_CONNECTED') return 'Conectado à loja de teste';
  if (connection?.connectionStatus === 'PRODUCTION_CONNECTED') return 'Conectado';
  return connection?.connectionStatus ? String(connection.connectionStatus) : 'Não configurado';
}

export async function getFood99Connection() {
  const response = await axios.get('/api/connect/food99');
  return response.data;
}

export async function updateFood99Merchant(body) {
  const response = await axios.put('/api/connect/food99/merchant', {
    merchantId: body?.merchantId ?? '',
    merchantName: body?.merchantName ?? '',
    receivingEnabled: body?.receivingEnabled === true,
  });
  return response.data;
}

export async function updateFood99Receiving(enabled) {
  const response = await axios.put('/api/connect/food99/receiving', { enabled: enabled === true });
  return response.data;
}

/** Aceite automático e "a 99Food já imprime": cada opção só muda quando vem no corpo. */
export async function updateFood99Options({ autoConfirm, marketplacePrints } = {}) {
  const body = {};
  if (typeof autoConfirm === 'boolean') body.autoConfirm = autoConfirm;
  if (typeof marketplacePrints === 'boolean') body.marketplacePrints = marketplacePrints;
  const response = await axios.put('/api/connect/food99/receiving', body);
  return response.data;
}

export async function testFood99Connection() {
  const response = await axios.post('/api/connect/food99/test-connection');
  return response.data;
}

/** Página da 99Food em que o dono da loja autoriza a Weper. Só abre endereço da própria 99. */
export async function getFood99AuthorizationUrl() {
  const response = await axios.get('/api/connect/food99/authorization-url');
  const url = String(response.data?.url || '');
  if (!/^https:\/\/([a-z0-9-]+\.)*(99app|99food)\.com\//.test(url)) {
    throw new Error('A 99Food não devolveu a página de autorização.');
  }
  return url;
}

export async function getFood99CancellationReasons(orderId) {
  const response = await axios.get(
    `/api/connect/food99/orders/${encodeURIComponent(orderId)}/cancellation-reasons`,
  );
  return Array.isArray(response.data) ? response.data.filter((reason) => reason && reason.code) : [];
}

export async function postFood99OrderAction(orderId, action, body) {
  const path = ACTION_PATH[action];
  if (!path) {
    throw new Error('Ação indisponível.');
  }
  const payload = action === 'cancel'
    ? { reason: body?.reason || '', reasonText: body?.reasonText || '' }
    : {};
  const response = await axios.post(
    `/api/connect/food99/orders/${encodeURIComponent(orderId)}/${path}`,
    payload,
    { headers: { 'Idempotency-Key': newIdempotencyKey() } },
  );
  return response.data;
}

export async function createSimulatedFood99Order({ admin = false, storeId, payload }) {
  if (admin) {
    if (storeId == null || storeId === '') {
      throw new Error('Selecione o estabelecimento.');
    }
    const response = await axios.post('/api/admin/connect/food99/simulator/orders', {
      ...payload,
      storeId,
    });
    return response.data;
  }
  const body = { ...(payload || {}) };
  delete body.storeId;
  const response = await axios.post('/api/connect/food99/simulator/orders', body);
  return response.data;
}
