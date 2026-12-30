'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { ipcMain, dialog, app } = require('electron');
const { INVOKE, EVENTS } = require('./channels');
const v = require('./validators');
const { printerForSector, SECTORS } = require('../services/settings/schema');

/**
 * Handlers IPC. Cada canal:
 * 1. confere que quem chama é a página do app (origem + frame principal);
 * 2. valida os argumentos;
 * 3. devolve só dados simples (nada de objetos do Electron).
 */
function registerIpc({ env, settings, queue, printers, windows, notifications, updates, operations, tray, logger, sessionState }) {
  function guard(handler) {
    return async (event, ...args) => {
      const frame = event.senderFrame;
      if (!frame || frame !== event.sender.mainFrame || !v.isTrustedSender(frame.url, env.appOrigin)) {
        logger.warn('Chamada IPC recusada', { channel: event?.type });
        throw new Error('Origem não autorizada.');
      }
      try {
        return await handler(event, ...args);
      } catch (error) {
        if (error instanceof v.IpcValidationError || error?.name === 'PrintError') throw new Error(error.message);
        logger.error('Erro no IPC', error);
        throw new Error('Não foi possível concluir a ação na Weper Desktop.');
      }
    };
  }

  const isMain = (event) => windows.roleOf(event.sender) === 'main';

  ipcMain.handle(INVOKE.APP_INFO, guard((event) => ({
    version: app.getVersion(),
    environment: env.name,
    environmentLabel: env.label,
    apiBaseUrl: env.apiBaseUrl,
    platform: process.platform,
    arch: process.arch,
    electron: process.versions.electron,
    deviceId: settings.deviceId(),
    deviceLabel: settings.deviceLabel(),
    windowRole: windows.roleOf(event.sender),
    connection: sessionState.connection,
  })));

  ipcMain.handle(INVOKE.SETTINGS_GET, guard((_event, storeId) => ({
    app: settings.getApp(),
    printing: storeId == null ? null : settings.getPrinting(v.storeId(storeId)),
  })));

  ipcMain.handle(INVOKE.SETTINGS_SET_APP, guard((_event, patch) => {
    const next = settings.setApp(v.plainObject(patch, 'Configurações'));
    if (app.isPackaged) {
      app.setLoginItemSettings({ openAtLogin: next.openAtLogin, args: ['--hidden'] });
    }
    windows.broadcast(EVENTS.SETTINGS_CHANGED, { scope: 'app' });
    return next;
  }));

  ipcMain.handle(INVOKE.SETTINGS_SET_PRINTING, guard((_event, storeId, printing) => {
    const saved = settings.setPrinting(v.storeId(storeId), v.plainObject(printing, 'Impressão'));
    windows.broadcast(EVENTS.SETTINGS_CHANGED, { scope: 'printing' });
    return saved;
  }));

  ipcMain.handle(INVOKE.PRINTERS_LIST, guard(() => printers.list()));

  ipcMain.handle(INVOKE.PRINT_ENQUEUE, guard((event, input) => {
    const job = v.plainObject(input, 'Impressão');
    const storeId = v.storeId(job.storeId);
    if (sessionState.storeId && storeId !== sessionState.storeId) throw new v.IpcValidationError('Loja diferente da sessão aberta.');
    // Impressão automática só sai da janela principal: outras janelas não duplicam.
    if (job.kind === 'auto' && !isMain(event)) return { accepted: false, reason: 'secondary-window' };
    const printing = settings.getPrinting(storeId);
    const sector = SECTORS.includes(job.sector) ? job.sector : 'caixa';
    return queue.enqueue({
      ...job,
      storeId,
      sector,
      // A comanda foi montada nesta largura no React: a página segue a mesma bobina.
      paper: ['58', '80'].includes(String(job.paper)) ? String(job.paper) : printing.paper,
      narrowPage: printing.narrowPage,
      printerName: printerForSector(printing, sector),
      copies: job.kind === 'test' ? 1 : printing.copies[sector],
    });
  }));

  ipcMain.handle(INVOKE.PRINT_CHECK, guard((_event, input) => {
    const args = v.checkArgs(input);
    return queue.isKnown(args.storeId, args.orderId, args.sector);
  }));

  ipcMain.handle(INVOKE.PRINT_REMEMBER, guard((event, entries) => {
    if (!isMain(event)) return 0;
    return queue.remember(v.rememberEntries(entries));
  }));

  ipcMain.handle(INVOKE.PRINT_JOBS, guard((_event, storeId) => queue.list(v.storeId(storeId))));
  ipcMain.handle(INVOKE.PRINT_RETRY, guard((_event, jobId) => queue.retry(v.jobId(jobId))));
  ipcMain.handle(INVOKE.PRINT_CANCEL, guard((_event, jobId) => queue.cancel(v.jobId(jobId))));

  ipcMain.handle(INVOKE.SESSION_UPDATE, guard((event, input) => {
    if (!isMain(event)) return false;
    const next = v.sessionUpdate(input);
    if (next.storeId !== sessionState.storeId) {
      const cancelled = queue.cancelPendingExcept(next.storeId);
      logger.info('Sessão da loja mudou', { hasStore: Boolean(next.storeId), cancelled });
    }
    sessionState.storeId = next.storeId;
    return true;
  }));

  ipcMain.handle(INVOKE.NOTIFY_ORDER, guard((event, input) => {
    if (!isMain(event)) return false;
    return notifications.newOrder(v.orderNotice(input));
  }));

  ipcMain.handle(INVOKE.CONNECTION_UPDATE, guard((event, input) => {
    if (!isMain(event)) return false;
    const next = v.connection(input);
    const wasUp = sessionState.connection.online && sessionState.connection.backend !== 'down';
    const isUp = next.online && next.backend !== 'down';
    sessionState.connection = next;
    tray?.setStatus(next);
    if (wasUp && !isUp) notifications.connectionLost();
    return true;
  }));

  ipcMain.handle(INVOKE.UPDATES_STATUS, guard(() => updates.status()));
  ipcMain.handle(INVOKE.UPDATES_CHECK, guard(() => updates.check()));
  ipcMain.handle(INVOKE.UPDATES_INSTALL, guard(() => updates.install()));
  ipcMain.handle(INVOKE.UPDATES_DOWNLOAD, guard(() => updates.download()));
  ipcMain.handle(INVOKE.UPDATES_POSTPONE, guard(() => updates.postpone()));
  ipcMain.handle(INVOKE.OPERATIONS_REPORT, guard((event, kinds) => {
    operations.report(event.sender.id, v.operationKinds(kinds));
    return true;
  }));

  ipcMain.handle(INVOKE.LOGS_EXPORT, guard(async (event) => {
    const win = windows.getMainWindow();
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const result = await dialog.showSaveDialog(win || undefined, {
      title: 'Exportar diagnóstico da Weper Desktop',
      defaultPath: path.join(app.getPath('documents'), `weper-desktop-diagnostico-${stamp}.txt`),
      filters: [{ name: 'Texto', extensions: ['txt'] }],
    });
    if (result.canceled || !result.filePath) return { saved: false };
    const header = {
      app: 'Weper Desktop',
      version: app.getVersion(),
      environment: env.name,
      electron: process.versions.electron,
      os: `${process.platform} ${process.getSystemVersion?.() || ''} ${process.arch}`,
      memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      exportedAt: new Date().toISOString(),
      connection: sessionState.connection,
      printJobs: queue.list(sessionState.storeId, 30).map(({ id, kind, sector, status, attempts, errors, createdAt, uncertain }) => ({ id, kind, sector, status, attempts, uncertain, createdAt, lastError: errors?.[errors.length - 1]?.message })),
    };
    const parts = [JSON.stringify(header, null, 2), '\n--- log ---\n'];
    [`${logger.file}.2`, `${logger.file}.1`, logger.file].forEach((file) => {
      try { parts.push(fs.readFileSync(file, 'utf8')); } catch { /* arquivo ainda não existe */ }
    });
    fs.writeFileSync(result.filePath, parts.join(''), 'utf8');
    return { saved: true };
  }));

  ipcMain.handle(INVOKE.WINDOW_OPEN, guard((_event, moduleKey) => {
    windows.openModule(v.windowModule(moduleKey));
    return true;
  }));
}

module.exports = { registerIpc };
