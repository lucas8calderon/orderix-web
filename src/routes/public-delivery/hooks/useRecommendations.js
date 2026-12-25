import { useCallback, useEffect, useMemo, useRef } from 'react';
import { endRecommendationSession, recommendationSession, sendRecommendationEvents } from '../../../services/crossSelling';
import { newIdempotencyKey } from '../../../services/deliveryRouteApi';
import { categoryByProduct, pickRecommendations } from '../utils/recommendations';

const SEND_DELAY_MS = 1500;
const MAX_BATCH = 40;

/** Venda adicional no delivery: o que mostrar em cada lugar e as métricas, sem consulta nova ao mexer no carrinho. */
export function useRecommendations({ slug, catalog, cartItems, productsById, current, isBlocked }) {
  const recommendations = catalog?.recommendations;
  const categories = useMemo(() => categoryByProduct(catalog), [catalog]);
  const shared = { recommendations, productsById, categories, cartItems, isBlocked };
  const queue = useRef([]);
  const reported = useRef(new Set());
  const timer = useRef(null);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = null;
    while (queue.current.length) {
      sendRecommendationEvents(slug, recommendationSession(slug), queue.current.splice(0, MAX_BATCH));
    }
  }, [slug]);
  useEffect(() => flush, [flush]);

  const push = (event) => {
    queue.current.push(event);
    if (!timer.current) timer.current = setTimeout(flush, SEND_DELAY_MS);
  };

  return {
    forCart: recommendations?.showInCart ? pickRecommendations(shared) : [],
    forProduct: recommendations?.showInProduct && current ? pickRecommendations({ ...shared, current }) : [],
    active: Boolean(recommendations) || cartItems.some((item) => item.recommendationSource),
    session: () => recommendationSession(slug),
    seen: (ids, source) => ids.forEach((productId) => {
      const key = `${source}:${productId}`;
      if (reported.current.has(key)) return;
      reported.current.add(key);
      push({ type: 'IMPRESSION', source, productId });
    }),
    added: (productId, quantity, source) => push({
      id: newIdempotencyKey(), type: 'ADD_TO_CART', source, productId, quantity,
    }),
    /** Pedido enviado: a próxima compra começa com outro código. */
    finish: () => {
      flush();
      reported.current.clear();
      endRecommendationSession(slug);
    },
  };
}
