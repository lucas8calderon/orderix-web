import { useEffect, useId } from 'react';

/**
 * Registro do que não pode ser cortado por um reinício da Weper Desktop (carrinho, pagamento,
 * caixa, formulário, envio ao servidor). As telas só marcam e desmarcam; no navegador ninguém lê
 * e nada muda. Quem leva ao processo principal é o operationReporter.
 */
const active = new Map();
const listeners = new Set();

export function setOperation(id, kind) {
  if (kind ? active.get(id) === kind : !active.has(id)) return;
  if (kind) active.set(id, kind);
  else active.delete(id);
  listeners.forEach((listener) => listener());
}

export function currentOperations() {
  return [...new Set(active.values())].sort();
}

export function onOperationsChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Enquanto `on` for verdadeiro e a tela estiver montada, a atualização não reinicia o app. */
export function useOperationGuard(kind, on) {
  const id = useId();
  useEffect(() => {
    setOperation(id, on ? kind : null);
    return () => setOperation(id, null);
  }, [id, kind, on]);
}
