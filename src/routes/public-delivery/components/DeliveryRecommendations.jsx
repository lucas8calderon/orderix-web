import { useEffect, useRef, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { formatCurrency } from '../../../services/accessControl';
import MenuItemPlaceholder from '../../../commons/menuPlaceholder/MenuItemPlaceholder';
import { isUserProvidedImage } from '../../dashboard/menu/utils/defaultMenuImage';
import { fromPrice, highestPrices } from '../../dashboard/menu/utils/mandatoryChoices';
import { formatProductPrice } from '../../dashboard/menu/utils/productVariations';
import { resolveDeliveryImage } from '../utils/resolveDeliveryImage';
import './DeliveryRecommendations.css';

export function priceText(product) {
  return highestPrices(product).length
    ? `A partir de ${formatCurrency(fromPrice(product))}`
    : formatProductPrice(product, formatCurrency);
}

/** Carrossel da venda adicional. Sem produto elegível, não aparece nada. */
export default function DeliveryRecommendations({ title, subtitle, products, categoryNameByProduct, onAdd, onSeen }) {
  const track = useRef(null);
  const seen = useRef(onSeen);
  seen.current = onSeen;
  const [edges, setEdges] = useState({ start: true, end: true });
  const ids = products.map((product) => product.id).join(',');

  const measure = () => {
    const element = track.current;
    if (!element) return;
    setEdges({
      start: element.scrollLeft <= 4,
      end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 4,
    });
  };

  useEffect(() => {
    const element = track.current;
    if (!element) return undefined;
    measure();
    window.addEventListener('resize', measure);
    let observer = null;
    if (typeof window.IntersectionObserver === 'function') {
      // Só conta como exibido o card que o cliente realmente viu.
      observer = new window.IntersectionObserver((entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting).map((entry) => Number(entry.target.dataset.product));
        if (visible.length) seen.current(visible);
      }, { threshold: 0.6 });
      [...element.children].forEach((card) => observer.observe(card));
    }
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [ids]);

  if (!products.length) return null;

  const slide = (direction) => track.current?.scrollBy({ left: direction * track.current.clientWidth * 0.8, behavior: 'smooth' });

  return (
    <section className="delivery-recommendations" aria-label={title}>
      <div className="delivery-recommendations__head">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        {edges.start && edges.end ? null : (
          <div className="delivery-recommendations__arrows">
            <button type="button" onClick={() => slide(-1)} disabled={edges.start} aria-label="Ver recomendações anteriores"><ChevronLeftIcon fontSize="small" /></button>
            <button type="button" onClick={() => slide(1)} disabled={edges.end} aria-label="Ver mais recomendações"><ChevronRightIcon fontSize="small" /></button>
          </div>
        )}
      </div>
      <ul className="delivery-recommendations__track" ref={track} onScroll={measure}>
        {products.map((product) => (
          <li key={product.id} data-product={product.id} className="delivery-recommendations__card">
            <div className="delivery-recommendations__media">
              {isUserProvidedImage(product.image) ? (
                <img src={resolveDeliveryImage(product.image)} alt="" loading="lazy" decoding="async" />
              ) : (
                <MenuItemPlaceholder categoryName={categoryNameByProduct?.get(product.id)} productName={product.name} />
              )}
              <button type="button" onClick={() => onAdd(product)} aria-label={`Adicionar ${product.name}`}>
                <AddIcon fontSize="small" />
              </button>
            </div>
            <strong>{product.name}</strong>
            <span>{priceText(product)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
