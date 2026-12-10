'use strict';

const fs = require('node:fs');
const path = require('node:path');

/** Leitura tolerante: arquivo ausente ou corrompido volta ao padrão (e o corrompido é guardado à parte). */
function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if (error && error.code !== 'ENOENT') {
      try { fs.renameSync(file, `${file}.corrompido-${Date.now()}`); } catch { /* segue com o padrão */ }
    }
    return fallback;
  }
}

/** Grava num temporário e renomeia: queda de energia não deixa meio arquivo. */
function writeJsonAtomic(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

module.exports = { readJson, writeJsonAtomic };
