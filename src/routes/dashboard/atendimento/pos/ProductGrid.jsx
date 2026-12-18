import { Box, Typography } from '@mui/material';
import { ProductCard } from './ProductCard';

const gridSx = {
  listStyle: 'none',
  p: 0,
  m: 0,
  display: 'grid',
  // Colunas pela largura real da área de produtos, não pela resolução do monitor.
  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, var(--pos-card-min, 220px)), 1fr))',
  gap: 'var(--pos-gap, 12px)',
};

const listSx = {
  ...gridSx,
  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))',
  gap: 'calc(var(--pos-gap, 12px) / 2)',
};

function Cards({ products, highlightedId, onAdd, label, view, showImages }) {
  return (
    <Box component="ul" aria-label={label} sx={view === 'list' ? listSx : gridSx}>
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          highlighted={String(highlightedId) === String(product.id)}
          onAdd={onAdd}
          view={view}
          showImage={showImages && view !== 'list'}
        />
      ))}
    </Box>
  );
}

export function ProductGrid({ products, highlightedId, query, categorySelected, onAdd, view = 'cards', showImages = true }) {
  if (!products.length) {
    const message = query.trim()
      ? `Nenhum produto encontrado para “${query.trim()}”.`
      : categorySelected
        ? 'Nenhum produto nesta categoria.'
        : 'Nenhum produto disponível nesta loja.';
    return (
      <Typography aria-live="polite" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
        {message}
      </Typography>
    );
  }

  return <Cards products={products} highlightedId={highlightedId} onAdd={onAdd} label="Produtos" view={view} showImages={showImages} />;
}
