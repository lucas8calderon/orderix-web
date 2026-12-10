'use strict';

/**
 * Origem de uma URL. O `URL` do Node devolve "null" para esquemas próprios (weper://app),
 * então a origem é montada com protocolo e host.
 */
function originOf(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.origin;
    if (!url.host) return null;
    return `${url.protocol}//${url.host}`;
  } catch {
    return null;
  }
}

module.exports = { originOf };
