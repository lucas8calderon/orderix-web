import { parseApiDateTime } from '../../../services/apiDateTime';
import { productLineTotal, resolveMandatorySelections } from '../atendimento/utils/accountTotals';
import {
  formatOrderDisplayCode,
  kitchenLocationLabel,
  resolveSalesChannel,
  salesChannelLabel,
} from '../../../services/salesChannel';
import { kitchenChannelTag, resolveKitchenFulfillment } from './utils/kitchenFulfillment';
import { deliveryOrderTotal, deliveryPaymentLabel, isPaidDeliveryOrder } from '../atendimento/utils/deliveryOrderView';
import { isScheduledOrder } from '../../../services/orderSchedule';
import { deliveryForecastClock } from '../../../printing/deliveryForecast';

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

/**
 * Pedido do delivery que o quadro pode levar a Finalizado: entrega ou retirada já paga
 * (online ou com recebimento registrado) e entrega em dinheiro. Pix e cartão ainda a receber
 * continuam no fluxo de pagamento.
 */
export function canFinalizeDeliveryOrder(order) {
  if (!order || order.orderStatus !== 'ACTIVE') return false;
  if (order.status === 'finalizado') return false;
  if (order.fulfillment !== 'entrega' && order.fulfillment !== 'retirada') return false;
  if (isPaidDeliveryOrder(order)) return true;
  return order.fulfillment === 'entrega' && String(order.paymentMethod || '').toUpperCase() === 'CASH';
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

function parseDate(value) {
  return parseApiDateTime(value);
}

/**
 * Dados comerciais e logísticos do pedido. Ficam fora do card e aparecem só
 * em "Informações complementares" no modal.
 */
export function kitchenComplementaryInfo(order) {
  const address = [
    order.deliveryStreet,
    order.deliveryNumber,
    order.deliveryComplement,
    order.deliveryNeighborhood,
    order.deliveryCity,
    order.deliveryState,
  ].filter(Boolean).join(', ');
  const forecast = deliveryForecastClock(order);
  return [
    forecast ? { label: 'Entrega prevista', value: forecast, emphasis: true } : null,
    order.customerPhone ? { label: 'Telefone', value: String(order.customerPhone) } : null,
    address ? { label: 'Endereço', value: address } : null,
    order.deliveryReference ? { label: 'Referência', value: String(order.deliveryReference) } : null,
    order.paymentMethod ? { label: 'Pagamento', value: kitchenPaymentLabel(order.paymentMethod) } : null,
    order.deliveryChangeFor
      ? { label: 'Troco para', value: `R$ ${Number(order.deliveryChangeFor).toFixed(2)}` }
      : null,
  ].filter(Boolean);
}

/** "PIX online aprovado" quando o provedor aprovou; senão, a situação que o atendimento mostra. */
function scheduledPayment(order) {
  const paid = isPaidDeliveryOrder(order) || order.status === 'CLOSED';
  const online = order.onlinePayment === true && order.manualPix !== true && order.paymentMethod;
  return {
    paid,
    label: paid && online ? `${kitchenPaymentLabel(order.paymentMethod)} online aprovado` : deliveryPaymentLabel(order),
    total: deliveryOrderTotal(order),
  };
}

export function mapKitchenOrder(order) {
  const products = order.products || [];
  const scheduled = isScheduledOrder(order);
  const items = products.map((product) => {
    const quantity = Number(product.quantity) > 0 ? Number(product.quantity) : 1;
    const extras = (product.extras || [])
      .map((extra) => {
        const extraQty = Number(extra.quantity) > 1 ? ` x${extra.quantity}` : '';
        return extra.name ? `${extra.name}${extraQty}` : '';
      })
      .filter(Boolean);
    const selections = resolveMandatorySelections(product).map((selection) => {
      const times = Number(selection.quantity) > 1 ? `${selection.quantity}x ` : '';
      return `${selection.groupName}: ${times}${selection.itemName}`;
    });
    const selectionValues = resolveMandatorySelections(product).map((selection) => selection.itemName);
    const name = String(product.name || '').trim() || 'Item';
    return {
      quantity,
      name,
      label: `${quantity}x ${name}`,
      observation: (product.observation || '').trim(),
      extras,
      selections,
      selectionValues,
      ...(scheduled ? { total: productLineTotal(product) } : {}),
    };
  });
  const orderType = resolveSalesChannel(order);
  const identification = (order.customerIdentificationNote || '').trim();
  const observation = (order.observation || '').trim();
  const displayCode = formatOrderDisplayCode(order);
  const locationLabel = kitchenLocationLabel(order);
  const customerName = String(order.customerName || '').trim();
  const showsPlace = orderType === 'mesa' || orderType === 'comanda' || orderType === 'garcom';
  const fallbackName = showsPlace ? locationLabel : 'Cliente não informado';
  return {
    id: order.id,
    orderNumber: displayCode ? `#${displayCode}` : `#${order.id}`,
    customerName: customerName || fallbackName,
    hasCustomerName: Boolean(customerName),
    customerIsPlaceholder: !customerName && !showsPlace,
    placeLabel: showsPlace && customerName ? locationLabel : '',
    items,
    status: resolveUiStatus(order),
    createdAt: parseDate(order.createdAt) || new Date(),
    closedAt: parseDate(order.closedAt),
    kitchenPreparingAt: parseDate(order.kitchenPreparingAt),
    kitchenReadyAt: parseDate(order.kitchenReadyAt),
    kitchenDispatchedAt: parseDate(order.kitchenDispatchedAt),
    slaStartedAt: parseDate(order.slaStartedAt),
    slaDeadlineAt: parseDate(order.slaDeadlineAt),
    slaMinMinutes: order.slaMinMinutes ?? null,
    slaMaxMinutes: order.slaMaxMinutes ?? null,
    tableNumber: locationLabel,
    locationLabel,
    waiter: order.waiterName || '—',
    /** Observação geral do pedido, relevante para o preparo. */
    notes: observation,
    identification,
    complementary: kitchenComplementaryInfo(order),
    channelTag: kitchenChannelTag(orderType),
    fulfillment: resolveKitchenFulfillment(order, orderType),
    orderType,
    /** iFood, 99Food ou Keeta: o avanço vai para a API do marketplace, não para a rota da cozinha. */
    marketplace: isMarketplaceChannel(orderType),
    /** Pedido de teste ou do simulador; fica fora do faturamento. */
    simulated: order.simulated === true,
    /** MERCHANT quando a loja entrega; plataforma quando o entregador é do marketplace. */
    deliveredBy: order.externalDeliveredBy || '',
    orderStatus: order.status || 'ACTIVE',
    onlinePayment: order.onlinePayment === true,
    paymentStatus: order.paymentStatus || '',
    manualPix: order.manualPix === true,
    manualPixStatus: order.manualPixStatus || '',
    paymentMethod: order.paymentMethod || '',
    customerIdentificationNote: identification,
    /** Encomenda: data combinada e, só nela, valores no card. */
    scheduledFor: order.scheduledFor || null,
    scheduleTimeZone: order.scheduleTimeZone || null,
    scheduledPayment: scheduled ? scheduledPayment(order) : null,
    // Rótulo de campanha do backend (ex.: "Primeira compra"); brindes já vêm com o nome marcado.
    promoLabel: order.promoLabel || '',
    // Pedido como veio da API, no formato da comanda térmica (o mesmo do atendimento).
    printAccount: { orders: [order] },
  };
}

export function isMarketplaceChannel(channel) {
  return channel === 'ifood' || channel === 'food99' || channel === 'keeta';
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
