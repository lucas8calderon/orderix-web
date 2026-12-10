'use strict';

const { originOf } = require('./origin');

/**
 * O que a janela da Weper pode abrir.
 * - Dentro do app: só a origem do próprio app.
 * - Fora: só https (e mailto/tel), sempre no navegador padrão. Nada de file:, javascript:, data:.
 */
function isAppUrl(url, appOrigin) {
  return Boolean(appOrigin) && originOf(url) === appOrigin;
}

function isSafeExternalUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol === 'mailto:' || parsed.protocol === 'tel:') return true;
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  return Boolean(parsed.hostname);
}

/** Janela em branco que a própria página preenche (impressão do QR em A4). */
function isBlankPopup(url) {
  return url === '' || url === 'about:blank';
}

module.exports = { isAppUrl, isSafeExternalUrl, isBlankPopup };
