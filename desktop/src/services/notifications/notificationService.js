'use strict';

const path = require('node:path');
const { Notification } = require('electron');
const { createDedupe } = require('./dedupe');
const { EVENTS } = require('../../ipc/channels');

const ICON = path.join(__dirname, '..', '..', '..', 'resources', 'icon.png');

/**
 * Notificações do Windows. Só código do pedido, canal e valor: nome, telefone e endereço do
 * cliente nunca vão para a central de notificações (ela fica visível na tela bloqueada).
 */
function createNotificationService({ windows, settings, logger }) {
  const dedupe = createDedupe();
  const connectionDedupe = createDedupe({ ttlMs: 5 * 60 * 1000 });

  function enabled() {
    return Notification.isSupported() && settings.getApp().nativeNotifications;
  }

  function show({ title, body, onClick, silent = false }) {
    if (!enabled()) return false;
    try {
      const notification = new Notification({ title, body, icon: ICON, silent });
      if (onClick) notification.on('click', onClick);
      notification.show();
      return true;
    } catch (error) {
      logger.warn('Notificação não exibida', error);
      return false;
    }
  }

  return {
    newOrder({ storeId, orderId, code, channelLabel, total }) {
      if (!dedupe.firstTime(`order:${storeId}:${orderId}`)) return false;
      const head = [code ? `Pedido ${code}` : 'Pedido novo', channelLabel].filter(Boolean).join(' — ');
      return show({
        title: 'Novo pedido recebido',
        body: [head, total ? `Valor: ${total}` : ''].filter(Boolean).join('\n'),
        // O som é o alarme da Weper (configurável); o do Windows ficaria duplicado.
        silent: true,
        onClick: () => {
          const win = windows.showMain();
          win.webContents.send(EVENTS.FOCUS_ORDER, { orderId: String(orderId) });
        },
      });
    },
    printFailed(job) {
      if (!dedupe.firstTime(`print:${job.id}`)) return false;
      const what = job.orderId ? `Pedido ${job.label || job.orderId}` : 'Impressão de teste';
      return show({
        title: 'Falha na impressão',
        body: `${what}: ${job.errors?.[job.errors.length - 1]?.message || 'não foi impresso.'}`,
        onClick: () => windows.showMain('/app/configuracoes/desktop'),
      });
    },
    connectionLost() {
      if (!connectionDedupe.firstTime('connection-lost')) return false;
      return show({
        title: 'Sem conexão com a Weper',
        body: 'Os pedidos novos não chegam enquanto a internet não voltar.',
        onClick: () => windows.showMain(),
      });
    },
    updateReady(version) {
      if (!dedupe.firstTime(`update:${version}`)) return false;
      return show({
        title: 'Atualização da Weper Desktop',
        body: `A versão ${version} está pronta. Ela é instalada quando você fechar o app ou quando autorizar.`,
        onClick: () => windows.showMain('/app/configuracoes/desktop'),
      });
    },
  };
}

module.exports = { createNotificationService };
