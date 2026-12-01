import { useCallback, useEffect, useRef, useState } from 'react';
import { getFirstPurchaseEligibility, getFirstPurchaseOffer, previewFirstPurchase } from '../../../services/firstPurchaseService';

const safe = (call) => Promise.resolve().then(call).then((r) => r?.data ?? null).catch(() => null);

/**
 * Oferta (pública) e elegibilidade (com login) do Weper Primeira Compra.
 * `potentiallyEligible`: visitante sem login ou cliente elegível — controla só a exibição.
 */
export function useFirstPurchase(slug, sessionToken) {
  const [offer, setOffer] = useState(null);
  const [eligibility, setEligibility] = useState(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!slug) return undefined;
    let cancelled = false;
    Promise.all([
      safe(() => getFirstPurchaseOffer(slug)),
      sessionToken ? safe(() => getFirstPurchaseEligibility(slug)) : Promise.resolve(null),
    ]).then(([offerData, eligibilityData]) => {
      if (cancelled) return;
      setOffer(offerData);
      setEligibility(eligibilityData);
    });
    return () => { cancelled = true; };
  }, [slug, sessionToken, version]);

  const active = Boolean(offer?.active);
  const potentiallyEligible = active && (!sessionToken || Boolean(eligibility?.eligible));
  return { offer, eligibility, active, potentiallyEligible, reload };
}

/** Prévia do carrinho calculada pelo backend (debounce). Só exibe; o pedido recalcula tudo. */
export function useFirstPurchasePreview(slug, enabled, { subtotal, deliveryFee, fulfillment, neighborhoodId, sessionToken }) {
  const [preview, setPreview] = useState(null);
  const seq = useRef(0);
  useEffect(() => {
    if (!enabled || !slug || !(Number(subtotal) > 0)) {
      setPreview(null);
      return undefined;
    }
    const id = ++seq.current;
    const timer = setTimeout(() => {
      safe(() => previewFirstPurchase(slug, {
        subtotal: Number(subtotal) || 0,
        deliveryFee: Number(deliveryFee) || 0,
        fulfillment,
        neighborhoodId: neighborhoodId ? Number(neighborhoodId) : null,
      })).then((data) => { if (id === seq.current) setPreview(data); });
    }, 300);
    return () => clearTimeout(timer);
  }, [slug, enabled, subtotal, deliveryFee, fulfillment, neighborhoodId, sessionToken]);
  return preview;
}

const dismissKey = (slug) => `weper.firstPurchase.modal.${slug}`;

export function modalDismissed(slug) {
  try { return window.sessionStorage.getItem(dismissKey(slug)) === '1'; } catch (error) { return false; }
}

export function dismissModal(slug) {
  try { window.sessionStorage.setItem(dismissKey(slug), '1'); } catch (error) { /* sem sessionStorage */ }
}
