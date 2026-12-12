import { parseApiDateTime } from '../../../../services/apiDateTime';
import { isSettledPaymentStatus } from '../../../../services/paymentConfigService';
import { accountSubtotal } from './accountTotals';

const KITCHEN_STATUS_LABELS = {
  NEW: 'Novo',
  IN_PREPARATION: 'Em produção',
  READY: 'Feito',
  DELIVERED: 'Entregue',
  FINALIZED: 'Finalizado',
};

export function isPickupOrder(order) {
  const fulfillment = String(order?.deliveryFulfillment || '').toUpperCase();
  if (fulfillment === 'PICKUP') return true;
  if (fulfillment === 'DELIVERY') return false;
  return String(order?.orderSource || '').toUpperCase() === 'PICKUP';
}

const ROUTE_KITCHEN_STATUSES = new Set(['NEW', 'IN_PREPARATION', 'READY']);

function isDeliveryFulfillment(order) {
  const fulfillment = String(order?.deliveryFulfillment || '').toUpperCase();
  const source = String(order?.orderSource || '').toUpperCase();
  return fulfillment === 'DELIVERY' || (!fulfillment && source === 'DELIVERY');
}

function routeKitchenStatus(order) {
  return String(order?.kitchenStatus || 'NEW').toUpperCase();
}

function hasStreetAndNumber(order) {
  return Boolean(String(order?.deliveryStreet || '').trim() && String(order?.deliveryNumber || '').trim());
}

/** Entrega em aberto, ainda na loja (novo, em produção ou feito), com rua e número. */
export function isDeliveryRouteEligible(order) {
  if (!isDeliveryFulfillment(order)) return false;
  if (String(order?.status || '').toUpperCase() !== 'ACTIVE') return false;
  if (!ROUTE_KITCHEN_STATUSES.has(routeKitchenStatus(order))) return false;
  if (!hasStreetAndNumber(order)) return false;
  return true;
}

/** Entrega que entraria na rota se tivesse rua e número. */
export function needsDeliveryRouteAddress(order) {
  if (!isDeliveryFulfillment(order)) return false;
  if (String(order?.status || '').toUpperCase() !== 'ACTIVE') return false;
  if (!ROUTE_KITCHEN_STATUSES.has(routeKitchenStatus(order))) return false;
  return !hasStreetAndNumber(order);
}

export function deliveryAddressParts(order) {
  const street = [order?.deliveryStreet, order?.deliveryNumber]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(', ');
  const neighborhood = String(order?.deliveryNeighborhood || '').trim();
  const complement = String(order?.deliveryComplement || '').trim();
  const city = [order?.deliveryCity, order?.deliveryState]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join('/');
  return {
    street,
    neighborhood,
    complement,
    line: [street, neighborhood, city].filter(Boolean).join(' — '),
  };
}

export function fulfillmentLabel(order) {
  return isPickupOrder(order) ? 'Retirada' : 'Entrega';
}

export function isOpenDeliveryOrder(order) {
  const status = String(order?.status || '').toUpperCase();
  return status === 'ACTIVE' || status === 'HELD';
}

export function isUnconfirmedManualPix(order) {
  if (order?.manualPix !== true) return false;
  const financial = String(order?.manualPixStatus || 'PENDING').toUpperCase();
  return financial !== 'APPROVED' && financial !== 'PAID' && financial !== 'PAID_EXTERNALLY';
}

/**
 * Pedido liberado e já pago. O pagamento online só libera o pedido (sai de HELD) depois de aprovado;
 * nas outras formas vale o recebimento registrado. Aceita o DTO da API e o pedido do quadro da cozinha.
 */
export function isPaidDeliveryOrder(order) {
  const status = String(order?.orderStatus || order?.status || '').toUpperCase();
  if (status !== 'ACTIVE') return false;
  if (order.manualPix === true) return !isUnconfirmedManualPix(order);
  return order.onlinePayment === true || isSettledPaymentStatus(order.paymentStatus);
}

/** Já pago e só falta encerrar: entrega que saiu da loja ou retirada pronta no balcão. */
export function canFinishPaidDelivery(order) {
  if (!isPaidDeliveryOrder(order)) return false;
  return routeKitchenStatus(order) === (isPickupOrder(order) ? 'READY' : 'DELIVERED');
}

export function manualPixFinancialLabel(order) {
  const financial = String(order?.manualPixStatus || 'PENDING').toUpperCase();
  if (financial === 'APPROVED' || financial === 'PAID' || financial === 'PAID_EXTERNALLY') return 'Pagamento confirmado';
  if (financial === 'PENDING_CONFIRMATION') return 'Aguardando conferência';
  if (financial === 'CANCELLED') return 'Cancelado';
  return 'Aguardando pagamento';
}

/** Pedido online que o provedor ainda não aprovou: não foi para a cozinha e não é venda. */
export function isAwaitingOnlinePayment(order) {
  return String(order?.status || '').toUpperCase() === 'HELD'
    && order.onlinePayment === true
    && order.manualPix !== true;
}

/** O Pix online vale 30 minutos; a folga cobre o aviso atrasado do provedor. */
export const ONLINE_PAYMENT_WINDOW_MINUTES = 40;

/** Antes desse prazo o cliente ainda pode pagar, e descartar deixaria um pagamento sem pedido. */
export function canDiscardUnpaidOnlineOrder(order, now = Date.now()) {
  if (!isAwaitingOnlinePayment(order)) return false;
  const createdAt = parseApiDateTime(order.createdAt);
  if (!createdAt) return false;
  return now - createdAt.getTime() >= ONLINE_PAYMENT_WINDOW_MINUTES * 60 * 1000;
}

export function isPendingStoreCharge(order) {
  if (!isOpenDeliveryOrder(order)) return false;
  if (isAwaitingOnlinePayment(order)) return false;
  if (order?.manualPix === true) return isUnconfirmedManualPix(order);
  if (String(order?.status || '').toUpperCase() === 'HELD') return true;
  return order?.onlinePayment !== true;
}

export function deliveryPaymentLabel(order) {
  if (order?.manualPix === true) {
    const operational = String(order?.status || '').toUpperCase();
    const financial = String(order?.manualPixStatus || 'PENDING').toUpperCase();
    if (operational === 'CANCELLED') return 'Pix manual · pedido cancelado';
    if (financial === 'APPROVED' || financial === 'PAID' || financial === 'PAID_EXTERNALLY') return 'Pix manual · pago';
    if (financial === 'PENDING_CONFIRMATION') return 'Pix manual · aguardando conferência';
    return 'Pix manual · aguardando pagamento';
  }
  const status = String(order?.status || '').toUpperCase();
  if (status === 'CANCELLED') return 'Cancelado';
  if (status === 'CLOSED') return 'Pago';
  if (order?.onlinePayment === true) {
    return status === 'HELD' ? 'Aguardando pagamento online' : 'Pago online';
  }
  if (status === 'HELD') return 'Aguardando pagamento';
  return isPickupOrder(order) ? 'A receber na retirada' : 'A receber na entrega';
}

export function kitchenStatusLabel(order) {
  const status = String(order?.kitchenStatus || 'NEW').toUpperCase();
  return KITCHEN_STATUS_LABELS[status] || 'Novo';
}

export function deliveryFeeAmount(order) {
  const fee = Number(order?.deliveryFee);
  return Number.isFinite(fee) && fee > 0 ? fee : 0;
}

/** Desconto de campanha sobre os produtos. A taxa de entrega não entra nessa base. */
export function promoProductDiscount(order) {
  const amount = Number(order?.promoDiscountAmount);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

export function promoDiscountLabel(order) {
  const raw = String(order?.promoLabel || '').trim();
  if (!raw) return 'Desconto promocional';
  return `Desconto ${raw.charAt(0).toLocaleLowerCase('pt-BR')}${raw.slice(1)}`;
}

/**
 * items = produtos, ainda sem o desconto de campanha.
 * fee = taxa já líquida (entrega grátis é gravada assim no pedido).
 * promo = desconto a abater dos produtos quando o subtotal veio dos itens.
 */
export function deliveryChargeParts(order) {
  const fee = deliveryFeeAmount(order);
  const products = order?.products || [];
  if (products.length) {
    return {
      items: accountSubtotal({ orders: [order] }),
      fee,
      promo: promoProductDiscount(order),
    };
  }
  const stored = Number(order?.totalAmount);
  const total = Number.isFinite(stored) ? stored : 0;
  // Sem itens, o total gravado já desconta a campanha e soma a taxa líquida.
  return { items: Math.max(0, total - fee), fee: total > 0 ? fee : 0, promo: 0 };
}

export function deliveryOrderTotal(order) {
  const parts = deliveryChargeParts(order);
  return Math.max(0, parts.items - parts.promo + parts.fee);
}

export function summarizeOrderItems(order, limit = 3) {
  const lines = (order?.products || []).map((product) => {
    const quantity = Number(product.quantity) > 0 ? Number(product.quantity) : 1;
    const name = product.name || 'Item';
    return `${quantity}x ${name}`;
  });
  if (lines.length <= limit) return lines;
  const hidden = lines.length - limit;
  return [...lines.slice(0, limit), `+${hidden} ${hidden === 1 ? 'item' : 'itens'}`];
}
