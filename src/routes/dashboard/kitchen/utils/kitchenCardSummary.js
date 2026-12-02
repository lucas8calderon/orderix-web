/** O card compacto mostra no máximo duas linhas de itens. */
export const KITCHEN_COMPACT_MAX_ITEMS = 2;

/**
 * Linhas visíveis e quantas linhas sobram. Conta linhas do pedido, não a soma das
 * quantidades, e não agrupa linhas iguais (adicionais ou observações podem diferir).
 */
export function summarizeKitchenItems(items, max = KITCHEN_COMPACT_MAX_ITEMS) {
  const list = Array.isArray(items) ? items : [];
  const limit = Number.isInteger(max) && max > 0 ? max : KITCHEN_COMPACT_MAX_ITEMS;
  return {
    visible: list.slice(0, limit),
    remaining: Math.max(0, list.length - limit),
  };
}

export function remainingItemsLabel(remaining) {
  if (!Number.isFinite(remaining) || remaining <= 0) return '';
  return remaining === 1 ? '+ 1 item' : `+ ${remaining} itens`;
}

/**
 * Indicador de atenção do card. Observações (do item ou do pedido) e adicionais
 * mudam o preparo; as variações obrigatórias aparecem na própria linha do item.
 */
export function kitchenAttention(order) {
  const items = Array.isArray(order?.items) ? order.items : [];
  const hasObservations = Boolean(String(order?.notes || '').trim())
    || items.some((item) => Boolean(String(item?.observation || '').trim()));
  const hasExtras = items.some((item) => Array.isArray(item?.extras) && item.extras.length > 0);
  if (hasObservations && hasExtras) {
    return { level: 'attention', label: 'Atenção ao preparo', hasObservations, hasExtras };
  }
  if (hasObservations) {
    return { level: 'observations', label: 'Possui observações', hasObservations, hasExtras };
  }
  if (hasExtras) {
    return { level: 'extras', label: 'Possui adicionais', hasObservations, hasExtras };
  }
  return null;
}
