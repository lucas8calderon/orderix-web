'use strict';

/**
 * Operações que não podem ser cortadas por um reinício. Cada janela informa as suas (o React sabe
 * do carrinho e do pagamento); a fila de impressão é conferida direto aqui.
 */
const KINDS = Object.freeze(['cart', 'payment', 'cash', 'form', 'saving']);

function createOperationGuard({ queue }) {
  const byWindow = new Map();

  return {
    /** Lista completa da janela: substitui a anterior. */
    report(windowId, kinds) {
      const valid = [...new Set(kinds)].filter((kind) => KINDS.includes(kind));
      if (valid.length) byWindow.set(windowId, valid);
      else byWindow.delete(windowId);
    },
    forget: (windowId) => byWindow.delete(windowId),
    pending() {
      const found = new Set();
      byWindow.forEach((kinds) => kinds.forEach((kind) => found.add(kind)));
      const list = KINDS.filter((kind) => found.has(kind));
      if (queue.hasWork()) list.push('printing');
      return list;
    },
  };
}

module.exports = { createOperationGuard, KINDS };
