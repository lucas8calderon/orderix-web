'use strict';

const path = require('node:path');
const { BrowserWindow, screen, app } = require('electron');
const { secureWebPreferences } = require('./security');
const { restoreBounds, MIN_WIDTH, MIN_HEIGHT } = require('./windowState');
const { WINDOW_MODULES, EVENTS } = require('../ipc/channels');

const PRELOAD = path.join(__dirname, '..', 'preload', 'index.js');
const ICON = path.join(__dirname, '..', '..', 'resources', 'icon.png');
const SPLASH = path.join(__dirname, '..', '..', 'resources', 'splash.html');
const BACKGROUND = '#F8FAFC';

/**
 * Janela principal (única que imprime e notifica) e janelas de módulo para outros monitores
 * (PDV, KDS, Pedidos). Todas usam a mesma sessão: o login do React vale para todas.
 */
function createWindowManager({ env, settings, logger, isQuitting }) {
  let mainWindow = null;
  let splash = null;
  const moduleWindows = new Map();

  function urlFor(appPath = '/app') {
    const base = env.rendererUrl.replace(/\/+$/, '');
    return `${base}${appPath.startsWith('/') ? appPath : `/${appPath}`}`;
  }

  function trackState(win, key) {
    let timer = null;
    const save = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (win.isDestroyed()) return;
        const display = screen.getDisplayMatching(win.getNormalBounds());
        settings.setWindowState(key, {
          bounds: win.getNormalBounds(),
          maximized: win.isMaximized(),
          fullScreen: win.isFullScreen(),
          displayId: display?.id ?? null,
        });
      }, 400);
    };
    ['resize', 'move', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen'].forEach((event) => win.on(event, save));
    win.on('close', () => {
      clearTimeout(timer);
      if (!win.isDestroyed()) {
        settings.setWindowState(key, { bounds: win.getNormalBounds(), maximized: win.isMaximized(), fullScreen: win.isFullScreen() });
      }
    });
  }

  function attachShortcuts(win) {
    win.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;
      const ctrl = input.control || input.meta;
      if (input.key === 'F11') {
        win.setFullScreen(!win.isFullScreen());
        event.preventDefault();
      } else if (ctrl && (input.key === '=' || input.key === '+')) {
        win.webContents.setZoomLevel(Math.min(3, win.webContents.getZoomLevel() + 0.5));
        event.preventDefault();
      } else if (ctrl && input.key === '-') {
        win.webContents.setZoomLevel(Math.max(-3, win.webContents.getZoomLevel() - 0.5));
        event.preventDefault();
      } else if (ctrl && input.key === '0') {
        win.webContents.setZoomLevel(0);
        event.preventDefault();
      } else if (ctrl && input.shift && (input.key === 'I' || input.key === 'i') && !app.isPackaged) {
        win.webContents.toggleDevTools();
        event.preventDefault();
      } else if ((ctrl && (input.key === 'r' || input.key === 'R')) || input.key === 'F5') {
        win.webContents.reload();
        event.preventDefault();
      }
    });
  }

  function baseWindow(key, { title, show = false, backgroundThrottling = true }) {
    const saved = restoreBounds(settings.getWindowState(key), screen.getAllDisplays(), screen.getPrimaryDisplay());
    const win = new BrowserWindow({
      ...saved.bounds,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
      show,
      title,
      icon: ICON,
      backgroundColor: BACKGROUND,
      autoHideMenuBar: true,
      webPreferences: secureWebPreferences(PRELOAD, {
        backgroundThrottling,
        // O alarme de pedido novo toca mesmo sem clique depois de abrir (o app é do operador).
        autoplayPolicy: 'no-user-gesture-required',
      }),
    });
    win.setMenu(null);
    attachShortcuts(win);
    trackState(win, key);
    win.on('page-title-updated', (event) => {
      event.preventDefault();
      win.setTitle(title);
    });
    return { win, saved };
  }

  function showSplash() {
    if (splash && !splash.isDestroyed()) return;
    splash = new BrowserWindow({
      width: 420,
      height: 300,
      frame: false,
      resizable: false,
      movable: true,
      center: true,
      show: true,
      skipTaskbar: false,
      alwaysOnTop: false,
      icon: ICON,
      backgroundColor: '#FFFFFF',
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false },
    });
    splash.setMenu(null);
    splash.loadFile(SPLASH).catch(() => {});
  }

  function closeSplash() {
    if (splash && !splash.isDestroyed()) splash.destroy();
    splash = null;
  }

  function createMainWindow({ hidden = false } = {}) {
    if (mainWindow && !mainWindow.isDestroyed()) return mainWindow;
    if (!hidden) showSplash();
    // A principal segue recebendo pedidos e imprimindo com a janela escondida na bandeja.
    const { win, saved } = baseWindow('main', { title: 'Weper Desktop', backgroundThrottling: false });
    mainWindow = win;

    win.once('ready-to-show', () => {
      const prefs = settings.getApp();
      const maximize = saved.maximized ?? prefs.startMaximized;
      if (!hidden) {
        if (prefs.startMaximized || maximize) win.maximize();
        if (saved.fullScreen) win.setFullScreen(true);
        win.show();
      }
      closeSplash();
    });
    // Se o carregamento demorar (computador lento), a splash não fica para sempre.
    setTimeout(() => {
      if (!win.isDestroyed() && !win.isVisible() && !hidden) {
        win.show();
        closeSplash();
      }
    }, 20000);

    win.on('minimize', (event) => {
      if (settings.getApp().minimizeToTray) {
        event.preventDefault();
        win.hide();
      }
    });
    win.on('close', (event) => {
      if (!isQuitting() && settings.getApp().closeToTray) {
        event.preventDefault();
        win.hide();
      }
    });
    win.on('closed', () => {
      mainWindow = null;
    });
    win.webContents.on('render-process-gone', (_event, details) => {
      logger.error('Tela principal caiu', { reason: details.reason });
      if (!win.isDestroyed() && details.reason !== 'clean-exit') win.reload();
    });

    win.loadURL(urlFor('/app')).catch((error) => logger.error('Falha ao carregar a tela principal', error));
    return win;
  }

  function showMain(appPath) {
    const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : createMainWindow();
    if (win.isMinimized()) win.restore();
    if (!win.isVisible()) win.show();
    win.focus();
    if (appPath) win.webContents.send(EVENTS.NAVIGATE, appPath);
    return win;
  }

  function openModule(moduleKey) {
    const spec = WINDOW_MODULES[moduleKey];
    if (!spec) throw new Error('Módulo inválido.');
    const existing = moduleWindows.get(moduleKey);
    if (existing && !existing.isDestroyed()) {
      if (existing.isMinimized()) existing.restore();
      existing.show();
      existing.focus();
      return existing;
    }
    const { win, saved } = baseWindow(`module:${moduleKey}`, { title: `Weper Desktop — ${spec.title}` });
    moduleWindows.set(moduleKey, win);
    win.once('ready-to-show', () => {
      if (saved.maximized) win.maximize();
      if (saved.fullScreen) win.setFullScreen(true);
      win.show();
    });
    win.on('closed', () => moduleWindows.delete(moduleKey));
    win.loadURL(urlFor(spec.path)).catch((error) => logger.error('Falha ao abrir janela de módulo', error));
    return win;
  }

  function roleOf(webContents) {
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents === webContents) return 'main';
    return 'secondary';
  }

  function broadcast(channel, payload) {
    [mainWindow, ...moduleWindows.values()].forEach((win) => {
      if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
    });
  }

  function closeAll() {
    closeSplash();
    moduleWindows.forEach((win) => { if (!win.isDestroyed()) win.destroy(); });
    moduleWindows.clear();
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.destroy();
  }

  return {
    createMainWindow,
    showMain,
    openModule,
    roleOf,
    broadcast,
    closeAll,
    getMainWindow: () => (mainWindow && !mainWindow.isDestroyed() ? mainWindow : null),
    getAnyContents: () => {
      const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : [...moduleWindows.values()].find((item) => !item.isDestroyed());
      return win ? win.webContents : null;
    },
  };
}

module.exports = { createWindowManager };
