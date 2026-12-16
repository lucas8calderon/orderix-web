'use strict';

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);

/**
 * Endereço do canal de atualização. Só HTTPS, sem usuário/senha nem query. O endereço local
 * (http://127.0.0.1) existe para o teste de homologação e nunca vale em produção.
 * Devolve a URL sem barra no fim, ou null quando ela não serve.
 */
function normalizeFeedUrl(value, { allowLoopback = false } = {}) {
  if (typeof value !== 'string' || !value.trim()) return null;
  let url;
  try { url = new URL(value.trim()); } catch { return null; }
  const loopback = allowLoopback && url.protocol === 'http:' && LOOPBACK.has(url.hostname);
  if (url.protocol !== 'https:' && !loopback) return null;
  if (url.username || url.password || url.search || url.hash) return null;
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
}

module.exports = { normalizeFeedUrl };
