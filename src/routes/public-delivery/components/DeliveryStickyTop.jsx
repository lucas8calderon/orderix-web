import { useEffect, useRef, useState } from 'react';
import { resolveDeliveryImage, storeInitials } from '../utils/resolveDeliveryImage';
import DeliveryMenuSearch from './DeliveryMenuSearch';

/** Busca que gruda no topo ao rolar. Grudada, mostra também a logo da loja, que leva de volta ao início. */
export default function DeliveryStickyTop({ catalog, query, onQueryChange }) {
  const sentinelRef = useRef(null);
  const [stuck, setStuck] = useState(false);
  const logoSrc = catalog?.logoUrl || catalog?.logo || catalog?.storeLogo;

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      setStuck(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, []);

  const search = (value) => {
    onQueryChange(value);
    // A lista encolhe ao buscar no meio do cardápio: volta para o primeiro resultado.
    if (stuck) sentinelRef.current?.scrollIntoView?.({ block: 'start' });
  };

  return (
    <>
      <div ref={sentinelRef} className="delivery-sticky-sentinel" aria-hidden="true" />
      <div className={`delivery-sticky-top${stuck ? ' is-stuck' : ''}`}>
        <button
          type="button"
          className="delivery-sticky-logo"
          aria-label={`${catalog?.storeName || 'Loja'}: voltar ao início`}
          aria-hidden={!stuck}
          tabIndex={stuck ? 0 : -1}
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          {logoSrc ? <img src={resolveDeliveryImage(logoSrc)} alt="" /> : <span>{storeInitials(catalog?.storeName)}</span>}
        </button>
        <DeliveryMenuSearch value={query} onChange={search} />
      </div>
    </>
  );
}
