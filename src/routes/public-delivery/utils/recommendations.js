import { cartScheduleLead } from '../../../services/orderSchedule';
import { activeVariations } from '../../dashboard/menu/utils/productVariations';

/** Só vai direto ao carrinho o que não tem nada a escolher. */
export function needsChoices(product) {
  return activeVariations(product).length > 0
    || (product?.mandatoryGroups || []).length > 0
    || (product?.extras || []).length > 0;
}

export function categoryByProduct(catalog) {
  const map = new Map();
  (catalog?.categories || []).forEach((category) => {
    (category.products || []).forEach((product) => map.set(String(product.id), String(category.id)));
  });
  return map;
}

/**
 * A lista já vem filtrada e ordenada do servidor (alta prioridade, mais vendidos). Aqui só entra o que depende
 * do carrinho: relacionados às categorias escolhidas primeiro, depois os gerais, sem repetir o que o cliente já tem.
 */
export function pickRecommendations({
  recommendations, productsById, categories, cartItems = [], current = null, isBlocked = () => false,
}) {
  const items = recommendations?.items || [];
  if (!items.length || (!current && !cartItems.length)) return [];
  const chosen = new Set(cartItems.map((item) => String(item.productId)));
  if (current) chosen.add(String(current.id));
  // No produto aberto vale a categoria dele; no carrinho, as de todos os itens.
  const basis = new Set((current ? [String(current.id)] : [...chosen]).map((id) => categories.get(id)).filter(Boolean));
  const leads = [cartScheduleLead(cartItems, productsById), current?.scheduleLeadMinutes].filter((lead) => lead != null);
  const lead = leads.length ? Math.max(...leads) : null;

  const related = [];
  const general = [];
  items.forEach((item) => {
    const product = productsById.get(String(item.productId));
    if (!product || chosen.has(String(item.productId)) || product.isAvailable === false || product.sellable === false
      || isBlocked(product)) return;
    // Encomenda só acompanha encomenda, e nunca aumenta o prazo que o cliente já aceitou.
    if (product.scheduleLeadMinutes != null && (lead == null || product.scheduleLeadMinutes > lead)) return;
    if (!item.categoryIds?.length) general.push(product);
    else if (item.categoryIds.some((id) => basis.has(String(id)))) related.push(product);
  });
  return [...related, ...general].slice(0, recommendations.maxItems || 6);
}
