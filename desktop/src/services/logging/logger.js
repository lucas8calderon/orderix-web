'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { redact } = require('./redact');

const MAX_BYTES = 2 * 1024 * 1024;
const KEEP_FILES = 3;

/**
 * Log local em arquivo, sempre passando pelo redact. Gira em 2 MB e guarda 3 arquivos.
 * Escrita síncrona curta: só eventos de operação, nunca o conteúdo da comanda.
 */
function createLogger(dir) {
  const file = path.join(dir, 'weper-desktop.log');
  try { fs.mkdirSync(dir, { recursive: true }); } catch { /* sem pasta, só console */ }

  function rotate() {
    try {
      if (fs.statSync(file).size < MAX_BYTES) return;
      for (let index = KEEP_FILES - 1; index >= 1; index -= 1) {
        const from = index === 1 ? file : `${file}.${index - 1}`;
        if (fs.existsSync(from)) fs.renameSync(from, `${file}.${index}`);
      }
    } catch { /* arquivo ainda não existe */ }
  }

  function write(level, message, data) {
    const line = JSON.stringify({ at: new Date().toISOString(), level, message: redact(message), data: data === undefined ? undefined : redact(data) });
    if (process.env.WEPER_DESKTOP_DEBUG) console.log(line);
    try {
      rotate();
      fs.appendFileSync(file, `${line}\n`, 'utf8');
    } catch { /* disco cheio ou sem permissão: segue sem log */ }
  }

  return {
    file,
    dir,
    info: (message, data) => write('info', message, data),
    warn: (message, data) => write('warn', message, data),
    error: (message, data) => write('error', message, data),
  };
}

module.exports = { createLogger };
