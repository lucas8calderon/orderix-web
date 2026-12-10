'use strict';

const { app } = require('electron');
const { EVENTS } = require('../../ipc/channels');

const SIX_HOURS = 6 * 60 * 60 * 1000;

/**
 * Atualização automática com electron-updater (provedor genérico: latest.yml + instalador).
 *
 * - Desligada enquanto o ambiente não tiver URL de distribuição (config/environments.json ou
 *   WEPER_DESKTOP_UPDATE_URL). Produção também exige instalador assinado (allowUnsigned=false).
 * - Baixa em segundo plano e instala ao fechar o app, ou quando o operador manda instalar.
 *   Nunca reinicia sozinho no meio de uma venda.
 * - A integridade do arquivo baixado é conferida pelo sha512 do latest.yml; com certificado,
 *   o electron-updater também confere a assinatura do instalador.
 */
function createUpdateService({ env, settings, windows, notifications, logger, isSigned = false }) {
  const config = env.updates;
  let status = { state: 'idle', version: app.getVersion(), lastCheckAt: settings.getUpdates().lastCheckAt, progress: null, available: null, error: null };
  let updater = null;
  let timer = null;

  const disabledReason = (() => {
    if (!app.isPackaged) return 'A atualização automática só funciona no app instalado.';
    if (!config || !config.url) return 'Distribuição de atualizações ainda não configurada para este ambiente.';
    if (!config.allowUnsigned && !isSigned) return 'Instalador sem assinatura de código: atualização automática desligada em produção.';
    return null;
  })();
  if (disabledReason) status = { ...status, state: 'disabled', error: disabledReason };

  function publish(patch) {
    status = { ...status, ...patch };
    windows.broadcast(EVENTS.UPDATE_STATUS, status);
  }

  function ensureUpdater() {
    if (updater || disabledReason) return updater;
    // eslint-disable-next-line global-require
    const { autoUpdater } = require('electron-updater');
    updater = autoUpdater;
    updater.logger = { info: (m) => logger.info(`updater: ${m}`), warn: (m) => logger.warn(`updater: ${m}`), error: (m) => logger.error(`updater: ${m}`), debug: () => {} };
    updater.setFeedURL({ provider: 'generic', url: config.url, channel: config.channel });
    updater.channel = config.channel;
    updater.allowDowngrade = false;
    updater.allowPrerelease = config.channel !== 'latest';
    updater.autoInstallOnAppQuit = true;
    updater.autoDownload = settings.getApp().autoUpdate;

    updater.on('checking-for-update', () => publish({ state: 'checking', error: null }));
    updater.on('update-available', (info) => publish({ state: settings.getApp().autoUpdate ? 'downloading' : 'available', available: info?.version || null }));
    updater.on('update-not-available', () => publish({ state: 'up-to-date', available: null }));
    updater.on('download-progress', (progress) => publish({ state: 'downloading', progress: { percent: Math.round(progress?.percent || 0), transferred: progress?.transferred || 0, total: progress?.total || 0 } }));
    updater.on('update-downloaded', (info) => {
      publish({ state: 'ready', available: info?.version || status.available, progress: null });
      notifications.updateReady(info?.version || '');
    });
    updater.on('error', (error) => {
      logger.warn('Falha na atualização', error);
      publish({ state: 'error', error: 'Não foi possível verificar ou baixar a atualização.' });
    });
    return updater;
  }

  async function check() {
    const now = new Date().toISOString();
    settings.setLastUpdateCheck(now);
    if (disabledReason) {
      publish({ lastCheckAt: now });
      return status;
    }
    publish({ lastCheckAt: now });
    try {
      const current = ensureUpdater();
      current.autoDownload = settings.getApp().autoUpdate;
      await current.checkForUpdates();
    } catch (error) {
      logger.warn('Verificação de atualização falhou', error);
      publish({ state: 'error', error: 'Não foi possível verificar atualizações.' });
    }
    return status;
  }

  return {
    status: () => status,
    check,
    /** Só por ação explícita do operador (o React pede confirmação antes). */
    install() {
      if (status.state !== 'ready' || !updater) return false;
      setImmediate(() => updater.quitAndInstall(false, true));
      return true;
    },
    start() {
      if (disabledReason) return;
      setTimeout(() => { if (settings.getApp().autoUpdate) check(); }, 30000);
      timer = setInterval(() => { if (settings.getApp().autoUpdate) check(); }, SIX_HOURS);
    },
    stop() {
      clearInterval(timer);
    },
  };
}

module.exports = { createUpdateService };
