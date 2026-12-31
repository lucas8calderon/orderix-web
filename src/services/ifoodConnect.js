import axios from 'axios';

export const TEST_ENVIRONMENT_NOTICE = 'Ambiente de testes. Esta integração está em desenvolvimento. Os pedidos deste ambiente são simulados ou de uma loja oficial de teste.';

export const IFOOD_ORDER_ACTIONS = ['confirm', 'startPreparation', 'ready', 'dispatch', 'conclude', 'cancel'];

export const IFOOD_ACTION_LABELS = {
  confirm: 'Confirmar pedido',
  startPreparation: 'Iniciar preparo',
  ready: 'Marcar pronto',
  dispatch: 'Despachar',
  cancel: 'Cancelar pedido',
};

export const IFOOD_SIMULATOR_SCENARIOS = [
  { id: 'PLACED', label: 'Novo pedido' },
  { id: 'DUPLICATE_EVENT', label: 'Evento duplicado' },
  { id: 'OUT_OF_ORDER', label: 'Eventos fora de ordem' },
  { id: 'API_UNAVAILABLE', label: 'API indisponível' },
  { id: 'MULTIPLE', label: 'Múltiplos eventos' },
  { id: 'ALREADY_CANCELLED', label: 'Pedido já cancelado' },
  { id: 'DISPUTE', label: 'Cliente pede cancelamento (negociação)' },
];

const ACTION_PATH = {
  confirm: 'confirm',
  startPreparation: 'start-preparation',
  ready: 'ready',
  dispatch: 'dispatch',
  cancel: 'cancel',
};

const SCENARIO_IDS = new Set(IFOOD_SIMULATOR_SCENARIOS.map((item) => item.id));

export function newIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ifood-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function normalizeOrigin(value) {
  const upper = String(value || 'ALL').trim().toUpperCase();
  if (upper === 'WEPER' || upper === 'IFOOD' || upper === 'FOOD99' || upper === 'KEETA' || upper === 'ALL') return upper;
  return 'ALL';
}

export function unwrapOrderList(data) {
  return Array.isArray(data) ? data : [];
}

export function isIfoodOrder(order) {
  if (!order) return false;
  if (String(order.origin || '').toUpperCase() === 'IFOOD') return true;
  if (String(order.orderSource || '').toUpperCase() === 'IFOOD') return true;
  const channel = String(order.salesChannel || order.channel || order.orderType || '').toLowerCase();
  return channel === 'ifood';
}

export function showSimulatedBadge(order) {
  return order?.simulated === true;
}

export function showIfoodSimulator(connection) {
  return connection?.enabled === true && connection?.mode === 'MOCK';
}

export function orderHasAction(order, action) {
  return Array.isArray(order?.availableActions) && order.availableActions.includes(action);
}

export function visibleOrderActions(order) {
  return IFOOD_ORDER_ACTIONS.filter((action) => orderHasAction(order, action));
}

export function actionOutcome(response) {
  const status = response?.externalSyncStatus;
  if (status === 'SYNCED') return 'synced';
  if (status === 'FAILED') return 'failed';
  if (status === 'PENDING' || status === 'AWAITING_CONFIRMATION') return 'pending';
  return 'unknown';
}

export function syncFeedback(response) {
  const outcome = actionOutcome(response);
  if (outcome === 'synced') {
    return { outcome, severity: 'success', label: 'Sincronizado' };
  }
  if (outcome === 'failed') {
    return { outcome, severity: 'error', label: 'Falha na sincronização' };
  }
  if (outcome === 'pending') {
    return { outcome, severity: 'info', label: 'Pendente de sincronização' };
  }
  return { outcome, severity: 'warning', label: 'Ação não confirmada' };
}

const CONNECTION_STATUS_LABELS = {
  NOT_CONFIGURED: 'Não configurado',
  DISABLED: 'Desativado',
  SIMULATED: 'Ambiente simulado',
  AWAITING_AUTHORIZATION: 'Aguardando autorização',
  SANDBOX_CONNECTED: 'Conectado ao sandbox',
  PRODUCTION_CONNECTED: 'Conectado ao iFood',
  CONNECTION_FAILED: 'Falha de conexão',
  AWAITING_HOMOLOGATION: 'Aguardando homologação',
  // Valor antigo do modo simulado, antes da V115.
  CONNECTED: 'Ambiente simulado',
};

export function connectionStatusLabel(status) {
  return CONNECTION_STATUS_LABELS[status] || (status ? String(status) : 'Não configurado');
}

export function environmentLabel(environment) {
  if (environment === 'PRODUCTION') return 'iFood (pedidos reais)';
  return environment === 'SANDBOX' ? 'Loja de teste do iFood (sandbox)' : 'Simulador da Weper';
}

export function paymentSituationLabel(order) {
  const label = String(order?.paymentLabel || '').trim();
  if (label) return label;
  if (order?.paymentSituation === 'PAID_ONLINE') return 'Pago online';
  if (order?.paymentSituation === 'PAY_ON_DELIVERY') return 'Pagamento na entrega';
  return '';
}

export function deliveryModeLabel(order) {
  const label = String(order?.deliveryLabel || '').trim();
  if (label) return label;
  if (order?.deliveryMode === 'PLATFORM') return 'Entrega pela plataforma';
  if (order?.deliveryMode === 'MERCHANT') return 'Entrega da loja';
  if (order?.deliveryMode === 'PICKUP') return 'Retirada';
  return '';
}

export function orderStatusLabel(status) {
  const labels = {
    PLACED: 'Novo pedido',
    CONFIRMED: 'Confirmado',
    PREPARING: 'Em preparo',
    READY: 'Pronto',
    DISPATCHED: 'Despachado',
    CANCELLED: 'Cancelado',
    CONCLUDED: 'Concluído',
    // Situação do pedido na Weper.
    HELD: 'Aguardando pagamento',
    ACTIVE: 'Em andamento',
    CLOSED: 'Concluído',
    // Situação informada pela plataforma.
    CREATED: 'Novo pedido',
    SEPARATION_STARTED: 'Em preparo',
    READY_TO_PICKUP: 'Pronto',
    READY_FOR_PICKUP: 'Pronto',
    CANCELLATION_REQUESTED: 'Cancelamento solicitado',
    CANCELLATION_REQUEST_FAILED: 'Cancelamento recusado',
  };
  const key = String(status || '').trim();
  if (!key) return '';
  return labels[key] || key;
}

export function connectErrorMessage(error, fallback) {
  const message = error?.response?.data?.message;
  if (typeof message === 'string' && message.trim()) return message.trim();
  const status = error?.response?.status;
  if (status === 404) return 'O simulador não está habilitado para esta loja.';
  if (status === 403) return 'Este ambiente de testes recusou a operação.';
  return fallback;
}

export function ifoodActionForKitchenStatus(uiStatus) {
  if (uiStatus === 'em_producao') return 'startPreparation';
  if (uiStatus === 'feito') return 'ready';
  if (uiStatus === 'entregue') return 'dispatch';
  return null;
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

export function buildSimulatorPayload(form) {
  const fulfillment = form?.fulfillment;
  const provider = form?.provider === 'FOOD99' ? 'FOOD99' : 'IFOOD';
  const delivery = fulfillment === 'PICKUP'
    ? { orderType: 'TAKEOUT', deliveredBy: 'MERCHANT' }
    : fulfillment === 'MERCHANT'
      ? { orderType: 'DELIVERY', deliveredBy: 'MERCHANT' }
      : { orderType: 'DELIVERY', deliveredBy: provider };
  const scenario = SCENARIO_IDS.has(form?.scenario) ? form.scenario : 'PLACED';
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

function idempotencyConfig() {
  return { headers: { 'Idempotency-Key': newIdempotencyKey() } };
}

export async function getIfoodConnection() {
  const response = await axios.get('/api/connect/ifood');
  return response.data;
}

/** Loja vinculada e recebendo do iFood. Sem isso, o Atendimento não mostra nada do iFood. */
export function isIfoodConnected(connection) {
  return connection?.enabled === true
    && connection?.receivingEnabled === true
    && Boolean(String(connection?.merchantId || '').trim());
}

export async function updateIfoodMerchant(body) {
  const response = await axios.put('/api/connect/ifood/merchant', {
    merchantId: body?.merchantId ?? '',
    merchantName: body?.merchantName ?? '',
    receivingEnabled: body?.receivingEnabled === true,
    ...(body?.environment ? { environment: body.environment } : {}),
  });
  return response.data;
}

export async function updateIfoodReceiving(enabled) {
  const response = await axios.put('/api/connect/ifood/receiving', { enabled: enabled === true });
  return response.data;
}

/** Aceite automático: o pedido novo é confirmado no iFood assim que chega. */
export async function updateIfoodAutoConfirm(autoConfirm) {
  const response = await axios.put('/api/connect/ifood/receiving', { autoConfirm: autoConfirm === true });
  return response.data;
}

/** A loja já imprime pelo Gestor de Pedidos do iFood: a Weper Desktop não imprime os pedidos do iFood. */
export async function updateIfoodMarketplacePrints(marketplacePrints) {
  const response = await axios.put('/api/connect/ifood/receiving', { marketplacePrints: marketplacePrints === true });
  return response.data;
}

/** Marketplaces que já imprimem sozinhos: { ifood: true|false }. */
export async function fetchMarketplacePrinting() {
  const response = await axios.get('/api/connect/printing');
  return response.data || {};
}

/** Passo 1 da autorização por loja: código de vínculo para digitar no Portal do Parceiro. */
export async function startIfoodAuthorization() {
  const response = await axios.post('/api/connect/ifood/authorization/start');
  return response.data;
}

/** Passo 2: código de autorização que o Portal mostrou. Devolve a conexão atualizada. */
export async function completeIfoodAuthorization(authorizationCode) {
  const response = await axios.post('/api/connect/ifood/authorization/complete', {
    authorizationCode: String(authorizationCode || '').trim(),
  });
  return response.data;
}

export async function removeIfoodAuthorization() {
  const response = await axios.delete('/api/connect/ifood/authorization');
  return response.data;
}

export async function testIfoodConnection() {
  const response = await axios.post('/api/connect/ifood/test-connection');
  return response.data;
}

export async function listConnectOrders(origin = 'ALL') {
  const response = await axios.get('/api/connect/orders', {
    params: { origin: normalizeOrigin(origin) },
  });
  return unwrapOrderList(response.data);
}

export async function postIfoodOrderAction(orderId, action, body) {
  const path = ACTION_PATH[action];
  if (!path) {
    throw new Error('Ação indisponível.');
  }
  const payload = action === 'cancel'
    ? { reason: body?.reason || '', reasonText: body?.reasonText || '' }
    : {};
  const response = await axios.post(
    `/api/connect/ifood/orders/${encodeURIComponent(orderId)}/${path}`,
    payload,
    idempotencyConfig(),
  );
  return response.data;
}

/**
 * Resposta da loja à negociação do iFood. answer: ACCEPT, REJECT ou ALTERNATIVE
 * (alternativeType REFUND/BENEFIT com amount, ou ADDITIONAL_TIME com additionalMinutes e reason).
 */
export async function answerIfoodDispute(disputeId, body) {
  const response = await axios.post(
    `/api/connect/ifood/disputes/${encodeURIComponent(disputeId)}/answer`,
    body,
    idempotencyConfig(),
  );
  return response.data;
}

/** Motivos que o iFood aceita para este pedido agora: [{ code, description }]. Lista vazia = não cancela. */
export async function getIfoodCancellationReasons(orderId) {
  const response = await axios.get(
    `/api/connect/ifood/orders/${encodeURIComponent(orderId)}/cancellation-reasons`,
  );
  return Array.isArray(response.data) ? response.data.filter((reason) => reason && reason.code) : [];
}

export async function createSimulatedIfoodOrder({ admin = false, storeId, payload }) {
  if (admin) {
    if (storeId == null || storeId === '') {
      throw new Error('Selecione o estabelecimento.');
    }
    const response = await axios.post('/api/admin/connect/ifood/simulator/orders', {
      ...payload,
      storeId,
    });
    return response.data;
  }
  const body = { ...(payload || {}) };
  delete body.storeId;
  const response = await axios.post('/api/connect/ifood/simulator/orders', body);
  return response.data;
}
