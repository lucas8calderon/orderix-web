import axios from 'axios';

export const KEETA_TEST_NOTICE = 'Integração em desenvolvimento. Esta integração está disponível exclusivamente para testes. Os pedidos recebidos neste ambiente são simulados ou provenientes de uma loja oficial de testes.';

export const KEETA_SIMULATOR_SCENARIOS = [
  { id: 'CREATED', label: 'Novo pedido' },
  { id: 'DUPLICATE_EVENT', label: 'Evento duplicado' },
  { id: 'OUT_OF_ORDER', label: 'Eventos fora de ordem' },
  { id: 'API_UNAVAILABLE', label: 'API indisponível' },
  { id: 'MULTIPLE', label: 'Múltiplos eventos' },
  { id: 'ALREADY_CANCELLED', label: 'Pedido já cancelado' },
];

export const KEETA_LOGISTICS_STEPS = [
  { id: 'PICKUP_ONGOING', label: 'Coleta em andamento' },
  { id: 'RIDER_ARRIVED_AT_STORE', label: 'Entregador chegou na loja' },
  { id: 'ORDER_COLLECTED', label: 'Pedido coletado' },
  { id: 'DELIVERED', label: 'Entregue' },
  { id: 'CONCLUDED', label: 'Concluído' },
  { id: 'CONFIRMED', label: 'Confirmado' },
  { id: 'READY_FOR_PICKUP', label: 'Pronto para coleta' },
  { id: 'CANCELLED', label: 'Cancelado' },
];

export const KEETA_PROVISIONAL_LABELS = [
  'atribuído (provisório)',
  'a caminho do cliente (provisório)',
  'falha logística (provisório)',
  'reatribuição (provisório)',
];

const ACTION_PATH = {
  confirm: 'confirm',
  startPreparation: 'start-preparation',
  ready: 'ready',
  dispatch: 'dispatch',
  cancel: 'cancel',
};

const SCENARIO_IDS = new Set(KEETA_SIMULATOR_SCENARIOS.map((item) => item.id));

function newIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `keeta-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function isKeetaOrder(order) {
  if (!order) return false;
  if (String(order.origin || '').toUpperCase() === 'KEETA') return true;
  if (String(order.orderSource || '').toUpperCase() === 'KEETA') return true;
  const channel = String(order.salesChannel || order.channel || order.orderType || '').toLowerCase();
  return channel === 'keeta';
}

export function showKeetaSimulator(connection) {
  return connection?.enabled === true && connection?.mode === 'MOCK';
}

export function keetaStatusLabel(connection) {
  if (connection?.mode === 'MOCK') return 'Ambiente simulado';
  if (connection?.connectionStatus === 'DISABLED') return 'Desativado';
  if (connection?.connectionStatus === 'NOT_CONFIGURED') return 'Não configurado';
  return connection?.connectionStatus ? String(connection.connectionStatus) : 'Não configurado';
}

export function awaitingKeetaPickup(order) {
  const status = String(order?.externalStatus || '').toUpperCase();
  return status === 'READY_FOR_PICKUP' || status === 'PICKUP_ONGOING';
}

export function countOrdersByChannel(orders) {
  const channels = ['WEPER', 'IFOOD', 'FOOD99', 'KEETA'];
  const real = Object.fromEntries(channels.map((id) => [id, 0]));
  const simulated = Object.fromEntries(channels.map((id) => [id, 0]));
  (Array.isArray(orders) ? orders : []).forEach((order) => {
    const origin = String(order?.origin || 'WEPER').toUpperCase();
    if (real[origin] == null) return;
    if (order?.simulated === true) simulated[origin] += 1;
    else real[origin] += 1;
  });
  return { real, simulated };
}

function positiveNumber(value, fallback) {
  const number = Number(String(value ?? '').replace(',', '.'));
  if (!Number.isFinite(number) || number <= 0) return fallback;
  return number;
}

function moneyNumber(value) {
  const number = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(number) ? number : 0;
}

export function buildKeetaSimulatorPayload(form) {
  const fulfillment = form?.fulfillment;
  const delivery = fulfillment === 'PICKUP'
    ? { orderType: 'TAKEOUT', deliveredBy: 'MERCHANT' }
    : fulfillment === 'MERCHANT'
      ? { orderType: 'DELIVERY', deliveredBy: 'MERCHANT' }
      : { orderType: 'DELIVERY', deliveredBy: 'MARKETPLACE' };
  const scenario = SCENARIO_IDS.has(form?.scenario) ? form.scenario : 'CREATED';
  const items = form?.useFixture ? [] : (form?.items || []).map((item) => ({
    name: String(item?.name || '').trim(),
    quantity: positiveNumber(item?.quantity, 1),
    unitPrice: moneyNumber(item?.unitPrice),
    observations: String(item?.observations || '').trim(),
    options: (item?.options || []).map((option) => ({
      name: String(option?.name || '').trim(),
      quantity: positiveNumber(option?.quantity, 1),
      price: moneyNumber(option?.price),
    })).filter((option) => option.name),
  })).filter((item) => item.name);
  const payload = {
    customerName: String(form?.customerName || '').trim(),
    items,
    orderType: delivery.orderType,
    deliveredBy: delivery.deliveredBy,
    paymentType: form?.paymentType === 'OFFLINE' ? 'OFFLINE' : 'ONLINE',
    paymentMethod: String(form?.paymentMethod || '').trim(),
    scheduled: form?.scheduled === true,
    notes: String(form?.notes || '').trim(),
    scenario,
  };
  if (form?.discount != null && String(form.discount).trim() !== '') {
    payload.discount = moneyNumber(form.discount);
  }
  if (form?.deliveryFee != null && String(form.deliveryFee).trim() !== '') {
    payload.deliveryFee = moneyNumber(form.deliveryFee);
  }
  return payload;
}

export async function getKeetaConnection() {
  const response = await axios.get('/api/connect/keeta');
  return response.data;
}

export async function updateKeetaMerchant(body) {
  const response = await axios.put('/api/connect/keeta/merchant', {
    merchantId: body?.merchantId ?? '',
    merchantName: body?.merchantName ?? '',
    receivingEnabled: body?.receivingEnabled === true,
  });
  return response.data;
}

export async function updateKeetaReceiving(enabled) {
  const response = await axios.put('/api/connect/keeta/receiving', { enabled: enabled === true });
  return response.data;
}

export async function testKeetaConnection() {
  const response = await axios.post('/api/connect/keeta/test-connection');
  return response.data;
}

export async function listKeetaEvents() {
  const response = await axios.get('/api/connect/keeta/events');
  return Array.isArray(response.data) ? response.data : [];
}

export async function postKeetaOrderAction(orderId, action, body) {
  const path = ACTION_PATH[action];
  if (!path) {
    throw new Error('Ação indisponível.');
  }
  const payload = action === 'cancel'
    ? { reason: body?.reason || '', reasonText: body?.reasonText || '' }
    : {};
  const response = await axios.post(
    `/api/connect/keeta/orders/${encodeURIComponent(orderId)}/${path}`,
    payload,
    { headers: { 'Idempotency-Key': newIdempotencyKey() } },
  );
  return response.data;
}

export async function createSimulatedKeetaOrder({ admin = false, storeId, payload }) {
  if (admin) {
    if (storeId == null || storeId === '') {
      throw new Error('Selecione o estabelecimento.');
    }
    const response = await axios.post('/api/admin/connect/keeta/simulator/orders', {
      ...payload,
      storeId,
    });
    return response.data;
  }
  const body = { ...(payload || {}) };
  delete body.storeId;
  const response = await axios.post('/api/connect/keeta/simulator/orders', body);
  return response.data;
}

export async function postKeetaLogisticsStep({ orderId, eventType }) {
  const response = await axios.post('/api/connect/keeta/simulator/logistics', { orderId, eventType });
  return response.data;
}

export async function startKeetaLogisticsSequence(orderId) {
  const response = await axios.post('/api/connect/keeta/simulator/logistics/sequence', { orderId });
  return response.data;
}

export async function stopKeetaLogisticsSequence(orderId) {
  const response = await axios.post('/api/connect/keeta/simulator/logistics/sequence/stop', { orderId });
  return response.data;
}
