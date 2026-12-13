'use strict';

/**
 * Canais IPC autorizados. O preload (src/preload/index.js) repete esta lista porque roda em
 * sandbox e não pode importar arquivos locais; test/ipc.test.js confere que as duas batem.
 */
const INVOKE = Object.freeze({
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
});

const EVENTS = Object.freeze({
  NAVIGATE: 'desktop:event:navigate',
  FOCUS_ORDER: 'desktop:event:focus-order',
  PRINT_JOBS_CHANGED: 'desktop:event:print-jobs-changed',
  UPDATE_STATUS: 'desktop:event:update-status',
  SETTINGS_CHANGED: 'desktop:event:settings-changed',
});

const WINDOW_MODULES = Object.freeze({
  pdv: { path: '/app/atendimento', title: 'PDV' },
  kds: { path: '/app/cozinha', title: 'Cozinha (KDS)' },
  pedidos: { path: '/app/atendimento?aba=pedidos', title: 'Pedidos' },
});

module.exports = { INVOKE, EVENTS, WINDOW_MODULES };
