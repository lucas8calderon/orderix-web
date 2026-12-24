import { Box, Skeleton } from '@mui/material';

/** Enquanto a página comercial baixa. Nenhum valor aparece antes da resposta do servidor. */
export function ConnectOfferSkeleton() {
  return (
    <Box role="status" aria-label="Carregando o Weper Connect" sx={{ display: 'grid', gap: 4, gridTemplateColumns: { xs: '1fr', lg: '1fr 30%' } }}>
      <Box sx={{ display: 'grid', gap: 2, alignContent: 'start' }}>
        <Skeleton variant="rounded" height={88} />
        <Skeleton variant="text" width="80%" />
        <Skeleton variant="rounded" height={360} />
      </Box>
      <Skeleton variant="rounded" height={480} />
    </Box>
  );
}
