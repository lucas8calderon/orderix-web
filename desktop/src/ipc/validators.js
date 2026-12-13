'use strict';

const { isValidStoreKey, CHANNELS } = require('../services/settings/schema');
const { WINDOW_MODULES } = require('./channels');
const { originOf } = require('../main/origin');

class IpcValidationError extends Error {}

function storeId(value) {
  const key = String(value ?? '');
  if (!isValidStoreKey(key)) throw new IpcValidationError('Loja inválida.');
  return key;
}

function optionalStoreId(value) {
  return value == null || value === '' ? null : storeId(value);
}

function plainObject(value, label = 'Dados') {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) throw new IpcValidationError(`${label} inválidos.`);
  return value;
}

function jobId(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(value)) throw new IpcValidationError('Trabalho inválido.');
  return value;
}

function text(value, max) {
  if (value == null) return '';
  return String(value).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

function orderNotice(value) {
  const input = plainObject(value, 'Pedido');
  const orderId = text(input.orderId, 40);
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(orderId)) throw new IpcValidationError('Pedido inválido.');
  // Só o que pode aparecer numa notificação do Windows: código, canal e valor. Nada do cliente.
  return {
    storeId: storeId(input.storeId),
    orderId,
    code: text(input.code, 20),
    channelLabel: text(input.channelLabel, 30),
    total: text(input.total, 20),
  };
}

function sessionUpdate(value) {
  const input = value == null ? {} : plainObject(value, 'Sessão');
  return {
    storeId: optionalStoreId(input.storeId),
    storeName: text(input.storeName, 80),
    role: text(input.role, 30),
  };
}

function connection(value) {
  const input = plainObject(value, 'Conexão');
  const backend = ['ok', 'down', 'unknown'].includes(input.backend) ? input.backend : 'unknown';
  return { online: input.online !== false, backend, realtime: input.realtime === true };
}

function windowModule(value) {
  if (typeof value !== 'string' || !Object.prototype.hasOwnProperty.call(WINDOW_MODULES, value)) {
    throw new IpcValidationError('Módulo inválido.');
  }
  return value;
}

function rememberEntries(value) {
  if (!Array.isArray(value)) throw new IpcValidationError('Lista inválida.');
  return value.slice(0, 1000);
}

function operationKinds(value) {
  if (!Array.isArray(value)) throw new IpcValidationError('Lista inválida.');
  return value.slice(0, 20).filter((kind) => typeof kind === 'string');
}

function checkArgs(value) {
  const input = plainObject(value, 'Consulta');
  const orderId = text(input.orderId, 40);
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(orderId)) throw new IpcValidationError('Pedido inválido.');
  return { storeId: storeId(input.storeId), orderId, sector: text(input.sector, 20) };
}

/**
 * Só a página da própria Weper Desktop fala com o processo principal. Um iframe, uma janela
 * aberta por link ou qualquer outra origem é recusada.
 */
function isTrustedSender(frameUrl, appOrigin) {
  if (typeof frameUrl !== 'string' || !appOrigin) return false;
  return originOf(frameUrl) === appOrigin;
}

module.exports = {
  IpcValidationError,
  storeId,
  optionalStoreId,
  plainObject,
  jobId,
  orderNotice,
  sessionUpdate,
  connection,
  windowModule,
  rememberEntries,
  checkArgs,
  operationKinds,
  isTrustedSender,
  CHANNELS,
};
