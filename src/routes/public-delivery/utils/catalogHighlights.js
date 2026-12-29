const MAX_FEATURED = 12;

/** "Mais procurado": produtos marcados pela loja, na ordem de vendas que a API calcula. */
export function collectFeaturedProducts(catalog) {
  const byId = new Map();
  (catalog?.categories || []).forEach((category) => {
    (category.products || []).forEach((product) => {
      if (product.featuredRank > 0 && product.isAvailable !== false && product.sellable !== false) {
        byId.set(product.id, product);
      }
    });
  });
  return [...byId.values()].sort((a, b) => a.featuredRank - b.featuredRank).slice(0, MAX_FEATURED);
}

export function collectPromoBanners(catalog) {
  const raw = catalog?.promoBanners || catalog?.banners || catalog?.promotionalBanners;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, index) => {
      if (!item) return null;
      if (typeof item === 'string' && item.trim()) {
        return { id: `promo-${index}`, image: item.trim(), href: '', alt: '' };
      }
      const image = item.image || item.imageUrl || item.coverUrl || item.src;
      if (!image || !String(image).trim()) return null;
      return {
        id: item.id || `promo-${index}`,
        image: String(image).trim(),
        href: item.href || item.url || '',
        alt: item.alt || item.title || '',
      };
    })
    .filter(Boolean);
}

export function storeTypeLabel(catalog) {
  const value = catalog?.storeType || catalog?.establishmentType || catalog?.cuisine || catalog?.categoryLabel;
  if (typeof value !== 'string') return '';
  return value.trim();
}
