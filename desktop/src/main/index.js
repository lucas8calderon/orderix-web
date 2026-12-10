'use strict';

const path = require('node:path');
const { app, session, powerMonitor } = require('electron');
const { resolveEnvironment } = require('./environment');
const { registerPrivilegedScheme, registerAppProtocol } = require('./protocol');
const { applyContentSecurity } = require('./security');
const { createWindowManager } = require('./windows');
const { createTray } = require('./tray');
const { createLogger } = require('../services/logging/logger');
const { createSettingsStore } = require('../services/settings/settingsStore');
const { readJson, writeJsonAtomic } = require('../services/settings/jsonFile');
const { createPrintQueue } = require('../services/printer/printQueue');
const { createPrinterService } = require('../services/printer/printerService');
const { createNotificationService } = require('../services/notifications/notificationService');
const { createUpdateService } = require('../services/updates/updateService');
const { registerIpc } = require('../ipc/register');
const { EVENTS } = require('../ipc/channels');

const APP_ID = 'br.com.weper.desktop';

app.setName('Weper Desktop');
// Uma instância só: duas abririam duas filas e poderiam imprimir em dobro.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  registerPrivilegedScheme();
  start();
}

function start() {
  const env = resolveEnvironment({ isPackaged: app.isPackaged });
  const logger = createLogger(path.join(app.getPath('userData'), 'logs'));
  const startedAt = Date.now();
  let quitting = false;
  let windows = null;
  let tray = null;
  let queue = null;
  let updates = null;
  const startHidden = process.argv.includes('--hidden');
  const sessionState = { storeId: null, connection: { online: true, backend: 'unknown', realtime: false } };

  app.setAppUserModelId(APP_ID);
  app.on('second-instance', () => windows?.showMain());

  const settings = createSettingsStore(app.getPath('userData'));
  logger.info('Weper Desktop iniciando', { version: app.getVersion(), env: env.name, packaged: app.isPackaged });

  const security = applyContentSecurity(app, { appOrigin: env.appOrigin, logger });

  app.whenReady().then(() => {
    security.hardenSession(session.defaultSession);
    if (!env.useDevServer) {
      registerAppProtocol({ rootDir: path.join(__dirname, '..', '..', 'renderer'), apiOrigin: env.apiOrigin, logger });
    }

    windows = createWindowManager({ env, settings, logger, isQuitting: () => quitting });
    const notifications = createNotificationService({ windows, settings, logger });
    const printers = createPrinterService({ logger, getQueryContents: () => windows.getAnyContents() });
    const queueFile = path.join(app.getPath('userData'), 'print-queue.json');
    queue = createPrintQueue({
      storage: { load: () => readJson(queueFile, null), save: (state) => writeJsonAtomic(queueFile, state) },
      printer: printers,
      logger,
      onChange: () => windows.broadcast(EVENTS.PRINT_JOBS_CHANGED, { at: Date.now() }),
      onFailed: (job) => notifications.printFailed(job),
    });
    updates = createUpdateService({ env, settings, windows, notifications, logger });

    const quit = () => {
      quitting = true;
      app.quit();
    };
    tray = createTray({ windows, onCheckUpdates: () => updates.check(), onQuit: quit });
    registerIpc({ env, settings, queue, printers, windows, notifications, updates, tray, logger, sessionState });

    if (app.isPackaged) {
      // Só confirma o que o operador escolheu; o padrão é não iniciar com o Windows.
      app.setLoginItemSettings({ openAtLogin: settings.getApp().openAtLogin, args: ['--hidden'] });
    }

    windows.createMainWindow({ hidden: startHidden });
    windows.getMainWindow()?.webContents.once('did-finish-load', () => {
      logger.info('Tela principal carregada', { ms: Date.now() - startedAt, rssMb: Math.round(process.memoryUsage().rss / 1048576) });
      queue.start();
    });
    updates.start();

    powerMonitor.on('resume', () => {
      logger.info('Computador voltou da suspensão');
      queue.kick();
    });
  });

  app.on('before-quit', () => {
    quitting = true;
    settings.flush();
    queue?.stop();
    updates?.stop();
    tray?.destroy();
  });

  // Com a bandeja ativa, fechar a janela não encerra o app; "Sair da Weper" encerra tudo.
  app.on('window-all-closed', () => {
    if (quitting || !settings.getApp().closeToTray) app.quit();
  });

  process.on('uncaughtException', (error) => logger.error('Erro não tratado no processo principal', error));
  process.on('unhandledRejection', (error) => logger.error('Promessa rejeitada no processo principal', error));
}
