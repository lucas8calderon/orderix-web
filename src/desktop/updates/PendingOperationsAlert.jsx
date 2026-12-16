import React from 'react';
import { Alert, Box } from '@mui/material';

/** O que precisa terminar antes do reinício. A atualização continua baixada e esperando. */
export function PendingOperationsAlert({ messages }) {
  if (!messages?.length) return null;
  return (
    <Alert severity="warning" sx={{ mt: 1.5 }}>
      Conclua antes de atualizar:
      <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
        {messages.map((message) => <li key={message}>{message}</li>)}
      </Box>
    </Alert>
  );
}
