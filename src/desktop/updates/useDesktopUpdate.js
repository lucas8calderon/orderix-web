import { useCallback, useEffect, useState } from 'react';
import { getDesktop } from '../desktopBridge';

const PENDING_TEXT = {
  cart: 'Há um carrinho com itens que ainda não foram enviados.',
  payment: 'Há um pagamento aberto.',
  cash: 'Há um movimento de caixa em andamento.',
  form: 'Há alterações que ainda não foram salvas.',
  saving: 'Uma operação está sendo enviada ao servidor.',
  printing: 'Há comandas na fila de impressão.',
};

export function pendingMessages(pending) {
  return (pending || []).map((kind) => PENDING_TEXT[kind]).filter(Boolean);
}

/**
 * Estado da atualização, que vive no processo principal da Weper Desktop. Aqui só se lê o estado e
 * se pede uma ação: endereço, versão e arquivo nunca saem do React. No navegador, `status` é null.
 */
export function useDesktopUpdate() {
  const updates = getDesktop()?.updates;
  const [status, setStatus] = useState(null);
  const [blocked, setBlocked] = useState(null);

  useEffect(() => {
    const desktop = getDesktop();
    if (!desktop?.updates) return undefined;
    let alive = true;
    const apply = (next) => { if (alive && next) setStatus(next); };
    const off = desktop.on('update-status', apply);
    desktop.updates.status().then(apply).catch(() => {});
    return () => {
      alive = false;
      off();
    };
  }, []);

  const state = status?.state;
  useEffect(() => { if (state !== 'ready') setBlocked(null); }, [state]);

  const ask = useCallback((action) => updates?.[action]?.().then(setStatus).catch(() => {}), [updates]);
  const install = useCallback(async () => {
    setBlocked(null);
    try {
      const result = await updates.install();
      if (!result?.started) {
        const messages = pendingMessages(result?.pending);
        setBlocked(messages.length ? messages : ['A Weper está ocupada agora. Tente de novo em instantes.']);
      }
      return Boolean(result?.started);
    } catch {
      setBlocked(['Não foi possível iniciar a atualização. Tente de novo.']);
      return false;
    }
  }, [updates]);

  return {
    status,
    blocked,
    clearBlocked: useCallback(() => setBlocked(null), []),
    install,
    check: useCallback(() => ask('check'), [ask]),
    download: useCallback(() => ask('download'), [ask]),
    postpone: useCallback(() => ask('postpone'), [ask]),
  };
}
