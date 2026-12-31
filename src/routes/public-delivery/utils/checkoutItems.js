import { groupSatisfied } from '../../dashboard/menu/utils/mandatoryChoices';

function cents(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.round(number * 100);
}

export function indexCatalogProducts(catalog) {
  const byId = new Map();
  (catalog?.categories || []).forEach((category) => {
    (category.products || []).forEach((product) => {
      if (product?.id != null) byId.set(String(product.id), product);
    });
  });
  return byId;
}

function allowedItemsByGroup(product) {
  const groups = new Map();
  (product?.mandatoryGroups || []).forEach((group) => {
    groups.set(String(group.id), new Set((group.items || []).map((item) => String(item.id))));
  });
  return groups;
}

/** Mantém só grupo e opção que ainda existem neste produto. */
export function keptMandatorySelections(item, product) {
  const groups = allowedItemsByGroup(product);
  return (item?.mandatorySelections || []).filter((selection) => {
    const allowed = groups.get(String(selection.mandatoryGroupId));
    return Boolean(allowed && allowed.has(String(selection.selectedItemId)));
  });
}

function selectionMap(selections) {
  const map = {};
  (selections || []).forEach((selection) => {
    const key = selection.mandatoryGroupId;
    if (!map[key]) map[key] = [];
    map[key].push(selection.selectedItemId);
  });
  return map;
}

function currentBasePrice(item, product) {
  if (item?.variationId) {
    const variation = (product.variations || []).find((entry) => String(entry.id) === String(item.variationId));
    if (!variation) return null;
    return Number(variation.price);
  }
  return Number(product?.value);
}

/**
 * O carrinho fica no navegador. Se o cardápio mudou, tira a escolha que não é mais do produto
 * e atualiza o preço base. Escolha obrigatória que sumiu bloqueia o envio.
 */
export function prepareCartForCheckout(items, catalog) {
  const products = indexCatalogProducts(catalog);
  let changed = false;
  const next = [];
  for (const item of items || []) {
    const product = products.get(String(item.productId));
    const name = item?.name || product?.name || 'um item';
    if (!product) {
      return { ok: false, name, reason: 'missing' };
    }
    const kept = keptMandatorySelections(item, product);
    const missing = (product.mandatoryGroups || []).find(
      (group) => !groupSatisfied(group, selectionMap(kept))
    );
    if (missing) {
      return { ok: false, name, reason: 'choices' };
    }
    const base = currentBasePrice(item, product);
    if (base == null || !Number.isFinite(base)) {
      return { ok: false, name, reason: 'missing' };
    }
    const trimmed = kept.length !== (item.mandatorySelections || []).length;
    const priceChanged = cents(item.unitPrice) !== cents(base);
    if (trimmed || priceChanged) changed = true;
    next.push({
      ...item,
      unitPrice: base,
      mandatorySelections: kept,
    });
  }
  return { ok: true, items: next, changed };
}

/** Itens do pedido. Não lê troco, pagamento nem retirada. */
export function orderItemPayload(items) {
  return (items || []).map((item) => ({
    productId: item.productId,
    variationId: item.variationId || null,
    quantity: item.quantity,
    observation: item.observation,
    ...(item.recommendationSource ? { recommendationSource: item.recommendationSource } : {}),
    extras: (item.extras || []).map((extra) => ({
      productExtraId: extra.productExtraId,
      quantity: extra.quantity || 1,
    })),
    mandatorySelections: (item.mandatorySelections || []).map((selection) => ({
      productId: selection.productId,
      mandatoryGroupId: selection.mandatoryGroupId,
      selectedItemId: selection.selectedItemId,
    })),
  }));
}
