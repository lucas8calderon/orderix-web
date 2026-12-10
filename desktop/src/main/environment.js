'use strict';

/**
 * Ambiente da Weper Desktop (desenvolvimento, homologação ou produção).
 * O instalador leva o nome do ambiente em config/app-config.json, gravado no build
 * (scripts/build-renderer.js). Nenhum segredo fica aqui: só URLs públicas.
 */
const path = require('node:path');
const fs = require('node:fs');
const ENVIRONMENTS = require('../../config/environments.json');
const { originOf } = require('./origin');

const APP_ORIGIN = 'weper://app';

function readBakedEnvironment(baseDir) {
  try {
    const raw = fs.readFileSync(path.join(baseDir, 'config', 'app-config.json'), 'utf8');
    const parsed = JSON.parse(raw);
    return typeof parsed?.environment === 'string' ? parsed.environment : null;
  } catch {
    return null;
  }
}

function resolveEnvironment({ isPackaged, env = process.env, baseDir = path.join(__dirname, '..', '..') } = {}) {
  const requested = isPackaged ? readBakedEnvironment(baseDir) : (env.WEPER_DESKTOP_ENV || 'development');
  const name = Object.prototype.hasOwnProperty.call(ENVIRONMENTS, requested) ? requested : 'production';
  const base = ENVIRONMENTS[name];
  const apiBaseUrl = (!isPackaged && env.WEPER_DESKTOP_API_URL) || base.apiBaseUrl;
  const useDevServer = !isPackaged && name === 'development';
  const updates = base.updates
    ? { ...base.updates, url: env.WEPER_DESKTOP_UPDATE_URL || base.updates.url || null }
    : null;
  return {
    name,
    label: base.label,
    apiBaseUrl,
    apiOrigin: safeOrigin(apiBaseUrl),
    rendererUrl: useDevServer ? base.rendererUrl : `${APP_ORIGIN}/`,
    appOrigin: useDevServer ? safeOrigin(base.rendererUrl) : APP_ORIGIN,
    useDevServer,
    updates,
  };
}

function safeOrigin(value) {
  return originOf(value);
}

module.exports = { resolveEnvironment, APP_ORIGIN, ENVIRONMENTS };
