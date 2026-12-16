import React, { useState } from 'react';
import { Alert, Box, Button, IconButton, Paper, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useDesktopUpdate } from './useDesktopUpdate';
import { UpdateProgress } from './UpdateProgress';
import { PendingOperationsAlert } from './PendingOperationsAlert';
import { RequiredUpdateDialog, useRequiredUpdate } from './RequiredUpdateDialog';

/** O que o operador já fechou nesta abertura do app; trocar de tela não traz o aviso de volta. */
const dismissed = new Set();

/**
 * Faixa discreta acima do conteúdo. Fica no fluxo da página de propósito: flutuando, cobria produtos do
 * balcão. Não bloqueia a tela nem rouba o foco. Falha automática não aparece
 * aqui: só a tela "Sobre a Weper", aberta pelo operador, mostra erro de verificação.
 */
export function DesktopUpdateNotice({ onOpenAbout }) {
  const { status, blocked, clearBlocked, install, postpone } = useDesktopUpdate();
  const [, refresh] = useState(0);
  const [gaveUp, setGaveUp] = useState(false);

  const state = status?.state;
  const [required, release] = useRequiredUpdate(state === 'ready' || state === 'installing');
  const updated = Boolean(status?.updatedFrom) && !['available', 'downloading', 'ready', 'installing'].includes(state);
  const view = updated ? 'updated' : state;
  // Fechar durante o download vale para o download inteiro; o "pronta" ainda aparece.
  const key = view === 'updated' ? `updated:${status.version}` : `${view === 'ready' ? 'ready' : 'download'}:${status?.available}`;
  const visible = ['available', 'downloading', 'ready', 'installing', 'updated'].includes(view)
    && !dismissed.has(key)
    && !(view === 'ready' && status.postponed);
  if (required) {
    const leave = () => {
      clearBlocked();
      release();
      // Com falha, insistir não resolve: só volta a exigir quando o app for aberto de novo.
      if (!blocked) setGaveUp(true);
    };
    if (!gaveUp) return <RequiredUpdateDialog status={status} blocked={blocked} install={install} onRelease={leave} />;
  }
  if (!visible) return null;

  const dismiss = () => {
    dismissed.add(key);
    refresh((value) => value + 1);
  };

  return (
    <Paper
      component="section"
      role="status"
      aria-label="Atualização da Weper"
      elevation={0}
      sx={{
        flexShrink: 0,
        mb: 2,
        px: 2,
        py: 1.5,
        borderRadius: 2,
        border: '1px solid var(--color-border)',
        backgroundColor: 'var(--color-surface)',
        backgroundImage: 'none',
        color: 'var(--color-text-primary)',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 3, rowGap: 1 }}>
        <Box sx={{ flex: '1 1 320px', minWidth: 0 }}>
          {view === 'available' ? (
            <>
              <Title>Uma nova versão está disponível</Title>
              <Text>Estamos preparando melhorias para tornar sua experiência com a Weper ainda melhor.</Text>
            </>
          ) : null}
          {view === 'downloading' ? (
            <>
              <Title>Baixando atualização</Title>
              <Text>Você pode continuar utilizando a Weper normalmente enquanto preparamos sua atualização.</Text>
            </>
          ) : null}
          {view === 'ready' || view === 'installing' ? (
            <>
              <Title>Sua Weper está pronta para atualizar!</Title>
              <Text>Uma nova versão foi baixada e está pronta para instalação. A Weper fecha e volta sozinha em cerca de um minuto.</Text>
            </>
          ) : null}
          {view === 'updated' ? (
            <>
              <Title>Sua Weper foi atualizada</Title>
              <Text>Você está utilizando a versão {status.version}.</Text>
            </>
          ) : null}
        </Box>

        {view === 'available' ? <Typography variant="body2" sx={{ fontWeight: 600 }}>Versão disponível: {status.available}</Typography> : null}
        {view === 'downloading' ? <Box sx={{ width: 260 }}><UpdateProgress progress={status.progress} /></Box> : null}
        {view === 'ready' || view === 'installing' ? (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button onClick={postpone} disabled={view === 'installing'} sx={{ textTransform: 'none' }}>Reiniciar depois</Button>
            <Button variant="contained" disableElevation onClick={install} disabled={view === 'installing'} sx={{ textTransform: 'none' }}>
              {view === 'installing' ? 'Atualizando…' : 'Atualizar e reiniciar'}
            </Button>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {view === 'updated' && status.installedNotes ? (
              <Button onClick={() => { dismiss(); onOpenAbout?.(); }} sx={{ textTransform: 'none' }}>Ver novidades</Button>
            ) : null}
            <IconButton aria-label="Fechar aviso" onClick={dismiss}><CloseIcon fontSize="small" /></IconButton>
          </Box>
        )}
      </Box>
      <PendingOperationsAlert messages={blocked} />
      {view === 'ready' && status.error ? <Alert severity="warning" sx={{ mt: 1.5 }}>{status.error}</Alert> : null}
    </Paper>
  );
}

function Title({ children }) {
  return <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, lineHeight: 1.4 }}>{children}</Typography>;
}

function Text({ children }) {
  return <Typography variant="body2" color="text.secondary">{children}</Typography>;
}

export default DesktopUpdateNotice;
