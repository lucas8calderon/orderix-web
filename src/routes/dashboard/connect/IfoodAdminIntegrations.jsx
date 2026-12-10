import React from 'react';
import { Alert, Box, Button, Typography } from '@mui/material';
import { PageHeader } from '../../../commons/components/PageHeader';
import { IfoodMark, IfoodTestNotice } from './ifoodUi';
import { IfoodSimulator } from './IfoodSimulator';

export function IfoodAdminIntegrations({ stores = [], storesLoading = false, storesError = '' }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Box>
      <PageHeader
        title="Integrações"
        description="iFood em ambiente de testes. O simulador gera pedido fictício na loja escolhida."
      />
      <IfoodTestNotice />
      {open ? (
        <IfoodSimulator
          variant="admin"
          stores={stores}
          storesLoading={storesLoading}
          storesError={storesError}
          onBack={() => setOpen(false)}
        />
      ) : (
        <Box sx={{ p: { xs: 2, sm: 3 }, border: '1px solid', borderColor: 'divider', borderRadius: 2, maxWidth: 720 }}>
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
            <IfoodMark />
            <Box>
              <Typography component="h2" sx={{ fontWeight: 700, fontSize: 20 }}>iFood</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                Entrada do master para gerar um pedido fictício. A loja só vê o simulador quando a conexão dela está habilitada e em modo MOCK. Aqui a API recusa loja desabilitada ou perfil de produção.
              </Typography>
            </Box>
          </Box>
          <Button variant="contained" sx={{ mt: 2, textTransform: 'none' }} onClick={() => setOpen(true)}>
            Abrir simulador
          </Button>
          {storesError ? <Alert sx={{ mt: 2 }} severity="error">{storesError}</Alert> : null}
        </Box>
      )}
    </Box>
  );
}
