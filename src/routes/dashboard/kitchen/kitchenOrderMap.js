import { resolveMandatorySelections } from '../atendimento/utils/accountTotals';
import {
  formatOrderDisplayCode,
  kitchenLocationLabel,
  resolveSalesChannel,
  salesChannelLabel,
} from '../../../services/salesChannel';

const PAYMENT_LABELS = {
  PIX: 'PIX',
  CREDIT: 'Crédito',
  DEBIT: 'Débito',
  CASH: 'Dinheiro',
  VOUCHER: 'Vale',
  OTHER: 'Outro',
};

export function kitchenPaymentLabel(method) {
  const key = String(method || '').trim().toUpperCase();
  return PAYMENT_LABELS[key] || String(method || '').trim();
}

const KITCHEN_TO_UI = {
  NEW: 'novo',
  IN_PREPARATION: 'em_producao',
  READY: 'feito',
  DELIVERED: 'entregue',
  FINALIZED: 'entregue',
};

export function resolveUiStatus(order) {
  if (order.status === 'CLOSED') {
    return 'finalizado';
  }
  return KITCHEN_TO_UI[order.kitchenStatus] || 'novo';
}

export function orderTypeLabel(orderType) {
  return salesChannelLabel(orderType);
}

export function kitchenOrderNeedsConnectItems(order) {
  const origin = String(order?.origin || '').toUpperCase();
  const source = String(order?.orderSource || '').toUpperCase();
  const marketplace = origin === 'IFOOD' || origin === 'FOOD99' || origin === 'KEETA'
    || source === 'IFOOD' || source === 'FOOD99' || source === 'KEETA';
  if (!marketplace) return false;
  const products = Array.isArray(order?.products) ? order.products : [];
  const items = Array.isArray(order?.items) ? order.items : [];
  return products.length === 0 && items.length === 0;
}

/** A cozinha devolve OrderDTO sem itens de catálogo. O snapshot mora em GET /api/connect/orders. */
export function overlayConnectSnapshot(order, snapshot) {
  if (!order || !snapshot) return order;
  const products = Array.isArray(snapshot.products) && snapshot.products.length
    ? snapshot.products
    : order.products;
  const items = Array.isArray(snapshot.items) && snapshot.items.length
    ? snapshot.items
    : order.items;
  return {
    ...order,
    origin: snapshot.origin || order.origin,
    externalDisplayCode: snapshot.externalDisplayCode || order.externalDisplayCode,
    simulated: snapshot.simulated === true || order.simulated === true,
    scheduled: snapshot.scheduled === true || order.scheduled === true,
    products,
    items,
    observation: order.observation || snapshot.notes || '',
    customerName: order.customerName || snapshot.customerName,
    paymentSituation: order.paymentSituation || snapshot.paymentSituation,
    paymentLabel: order.paymentLabel || snapshot.paymentLabel,
    deliveryMode: order.deliveryMode || snapshot.deliveryMode,
    deliveryLabel: order.deliveryLabel || snapshot.deliveryLabel,
  };
}

function kitchenSourceLines(order) {
  if (Array.isArray(order?.products) && order.products.length) return order.products;
  if (Array.isArray(order?.items)) {
    return order.items.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      observation: item.observation,
      optionsText: item.optionsText,
      extras: [],
    }));
  }
  return [];
}

export function mapKitchenOrder(order) {
  const products = kitchenSourceLines(order);
  const items = products.map((product) => {
    const quantity = Number(product.quantity) > 0 ? Number(product.quantity) : 1;
    const extras = (product.extras || [])
      .map((extra) => {
        const extraQty = Number(extra.quantity) > 1 ? ` x${extra.quantity}` : '';
        return extra.name ? `${extra.name}${extraQty}` : '';
      })
      .filter(Boolean);
    const selections = resolveMandatorySelections(product).map(
      (selection) => `${selection.groupName}: ${selection.itemName}`
    );
    const optionsText = String(product.optionsText || '').trim();
    return {
      label: `${quantity}x ${product.name}`,
      observation: (product.observation || '').trim(),
      extras,
      selections,
      complements: optionsText ? [optionsText] : [],
    };
  });
  const orderType = resolveSalesChannel(order);
  const address = [
    order.deliveryStreet,
    order.deliveryNumber,
    order.deliveryNeighborhood,
    order.deliveryCity,
    order.deliveryState,
  ].filter(Boolean).join(', ');
  const deliveryNotes = [
    order.orderSource === 'PICKUP' ? 'Retirada no local' : '',
    order.customerPhone ? `Tel: ${order.customerPhone}` : '',
    address,
    order.paymentMethod ? `Pagamento: ${kitchenPaymentLabel(order.paymentMethod)}` : '',
    order.deliveryChangeFor ? `Troco para R$ ${Number(order.deliveryChangeFor).toFixed(2)}` : '',
  ].filter(Boolean).join(' · ');
  const identification = (order.customerIdentificationNote || '').trim();
  const baseNotes = [(order.observation || '').trim(), identification ? `ID: ${identification}` : '', deliveryNotes]
    .filter(Boolean)
    .join('\n');
  const channel = resolveSalesChannel(order);
  const externalCode = String(order.externalDisplayCode || '').trim();
  const displayCode = (channel === 'ifood' || channel === 'food99' || channel === 'keeta') && externalCode
    ? externalCode
    : formatOrderDisplayCode(order);
  const receivedAt = order.receivedAt || order.createdAt;
  return {
    id: order.id,
    orderNumber: displayCode ? `#${displayCode}` : `#${order.id}`,
    customerName: order.customerName || 'Cliente',
    items,
    status: resolveUiStatus(order),
    createdAt: receivedAt ? new Date(receivedAt) : new Date(),
    simulated: order.simulated === true,
    scheduled: order.scheduled === true,
    tableNumber: kitchenLocationLabel(order),
    locationLabel: kitchenLocationLabel(order),
    waiter: order.waiterName || '—',
    notes: baseNotes,
    orderType,
    orderStatus: order.status || 'ACTIVE',
    onlinePayment: order.onlinePayment === true,
    paymentMethod: order.paymentMethod || '',
    customerIdentificationNote: identification,
    // Pedido como veio da API, no formato da comanda térmica (o mesmo do atendimento).
    printAccount: { orders: [order] },
  };
}

function recencyMillis(order) {
  const value = order?.createdAt;
  const time = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

/** Mais novo no topo. Empate de createdAt (ou data ausente) desempata pelo id maior. */
export function compareKitchenOrdersNewestFirst(left, right) {
  const leftTime = recencyMillis(left);
  const rightTime = recencyMillis(right);
  if (leftTime !== rightTime) {
    if (leftTime == null) return 1;
    if (rightTime == null) return -1;
    return rightTime - leftTime;
  }
  const leftId = Number(left?.id);
  const rightId = Number(right?.id);
  const safeLeft = Number.isFinite(leftId) ? leftId : Number.NEGATIVE_INFINITY;
  const safeRight = Number.isFinite(rightId) ? rightId : Number.NEGATIVE_INFINITY;
  return safeRight - safeLeft;
}

export function sortKitchenOrdersNewestFirst(orders) {
  return [...(Array.isArray(orders) ? orders : [])].sort(compareKitchenOrdersNewestFirst);
}
