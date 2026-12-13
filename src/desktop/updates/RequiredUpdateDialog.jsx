import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { currentOperations } from '../operationGuard';
import { PendingOperationsAlert } from './PendingOperationsAlert';
import { ReleaseNotes } from './ReleaseNotes';

const ATTEMPT_KEY = 'weper.desktop.updateAttempt';
const OPENING_MS = 60 * 1000;
export const IDLE_MS = 2 * 60 * 1000;
const ACTIVITY = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];

const readAttempt = () => { try { return localStorage.getItem(ATTEMPT_KEY); } catch { return null; } };
const saveAttempt = (version) => { try { localStorage.setItem(ATTEMPT_KEY, version); } catch { /* sem armazenamento */ } };

/**
 * Hora de exigir a atualização: logo ao abrir o app ou depois de 2 min sem uso, e só sem operação em
 * andamento nesta janela. Assim a caixa nunca aparece no meio de uma venda.
 */
export function useRequiredUpdate(ready) {
  const [open, setOpen] = useState(false);
  const askedAtOpening = useRef(false);
  useEffect(() => {
    if (!ready) {
      setOpen(false);
      return undefined;
    }
    if (open) return undefined;
    let last = Date.now();
    const touch = () => { last = Date.now(); };
    const check = () => {
      if (!currentOperations().length && Date.now() - last >= IDLE_MS) setOpen(true);
    };
    if (!askedAtOpening.current && performance.now() < OPENING_MS && !currentOperations().length) {
      askedAtOpening.current = true;
      setOpen(true);
      return undefined;
    }
    ACTIVITY.forEach((name) => window.addEventListener(name, touch, { capture: true, passive: true }));
    const timer = window.setInterval(check, 5000);
    return () => {
      ACTIVITY.forEach((name) => window.removeEventListener(name, touch, { capture: true }));
      window.clearInterval(timer);
    };
  }, [ready, open]);
  return [open, () => setOpen(false)];
}

/**
 * Atualização obrigatória com o que mudou. Não fecha por Esc nem clicando fora. A saída só aparece
 * quando algo precisa ser concluído antes ou quando a instalação já falhou: a loja nunca fica presa.
 */
export function RequiredUpdateDialog({ status, blocked, install, onRelease }) {
  const [failedBefore] = useState(() => readAttempt() === status.available);
  const installing = status.state === 'installing';
  const canLeave = !installing && Boolean(blocked || status.error || failedBefore);

  const start = async () => {
    if (await install()) saveAttempt(status.available);
  };

  return (
    <Dialog open aria-labelledby="desktop-update-title" PaperProps={{ sx: { width: '100%', maxWidth: 600, borderRadius: 2 } }}>
      <DialogTitle id="desktop-update-title" sx={{ pb: 0.5 }}>Sua Weper está pronta para atualizar!</DialogTitle>
      <DialogContent>
        <Typography color="text.secondary" sx={{ mb: 2.5 }}>
          A versão {status.available} já foi baixada. A Weper fecha e volta sozinha em cerca de um minuto, com suas configurações mantidas.
        </Typography>
        {status.notes ? <ReleaseNotes text={status.notes} /> : null}
        <PendingOperationsAlert messages={blocked} />
        {status.error || failedBefore ? (
          <Alert severity="warning" sx={{ mt: 2 }}>
            {status.error || 'A última tentativa não foi concluída. Tente de novo ou continue usando e fale com o suporte.'}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        {canLeave ? <Button onClick={onRelease} sx={{ textTransform: 'none' }}>{blocked ? 'Voltar e concluir' : 'Continuar usando'}</Button> : null}
        <Button variant="contained" disableElevation onClick={start} disabled={installing} sx={{ textTransform: 'none' }}>
          {installing ? 'Atualizando…' : 'Atualizar e reiniciar'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
