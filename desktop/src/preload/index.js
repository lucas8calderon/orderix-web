'use strict';

/**
 * Ponte entre o React e a Weper Desktop. Roda em sandbox com contextIsolation: o React só vê
 * `window.weperDesktop`, com funções fechadas. Não há acesso a Node, arquivos ou ipcRenderer.
 *
 * A lista de canais repete src/ipc/channels.js (preload em sandbox não importa arquivo local);
 * test/ipc.test.js confere que as duas listas são iguais.
 */
const { contextBridge, ipcRenderer } = require('electron');

const INVOKE = {
  APP_INFO: 'desktop:app:info',
  SETTINGS_GET: 'desktop:settings:get',
  SETTINGS_SET_APP: 'desktop:settings:set-app',
  SETTINGS_SET_PRINTING: 'desktop:settings:set-printing',
  PRINTERS_LIST: 'desktop:printers:list',
  PRINT_ENQUEUE: 'desktop:print:enqueue',
  PRINT_CHECK: 'desktop:print:check',
  PRINT_REMEMBER: 'desktop:print:remember',
  PRINT_JOBS: 'desktop:print:jobs',
  PRINT_RETRY: 'desktop:print:retry',
  PRINT_CANCEL: 'desktop:print:cancel',
  SESSION_UPDATE: 'desktop:session:update',
  NOTIFY_ORDER: 'desktop:notify:order',
  CONNECTION_UPDATE: 'desktop:connection:update',
  UPDATES_STATUS: 'desktop:updates:status',
  UPDATES_CHECK: 'desktop:updates:check',
  UPDATES_INSTALL: 'desktop:updates:install',
  UPDATES_DOWNLOAD: 'desktop:updates:download',
  UPDATES_POSTPONE: 'desktop:updates:postpone',
  OPERATIONS_REPORT: 'desktop:operations:report',
  LOGS_EXPORT: 'desktop:logs:export',
  WINDOW_OPEN: 'desktop:window:open',
};

const EVENTS = {
  navigate: 'desktop:event:navigate',
  'focus-order': 'desktop:event:focus-order',
  'print-jobs-changed': 'desktop:event:print-jobs-changed',
  'update-status': 'desktop:event:update-status',
  'settings-changed': 'desktop:event:settings-changed',
};

const call = (channel) => (...args) => ipcRenderer.invoke(channel, ...args);

function on(name, callback) {
  const channel = EVENTS[name];
  if (!channel || typeof callback !== 'function') return () => {};
  // O evento do Electron (com sender) não passa para o React: só o dado.
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('weperDesktop', Object.freeze({
  apiVersion: 1,
  isDesktop: true,
  app: Object.freeze({ info: call(INVOKE.APP_INFO) }),
  settings: Object.freeze({
    get: call(INVOKE.SETTINGS_GET),
    setApp: call(INVOKE.SETTINGS_SET_APP),
    setPrinting: call(INVOKE.SETTINGS_SET_PRINTING),
  }),
  printers: Object.freeze({ list: call(INVOKE.PRINTERS_LIST) }),
  print: Object.freeze({
    enqueue: call(INVOKE.PRINT_ENQUEUE),
    check: call(INVOKE.PRINT_CHECK),
    remember: call(INVOKE.PRINT_REMEMBER),
    jobs: call(INVOKE.PRINT_JOBS),
    retry: call(INVOKE.PRINT_RETRY),
    cancel: call(INVOKE.PRINT_CANCEL),
  }),
  session: Object.freeze({ update: call(INVOKE.SESSION_UPDATE) }),
  notify: Object.freeze({ order: call(INVOKE.NOTIFY_ORDER) }),
  connection: Object.freeze({ update: call(INVOKE.CONNECTION_UPDATE) }),
  updates: Object.freeze({
    status: call(INVOKE.UPDATES_STATUS),
    check: call(INVOKE.UPDATES_CHECK),
    install: call(INVOKE.UPDATES_INSTALL),
    download: call(INVOKE.UPDATES_DOWNLOAD),
    postpone: call(INVOKE.UPDATES_POSTPONE),
  }),
  operations: Object.freeze({ report: call(INVOKE.OPERATIONS_REPORT) }),
  logs: Object.freeze({ export: call(INVOKE.LOGS_EXPORT) }),
  windows: Object.freeze({ open: call(INVOKE.WINDOW_OPEN) }),
  on,
}));
