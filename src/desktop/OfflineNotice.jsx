import React, { useEffect, useState } from 'react';
import { Button, Dialog, Typography } from '@mui/material';
import WifiOffOutlinedIcon from '@mui/icons-material/WifiOffOutlined';

const secondsUntil = (at) => (at ? Math.max(0, Math.ceil((at - Date.now()) / 1000)) : null);

/**
 * Aviso que cobre a tela enquanto a Weper Desktop está sem conexão. É um Dialog do MUI para o foco
 * ficar preso nele (um Enter na tela de trás não lança pedido sem servidor), mesmo com outro diálogo
 * aberto por baixo, e voltar para onde o operador estava quando a conexão retornar.
 */
export function OfflineNotice({ online, retryAt, onRetry }) {
  const [seconds, setSeconds] = useState(() => secondsUntil(retryAt));

  useEffect(() => {
    setSeconds(secondsUntil(retryAt));
    if (!retryAt) return undefined;
    const timer = window.setInterval(() => setSeconds(secondsUntil(retryAt)), 1000);
    return () => window.clearInterval(timer);
  }, [retryAt]);

  return (
    <Dialog
      open
      aria-labelledby="desktop-offline-title"
      aria-describedby="desktop-offline-text"
      sx={{ zIndex: 2000 }}
      PaperProps={{ role: 'alertdialog', sx: { maxWidth: 440, borderRadius: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 1.5, textAlign: 'center', alignItems: 'center' } }}
    >
      <WifiOffOutlinedIcon sx={{ fontSize: 40, color: 'primary.main' }} />
      <Typography id="desktop-offline-title" component="h2" variant="h6">
        {online ? 'Sem conexão com a Weper' : 'Sem internet'}
      </Typography>
      <Typography id="desktop-offline-text" variant="body2">
        A Weper Desktop precisa de internet para vender, receber pedidos e imprimir. As operações ficam pausadas até a conexão voltar; nada é feito sem o servidor.
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {seconds ? `Nova tentativa em ${seconds} s` : 'Tentando reconectar…'}
      </Typography>
      <Button autoFocus variant="contained" onClick={onRetry} sx={{ textTransform: 'none' }}>
        Tentar agora
      </Button>
    </Dialog>
  );
}
