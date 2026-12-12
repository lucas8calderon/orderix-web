'use strict';

const WINDOW_MS = 5 * 60 * 1000;
const MAX_RELOADS = 3;

/**
 * Decide se a tela que caiu recarrega sozinha. Queda isolada: recarrega. Quedas em sequência:
 * para e pergunta ao operador, porque recarregar sem fim deixa o computador travado e sem aviso.
 * Pura (recebe o relógio) para poder ser testada.
 */
function createCrashGuard({ maxReloads = MAX_RELOADS, windowMs = WINDOW_MS, now = () => Date.now() } = {}) {
  let crashes = [];
  return {
    shouldReload() {
      const time = now();
      crashes = crashes.filter((at) => time - at < windowMs);
      crashes.push(time);
      return crashes.length <= maxReloads;
    },
    reset() {
      crashes = [];
    },
  };
}

module.exports = { createCrashGuard, MAX_RELOADS, WINDOW_MS };
