import { selectionAdjustment } from '../routes/dashboard/menu/utils/mandatoryChoices';

const storageKey = (slug) => `weper.delivery.cart.${slug || 'unknown'}`;

export function emptyCart() {
  return { items: [] };
}

export function readCart(slug) {
  if (typeof window === 'undefined' || !slug) return emptyCart();
  try {
    const raw = window.localStorage.getItem(storageKey(slug));
    if (!raw) return emptyCart();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items)) return emptyCart();
    return { items: parsed.items };
  } catch {
    return emptyCart();
  }
}

export function writeCart(slug, cart) {
  if (typeof window === 'undefined' || !slug) return;
  window.localStorage.setItem(storageKey(slug), JSON.stringify(cart || emptyCart()));
}

export function clearCart(slug) {
  writeCart(slug, emptyCart());
}

export function itemKey(item) {
  const extras = (item.extras || [])
    .map((extra) => `${extra.productExtraId}:${extra.quantity || 1}`)
    .sort()
    .join(',');
  const selections = (item.mandatorySelections || [])
    .map((selection) => `${selection.mandatoryGroupId}:${selection.selectedItemId}`)
    .sort()
    .join(',');
  const key = [item.productId, item.variationId || '', item.observation || '', extras, selections].join('|');
  // O mesmo produto vindo da recomendação fica em outra linha, para cada quantidade guardar sua origem.
  return item.recommendationSource ? `${key}|${item.recommendationSource}` : key;
}

export function addCartItem(cart, incoming) {
  const items = [...(cart?.items || [])];
  const key = itemKey(incoming);
  const index = items.findIndex((item) => itemKey(item) === key);
  if (index >= 0) {
    items[index] = {
      ...items[index],
      quantity: Number(items[index].quantity || 0) + Number(incoming.quantity || 1),
    };
  } else {
    items.push({ ...incoming, quantity: Number(incoming.quantity || 1) });
  }
  return { items };
}

export function updateCartQuantity(cart, key, quantity) {
  const nextQty = Number(quantity);
  const items = (cart?.items || [])
    .map((item) => (itemKey(item) === key ? { ...item, quantity: nextQty } : item))
    .filter((item) => Number(item.quantity) > 0);
  return { items };
}

export function removeCartItem(cart, key) {
  return { items: (cart?.items || []).filter((item) => itemKey(item) !== key) };
}

/** Mesma regra da API: só produtos, antes de desconto, e só na entrega. Nulo quando a loja não usa a opção. */
export function freeShippingProgress(freeDeliveryFrom, subtotal, fulfillment = 'DELIVERY') {
  const target = Math.round(Number(freeDeliveryFrom || 0) * 100);
  if (target <= 0 || fulfillment !== 'DELIVERY') return null;
  const current = Math.round(Number(subtotal || 0) * 100);
  return {
    reached: current >= target,
    missing: Math.max(0, target - current) / 100,
    percent: Math.min(100, Math.round((current / target) * 100)),
  };
}

export function cartTotals(cart, { deliveryFee = 0, fulfillment = 'DELIVERY', freeDeliveryFrom = null } = {}) {
  const items = cart?.items || [];
  const subtotal = items.reduce((sum, item) => sum + lineTotal(item), 0);
  const freeShipping = freeShippingProgress(freeDeliveryFrom, subtotal, fulfillment);
  const fee = fulfillment === 'PICKUP' || freeShipping?.reached ? 0 : Number(deliveryFee || 0);
  return {
    itemCount: items.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
    subtotal,
    deliveryFee: fee,
    freeShipping,
    total: subtotal + fee,
  };
}

export function lineTotal(item) {
  const qty = Number(item.quantity || 0);
  const extras = (item.extras || []).reduce((sum, extra) => {
    return sum + Number(extra.price || 0) * Number(extra.quantity || 1);
  }, 0);
  const unit = Number(item.unitPrice || 0);
  const groups = new Map();
  (item.mandatorySelections || []).forEach((selection) => {
    const groupId = selection.mandatoryGroupId;
    if (!groups.has(groupId)) {
      groups.set(groupId, {
        id: groupId,
        priceMode: selection.priceMode,
        items: [],
      });
    }
    groups.get(groupId).items.push({
      id: selection.selectedItemId,
      price: selection.price,
    });
  });
  const selections = {};
  groups.forEach((group) => {
    selections[group.id] = group.items.map((entry) => entry.id);
  });
  const adjustment = selectionAdjustment(unit, [...groups.values()], selections);
  return (unit + extras + adjustment) * qty;
}
