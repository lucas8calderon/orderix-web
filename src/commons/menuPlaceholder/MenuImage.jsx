import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import MenuItemPlaceholder from './MenuItemPlaceholder';

const DEFAULT_IMAGE_SUFFIX = '/images/sem-imagem.jpg';

/** Foto cadastrada pela loja: nem vazia, nem a imagem padrão "sem imagem". */
export function hasMenuPhoto(image) {
  const value = typeof image === 'string' ? image.trim() : '';
  return Boolean(value) && !value.endsWith(DEFAULT_IMAGE_SUFFIX);
}

/**
 * Imagem de produto ou categoria no painel (PDV e cadastro do cardápio).
 * Sem foto, ou se ela não carregar, mostra o ícone da categoria, como no cardápio público.
 * `sx` e `className` valem para a foto e para o quadro do ícone, que ocupa o mesmo espaço.
 */
export default function MenuImage({ image, categoryName, productName, sx, className, alt = '' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [image]);

  if (hasMenuPhoto(image) && !failed) {
    return (
      <Box
        component="img"
        src={image.trim()}
        alt={alt}
        className={className}
        sx={sx}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <Box
      className={className}
      sx={[...(Array.isArray(sx) ? sx : [sx]), { position: 'relative', overflow: 'hidden' }]}
      data-menu-placeholder="true"
    >
      <MenuItemPlaceholder categoryName={categoryName} productName={productName} />
    </Box>
  );
}
