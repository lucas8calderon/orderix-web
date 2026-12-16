'use strict';

const environments = require('../config/environments.json');
const { normalizeFeedUrl } = require('../src/services/updates/feedUrl');

/**
 * Lê e valida as variáveis do build. É a mesma leitura para o build do React (que grava
 * config/app-config.json) e para o electron-builder (que gera o latest.yml): os dois não divergem.
 */
function readReleaseConfig(env = process.env) {
  const name = env.WEPER_DESKTOP_ENV || 'homolog';
  const target = environments[name];
  if (!target || name === 'development') {
    throw new Error(`Ambiente inválido para build: "${name}". Use homolog ou production.`);
  }
  const rawUrl = env.WEPER_DESKTOP_UPDATE_URL || '';
  const updateUrl = rawUrl ? normalizeFeedUrl(rawUrl, target.updates) : null;
  if (rawUrl && !updateUrl) {
    throw new Error('WEPER_DESKTOP_UPDATE_URL inválida: use https, sem usuário, senha ou parâmetros.');
  }
  return {
    name,
    label: target.label,
    apiBaseUrl: target.apiBaseUrl,
    identity: target.identity,
    channel: target.updates.channel,
    updateUrl,
    signed: Boolean(env.CSC_LINK || env.WIN_CSC_LINK),
    // Decisão explícita de quem publica; nunca é o padrão em produção.
    allowUnsigned: env.WEPER_DESKTOP_ALLOW_UNSIGNED_UPDATES === 'true',
    publisher: env.WEPER_DESKTOP_PUBLISHER || null,
  };
}

module.exports = { readReleaseConfig };
