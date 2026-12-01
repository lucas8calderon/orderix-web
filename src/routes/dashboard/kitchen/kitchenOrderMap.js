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

export function mapKitchenOrder(order) {
  const products = order.products || [];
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
    return {
      label: `${quantity}x ${product.name}`,
      observation: (product.observation || '').trim(),
      extras,
      selections,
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
  const displayCode = formatOrderDisplayCode(order);
  return {
    id: order.id,
    orderNumber: displayCode ? `#${displayCode}` : `#${order.id}`,
    customerName: order.customerName || 'Cliente',
    items,
    status: resolveUiStatus(order),
    createdAt: order.createdAt ? new Date(order.createdAt) : new Date(),
    tableNumber: kitchenLocationLabel(order),
    locationLabel: kitchenLocationLabel(order),
    waiter: order.waiterName || '—',
    notes: baseNotes,
    orderType,
    orderStatus: order.status || 'ACTIVE',
    onlinePayment: order.onlinePayment === true,
    paymentMethod: order.paymentMethod || '',
    customerIdentificationNote: identification,
    // Rótulo de campanha do backend (ex.: "Primeira compra"); brindes já vêm com o nome marcado.
    promoLabel: order.promoLabel || '',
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
