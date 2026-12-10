'use strict';

const { shell } = require('electron');
const { isAppUrl, isSafeExternalUrl, isBlankPopup } = require('./urlPolicy');

/** webPreferences de toda janela com o React: sem Node, isolado, em sandbox. */
function secureWebPreferences(preloadPath, extra = {}) {
  return {
    preload: preloadPath,
    contextIsolation: true,
    nodeIntegration: false,
    nodeIntegrationInWorker: false,
    nodeIntegrationInSubFrames: false,
    sandbox: true,
    webSecurity: true,
    allowRunningInsecureContent: false,
    webviewTag: false,
    spellcheck: false,
    navigateOnDragDrop: false,
    ...extra,
  };
}

const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write', 'fullscreen']);

/**
 * Regras para todo conteúdo web criado no app:
 * - navegação só dentro da origem do app; link externo seguro abre no navegador padrão;
 * - window.open: só a janela em branco que o próprio app preenche (QR em A4), sem a ponte;
 * - <webview> proibido; permissões do navegador negadas, salvo copiar e tela cheia.
 * Certificados HTTPS seguem a validação padrão do Chromium (não há handler de certificate-error).
 */
function applyContentSecurity(app, { appOrigin, logger }) {
  const openExternal = (url) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url).catch(() => {});
    } else {
      logger?.warn('Link externo bloqueado', { scheme: String(url).split(':')[0] });
    }
  };

  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-attach-webview', (event) => event.preventDefault());

    contents.on('will-navigate', (event, url) => {
      if (isAppUrl(url, appOrigin)) return;
      event.preventDefault();
      openExternal(url);
    });
    contents.on('will-redirect', (event, url) => {
      if (isAppUrl(url, appOrigin) || url.startsWith('data:')) return;
      event.preventDefault();
    });

    contents.setWindowOpenHandler(({ url }) => {
      if (isBlankPopup(url)) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            autoHideMenuBar: true,
            webPreferences: secureWebPreferences(undefined),
          },
        };
      }
      openExternal(url);
      return { action: 'deny' };
    });
  });

  return {
    hardenSession(ses) {
      ses.setPermissionRequestHandler((_wc, permission, callback) => callback(ALLOWED_PERMISSIONS.has(permission)));
      ses.setPermissionCheckHandler((_wc, permission) => ALLOWED_PERMISSIONS.has(permission));
    },
  };
}

module.exports = { secureWebPreferences, applyContentSecurity };
