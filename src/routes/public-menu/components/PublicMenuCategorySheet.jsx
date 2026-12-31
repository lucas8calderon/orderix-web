import { Drawer, IconButton } from '@mui/material';
import { ChevronRight, X } from 'lucide-react';
import { CATEGORY_ICON_COMPONENTS, categoryIconKey } from '../../../commons/menuPlaceholder/categoryIcon';
import { optionCountLabel } from '../utils/categoryGroups';

function CategoryIcon({ category }) {
  const label = [category.parentName, category.name].filter(Boolean).join(' ');
  const Icon = CATEGORY_ICON_COMPONENTS[categoryIconKey(label, category.products?.[0]?.name)];
  return <Icon size={20} strokeWidth={1.8} aria-hidden="true" />;
}

export default function PublicMenuCategorySheet({
  open,
  categories,
  activeId,
  onClose,
  onSelect,
}) {
  return (
    <Drawer
      anchor="bottom"
      open={open}
      onClose={onClose}
      PaperProps={{
        className: 'public-menu-cat-sheet',
        role: 'dialog',
        'aria-modal': true,
        'aria-labelledby': 'public-menu-cat-sheet-title',
      }}
    >
      <div className="public-menu-cat-sheet-handle" aria-hidden="true" />
      <div className="public-menu-cat-sheet-head">
        <div>
          <h2 id="public-menu-cat-sheet-title" className="public-menu-cat-sheet-title">
            Categorias do cardápio
          </h2>
          <p className="public-menu-cat-sheet-copy">Toque para ir direto à seção</p>
        </div>
        <IconButton onClick={onClose} aria-label="Fechar categorias" size="small">
          <X size={20} />
        </IconButton>
      </div>

      <ul className="public-menu-cat-sheet-list">
        {(categories || []).map((category) => {
          const active = String(category.id) === String(activeId);
          const count = category.products?.length || 0;
          return (
            <li key={category.id}>
              <button
                type="button"
                className={`public-menu-cat-sheet-item${active ? ' is-active' : ''}`}
                onClick={() => onSelect(category.id)}
                aria-current={active ? 'true' : undefined}
              >
                <span className="public-menu-cat-sheet-icon">
                  <CategoryIcon category={category} />
                </span>
                <span className="public-menu-cat-sheet-text">
                  <span className="public-menu-cat-sheet-name">{category.name}</span>
                  {category.parentName ? (
                    <span className="public-menu-cat-sheet-parent">{category.parentName}</span>
                  ) : null}
                  <span className="public-menu-cat-sheet-count">{optionCountLabel(count)}</span>
                </span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </Drawer>
  );
}
