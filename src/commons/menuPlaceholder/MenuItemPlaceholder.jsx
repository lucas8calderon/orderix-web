import { CATEGORY_ICON_COMPONENTS, categoryIconKey } from './categoryIcon';
import './MenuItemPlaceholder.css';

/**
 * Ocupa o lugar da foto de um produto sem imagem no cardápio público:
 * um ícone da categoria sobre o azul claro da Weper.
 */
export default function MenuItemPlaceholder({ categoryName, productName, className = '' }) {
  const key = categoryIconKey(categoryName, productName);
  const Icon = CATEGORY_ICON_COMPONENTS[key];
  return (
    <div
      className={['menu-item-placeholder', className].filter(Boolean).join(' ')}
      data-icon={key}
      aria-hidden="true"
    >
      <Icon className="menu-item-placeholder__icon" strokeWidth={1.6} />
    </div>
  );
}
