const signatures = new WeakMap();

function signature(order) {
  if (!order || typeof order !== 'object') return null;
  if (signatures.has(order)) return signatures.get(order);
  let value = null;
  try {
    value = `${order.status}|${JSON.stringify(order.printAccount?.orders?.[0] ?? null)}`;
  } catch (error) {
    value = null;
  }
  signatures.set(order, value);
  return value;
}

/**
 * Reaproveita o objeto anterior de cada pedido que não mudou desde o último poll.
 * Assim só os cards alterados re-renderizam (os cards são memoizados por referência).
 */
export function reconcileKitchenOrders(previous, next) {
  const prevList = Array.isArray(previous) ? previous : [];
  const nextList = Array.isArray(next) ? next : [];
  if (prevList.length === 0) return nextList;
  const byId = new Map(prevList.map((order) => [String(order.id), order]));
  let changed = prevList.length !== nextList.length;
  const merged = nextList.map((order, index) => {
    const before = byId.get(String(order.id));
    const sig = signature(order);
    if (before && sig != null && signature(before) === sig) {
      if (prevList[index] !== before) changed = true;
      return before;
    }
    changed = true;
    return order;
  });
  return changed ? merged : prevList;
}
