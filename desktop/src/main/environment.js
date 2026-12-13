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
const { normalizeFeedUrl } = require('../services/updates/feedUrl');

const APP_ORIGIN = 'weper://app';

function readBakedConfig(baseDir) {
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(baseDir, 'config', 'app-config.json'), 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Canal de atualização do app instalado. Vem só do que foi gravado no build: variável de ambiente
 * do Windows não desvia o app para outro servidor de instaladores.
 */
function resolveUpdates(base, baked) {
  if (!base.updates) return null;
  const input = baked.updates && typeof baked.updates === 'object' ? baked.updates : {};
  return {
    channel: base.updates.channel,
    url: normalizeFeedUrl(input.url, base.updates),
    signed: input.signed === true,
    allowUnsigned: base.updates.allowUnsigned || input.allowUnsigned === true,
  };
}

function resolveEnvironment({ isPackaged, env = process.env, baseDir = path.join(__dirname, '..', '..') } = {}) {
  const baked = isPackaged ? readBakedConfig(baseDir) : {};
  const requested = isPackaged ? baked.environment : (env.WEPER_DESKTOP_ENV || 'development');
  const name = Object.prototype.hasOwnProperty.call(ENVIRONMENTS, requested) ? requested : 'production';
  const base = ENVIRONMENTS[name];
  const apiBaseUrl = (!isPackaged && env.WEPER_DESKTOP_API_URL) || base.apiBaseUrl;
  const useDevServer = !isPackaged && name === 'development';
  return {
    name,
    label: base.label,
    identity: base.identity,
    apiBaseUrl,
    apiOrigin: safeOrigin(apiBaseUrl),
    rendererUrl: useDevServer ? base.rendererUrl : `${APP_ORIGIN}/`,
    appOrigin: useDevServer ? safeOrigin(base.rendererUrl) : APP_ORIGIN,
    useDevServer,
    updates: resolveUpdates(base, baked),
  };
}

function safeOrigin(value) {
  return originOf(value);
}

module.exports = { resolveEnvironment, APP_ORIGIN, ENVIRONMENTS };
