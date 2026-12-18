import * as React from 'react';
import { createPortal } from 'react-dom';

/**
 * Espaço no cabeçalho do AppShell que uma tela pode ocupar (abas, caixa, atalhos).
 * Fora do AppShell, ou em tela estreita, o conteúdo aparece no próprio lugar.
 */
export const ShellHeaderSlotContext = React.createContext(null);

export const SIDEBAR_COLLAPSE_EVENT = 'weper:sidebar-collapse';

/** Pede ao AppShell para recolher (true) ou expandir (false) o menu lateral. */
export function requestSidebarCollapsed(collapsed) {
  window.dispatchEvent(new CustomEvent(SIDEBAR_COLLAPSE_EVENT, { detail: Boolean(collapsed) }));
}

export function ShellHeaderPortal({ children, inline = false }) {
  const slot = React.useContext(ShellHeaderSlotContext);
  const usePortal = Boolean(slot?.node) && !inline;
  const register = slot?.register;

  React.useEffect(() => {
    if (!usePortal || !register) return undefined;
    return register();
  }, [usePortal, register]);

  if (!usePortal) return children;
  return createPortal(children, slot.node);
}
