'use strict';

/** Lembra chaves por um tempo: o mesmo pedido não vira duas notificações (duas janelas, reconexão). */
function createDedupe({ ttlMs = 10 * 60 * 1000, max = 500, clock = () => Date.now() } = {}) {
  const seen = new Map();
  return {
    firstTime(key) {
      const time = clock();
      seen.forEach((at, item) => { if (time - at > ttlMs) seen.delete(item); });
      if (seen.has(key)) return false;
      seen.set(key, time);
      if (seen.size > max) seen.delete(seen.keys().next().value);
      return true;
    },
  };
}

module.exports = { createDedupe };
