import AddIcon from '@mui/icons-material/Add';
import { Box, IconButton, Typography } from '@mui/material';
import { formatCurrency } from '../../../../services/accessControl';
import MenuImage from '../../../../commons/menuPlaceholder/MenuImage';
import { formatProductPrice } from '../../menu/utils/productVariations';
import { canAddProduct, productCode, productNeedsCustomization, scheduleTag } from './catalogView';

function productSummary(product) {
  return String(product?.observation || product?.description || '').trim();
}

export function ProductCard({ product, highlighted = false, onAdd, view = 'cards', showImage = true }) {
  const list = view === 'list';
  const sellable = canAddProduct(product);
  const code = productCode(product);
  const summary = productSummary(product);
  const custom = productNeedsCustomization(product);
  const tag = sellable ? scheduleTag(product) : null;
  const actionLabel = sellable
    ? (custom ? `Personalizar ${product.name}` : `Adicionar ${product.name}`)
    : `${product.name} indisponível`;

  return (
    <Box
      component="li"
      className={`counter-product ${highlighted ? 'is-added' : ''} ${sellable ? 'is-sellable' : ''} ${list ? 'is-list' : ''}`}
      // O card inteiro adiciona (ou abre as opções); o botão + continua sendo o controle acessível.
      onClick={sellable ? () => onAdd?.(product) : undefined}
      sx={{
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: list ? 1 : 1.25,
        minWidth: 0,
        minHeight: list ? 0 : 'var(--pos-card-h, 88px)',
        p: list ? '6px 8px 6px 12px' : 'calc(var(--pos-gap, 12px) * 0.75)',
        borderRadius: list ? '10px' : '14px',
        cursor: sellable ? 'pointer' : 'default',
        border: '1px solid',
        borderColor: highlighted ? 'var(--color-primary)' : 'var(--color-border)',
        backgroundColor: 'var(--color-surface)',
        opacity: sellable ? 1 : 0.72,
        boxShadow: highlighted ? '0 0 0 3px var(--color-primary-soft)' : 'var(--color-shadow)',
      }}
    >
      {showImage ? (
      <Box sx={{ position: 'relative', flex: '0 0 auto', width: 'var(--pos-card-media, 64px)', height: 'var(--pos-card-media, 64px)' }}>
        <MenuImage
          image={product.image}
          categoryName={product.categoryName}
          productName={product.name}
          sx={{
            display: 'block',
            width: 'var(--pos-card-media, 64px)',
            height: 'var(--pos-card-media, 64px)',
            objectFit: 'cover',
            borderRadius: '10px',
            backgroundColor: 'var(--color-surface-muted)',
          }}
        />
        {code ? (
          <Box
            component="span"
            title={code}
            sx={{
              position: 'absolute',
              left: 6,
              top: 6,
              maxWidth: 'calc(100% - 12px)',
              px: 0.6,
              py: 0.15,
              borderRadius: '6px',
              fontSize: 11,
              fontWeight: 700,
              lineHeight: 1.3,
              color: '#fff',
              bgcolor: 'rgba(15, 23, 42, 0.9)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {code}
          </Box>
        ) : null}
      </Box>
      ) : null}

      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography
          title={product.name}
          sx={{
            fontWeight: 700,
            fontSize: 14,
            lineHeight: 1.3,
            color: 'var(--color-text-primary)',
            display: '-webkit-box',
            WebkitLineClamp: list ? 1 : 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            wordBreak: 'break-word',
          }}
        >
          {!showImage && code ? (
            <Box component="span" sx={{ mr: 0.75, fontSize: 12, fontWeight: 700, color: 'var(--color-text-secondary)' }}>{code}</Box>
          ) : null}
          {product.name}
        </Typography>
        {!sellable ? (
          <Typography sx={{ mt: 0.25, fontSize: 12, fontWeight: 700, lineHeight: 1.3, color: 'var(--status-danger-text)' }}>
            Indisponível
          </Typography>
        ) : null}
        {tag ? (
          <Box
            component="span"
            title={tag.title}
            sx={{
              display: 'inline-block',
              mt: 0.25,
              px: 0.75,
              py: 0.1,
              borderRadius: '6px',
              fontSize: 11,
              fontWeight: 700,
              lineHeight: 1.5,
              color: 'var(--status-warning-text)',
              bgcolor: 'var(--status-warning-bg)',
            }}
          >
            {tag.label}
          </Box>
        ) : null}
        {summary && !list ? (
          <Typography
            title={summary}
            sx={{
              mt: 0.25,
              fontSize: 12,
              lineHeight: 1.35,
              color: 'var(--color-text-secondary)',
              display: '-webkit-box',
              WebkitLineClamp: 1,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              wordBreak: 'break-word',
            }}
          >
            {summary}
          </Typography>
        ) : null}
        <Typography sx={{ mt: 0.5, fontWeight: 800, fontSize: 15, lineHeight: 1.2, color: 'var(--color-text-primary)' }}>
          {formatProductPrice(product, formatCurrency)}
        </Typography>
      </Box>

      <IconButton
        aria-label={actionLabel}
        disabled={!sellable}
        onClick={(event) => {
          event.stopPropagation();
          onAdd?.(product);
        }}
        sx={{
          flex: '0 0 auto',
          width: list ? 32 : 36,
          height: list ? 32 : 36,
          bgcolor: 'var(--color-primary-fixed)',
          color: 'var(--color-primary)',
          '&:hover': { bgcolor: 'var(--color-primary)', color: 'var(--color-on-primary)' },
          '&.Mui-disabled': {
            bgcolor: 'var(--color-surface-muted)',
            color: 'var(--color-text-secondary)',
          },
        }}
      >
        <AddIcon fontSize="small" />
      </IconButton>
    </Box>
  );
}
