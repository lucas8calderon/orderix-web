'use strict';

const path = require('node:path');
const { Tray, Menu, nativeImage } = require('electron');

const ICON = path.join(__dirname, '..', '..', 'resources', 'tray.png');

/** Ícone da Weper na bandeja do Windows, com o status da conexão no menu. */
function createTray({ windows, onCheckUpdates, onQuit }) {
  const image = nativeImage.createFromPath(ICON);
  const tray = new Tray(image.isEmpty() ? nativeImage.createEmpty() : image);
  let status = { online: true, backend: 'unknown' };

  function statusLabel() {
    if (!status.online) return 'Sem internet';
    if (status.backend === 'down') return 'Sem conexão com a Weper';
    if (status.backend === 'ok') return 'Conectado';
    return 'Conectando…';
  }

  function render() {
    tray.setToolTip(`Weper Desktop — ${statusLabel()}`);
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Abrir Weper', click: () => windows.showMain() },
      { label: 'Abrir painel de pedidos', click: () => windows.showMain('/app/atendimento') },
      { label: 'Abrir configurações', click: () => windows.showMain('/app/configuracoes/desktop') },
      { type: 'separator' },
      { label: `Status: ${statusLabel()}`, enabled: false },
      { label: 'Verificar atualizações', click: () => onCheckUpdates() },
      { type: 'separator' },
      { label: 'Sair da Weper', click: () => onQuit() },
    ]));
  }

  tray.on('double-click', () => windows.showMain());
  tray.on('click', () => windows.showMain());
  render();

  return {
    setStatus(next) {
      status = { ...status, ...next };
      render();
    },
    destroy: () => { if (!tray.isDestroyed()) tray.destroy(); },
  };
}

module.exports = { createTray };
