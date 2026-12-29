import MenuItemPlaceholder from '../../../commons/menuPlaceholder/MenuItemPlaceholder';
import { isUserProvidedImage } from '../../dashboard/menu/utils/defaultMenuImage';
import { resolveDeliveryImage } from '../utils/resolveDeliveryImage';
import { priceText } from './DeliveryRecommendations';

const TITLE = 'Mais procurado';

export default function DeliveryFeaturedRow({ products, categoryNameByProduct, isDisabled, onOpen }) {
  if (!products?.length) return null;

  return (
    <section className="delivery-featured" aria-label={TITLE}>
      <div className="delivery-section-head">
        <h2 className="delivery-section-title">{TITLE}</h2>
      </div>
      <div className="delivery-featured-scroller">
        {products.map((product, index) => (
          <button
            key={product.id}
            type="button"
            className="delivery-featured-card"
            onClick={() => onOpen(product)}
            disabled={Boolean(isDisabled?.(product))}
          >
            <div className="delivery-featured-media">
              {isUserProvidedImage(product.image) ? (
                <img src={resolveDeliveryImage(product.image)} alt="" loading="lazy" decoding="async" />
              ) : (
                <MenuItemPlaceholder
                  categoryName={categoryNameByProduct?.get(product.id)}
                  productName={product.name}
                />
              )}
              {index < 3 ? (
                <span className={`delivery-featured-medal is-${index + 1}`} aria-label={`${index + 1}º lugar`}>
                  {index + 1}
                </span>
              ) : null}
            </div>
            <span className="delivery-featured-price">{priceText(product)}</span>
            <span className="delivery-featured-name">{product.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
