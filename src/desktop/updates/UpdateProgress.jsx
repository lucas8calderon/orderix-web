import React from 'react';
import { Box, LinearProgress, Typography } from '@mui/material';

export function formatMegabytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return '';
  return `${(value / 1048576).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`;
}

export function UpdateProgress({ progress }) {
  const known = Number.isFinite(progress?.percent);
  const size = progress?.total ? `${formatMegabytes(progress.transferred) || '0 MB'} de ${formatMegabytes(progress.total)}` : '';
  const speed = formatMegabytes(progress?.bytesPerSecond);
  return (
    <Box>
      <LinearProgress
        variant={known ? 'determinate' : 'indeterminate'}
        value={known ? progress.percent : undefined}
        aria-label="Progresso do download da atualização"
        sx={{ height: 6, borderRadius: 3, my: 1 }}
      />
      {known ? (
        <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {[`${progress.percent}%`, size, speed && `${speed}/s`].filter(Boolean).join(' · ')}
        </Typography>
      ) : null}
    </Box>
  );
}
