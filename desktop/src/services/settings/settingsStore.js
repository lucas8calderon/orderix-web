'use strict';

const crypto = require('node:crypto');
const os = require('node:os');
const path = require('node:path');
const { readJson, writeJsonAtomic } = require('./jsonFile');
const { sanitizeApp, sanitizePrinting, isValidStoreKey, defaultPrinting } = require('./schema');

/**
 * Configurações locais: comportamento do app (global) e impressão (por loja), mais o id deste
 * computador. Ficam em %APPDATA%/Weper Desktop/settings.json, que o instalador preserva nas
 * atualizações e a desinstalação não apaga.
 */
function createSettingsStore(userDataDir, { onChange } = {}) {
  const file = path.join(userDataDir, 'settings.json');
  const raw = readJson(file, {});
  const state = {
    version: 1,
    deviceId: typeof raw.deviceId === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(raw.deviceId) ? raw.deviceId : crypto.randomUUID(),
    deviceLabel: typeof raw.deviceLabel === 'string' && raw.deviceLabel.trim() ? raw.deviceLabel.trim().slice(0, 80) : os.hostname().slice(0, 80),
    app: sanitizeApp(raw.app),
    stores: {},
    windows: raw.windows && typeof raw.windows === 'object' ? raw.windows : {},
    updates: raw.updates && typeof raw.updates === 'object' ? { lastCheckAt: raw.updates.lastCheckAt || null } : { lastCheckAt: null },
  };
  if (raw.stores && typeof raw.stores === 'object') {
    Object.entries(raw.stores).forEach(([storeId, value]) => {
      if (isValidStoreKey(storeId)) state.stores[storeId] = { printing: sanitizePrinting(value?.printing) };
    });
  }

  let timer = null;
  const persist = () => {
    clearTimeout(timer);
    timer = setTimeout(flush, 200);
  };
  function flush() {
    clearTimeout(timer);
    timer = null;
    try { writeJsonAtomic(file, state); } catch { /* o próximo ajuste tenta de novo */ }
  }
  persist();

  return {
    file,
    flush,
    deviceId: () => state.deviceId,
    deviceLabel: () => state.deviceLabel,
    getApp: () => ({ ...state.app }),
    setApp(patch) {
      state.app = sanitizeApp({ ...state.app, ...(patch && typeof patch === 'object' ? patch : {}) }, state.app);
      persist();
      onChange?.('app', state.app);
      return { ...state.app };
    },
    getPrinting(storeId) {
      const key = String(storeId);
      if (!isValidStoreKey(key)) return defaultPrinting();
      return sanitizePrinting(state.stores[key]?.printing);
    },
    setPrinting(storeId, printing) {
      const key = String(storeId);
      if (!isValidStoreKey(key)) throw new Error('Loja inválida.');
      const current = state.stores[key]?.printing;
      state.stores[key] = { printing: sanitizePrinting(printing, current) };
      persist();
      onChange?.('printing', { storeId: key });
      return state.stores[key].printing;
    },
    getWindowState: (key) => state.windows[key] || null,
    setWindowState(key, value) {
      state.windows[key] = value;
      persist();
    },
    getUpdates: () => ({ ...state.updates }),
    setLastUpdateCheck(at) {
      state.updates.lastCheckAt = at;
      persist();
    },
  };
}

module.exports = { createSettingsStore };
