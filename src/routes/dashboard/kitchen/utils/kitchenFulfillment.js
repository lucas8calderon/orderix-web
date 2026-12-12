/** Rótulo curto do canal no card (singular, cabe na tag). */
const CHANNEL_TAGS = {
  garcom: 'Garçom',
  delivery: 'Delivery',
  mesa: 'Mesa',
  comanda: 'Comanda',
  balcao: 'Balcão',
  pedido_cliente: 'Pedido por cliente',
  ifood: 'iFood',
  food99: '99Food',
  keeta: 'Keeta',
};

export function kitchenChannelTag(channel) {
  return CHANNEL_TAGS[channel] || 'Balcão';
}

export const KITCHEN_FULFILLMENT = {
  DELIVERY: 'entrega',
  PICKUP: 'retirada',
  DINE_IN: 'consumo_local',
};

export const KITCHEN_FULFILLMENT_LABELS = {
  entrega: 'Entrega',
  retirada: 'Retirada',
  consumo_local: 'Consumo local',
};

function hasRealId(value) {
  const id = Number(value);
  return Number.isFinite(id) && id > 0 && id !== 999;
}

/**
 * Modalidade de atendimento a partir dos dados do pedido. Canal e modalidade são coisas
 * diferentes: um pedido do Delivery pode ser entrega ou retirada. Sem dado, null
 * (balcão não informa se é para viagem).
 */
export function resolveKitchenFulfillment(order, channel) {
  if (!order) return null;
  const fulfillment = String(order.deliveryFulfillment || '').toUpperCase();
  const source = String(order.orderSource || '').toUpperCase();
  if (channel === 'delivery') {
    if (fulfillment === 'DELIVERY') return KITCHEN_FULFILLMENT.DELIVERY;
    if (fulfillment === 'PICKUP') return KITCHEN_FULFILLMENT.PICKUP;
    if (source === 'PICKUP') return KITCHEN_FULFILLMENT.PICKUP;
    if (source === 'DELIVERY') return KITCHEN_FULFILLMENT.DELIVERY;
    return null;
  }
  if (channel === 'mesa' || channel === 'comanda') {
    return KITCHEN_FULFILLMENT.DINE_IN;
  }
  if (channel === 'garcom' || channel === 'pedido_cliente') {
    return hasRealId(order.tableId) || hasRealId(order.comandaId) ? KITCHEN_FULFILLMENT.DINE_IN : null;
  }
  return null;
}
