'use strict';

/**
 * Traduz a falha do electron-updater para um código (vai para o log) e uma mensagem para o
 * operador. A mensagem nunca leva endereço, caminho de arquivo nem texto técnico.
 */
const MESSAGES = Object.freeze({
  offline: 'Sem conexão para buscar atualizações. A Weper continua funcionando na versão atual.',
  unavailable: 'O serviço de atualizações não respondeu agora. Tente de novo em alguns minutos.',
  metadata: 'Não há informações de atualização disponíveis agora. Tente de novo mais tarde.',
  corrupted: 'O arquivo baixado chegou incompleto e foi descartado. Tente baixar de novo.',
  signature: 'A atualização não passou na verificação de segurança e foi descartada. Fale com o suporte Weper.',
  disk: 'Falta espaço no disco para baixar a atualização. Libere espaço e tente de novo.',
  permission: 'O Windows não deixou gravar a atualização. Feche outros programas da Weper e tente de novo.',
  install: 'A atualização não foi concluída. A versão atual continua funcionando normalmente.',
  unknown: 'Não foi possível atualizar agora. A versão atual continua funcionando normalmente.',
});

function classify(error) {
  const code = String(error?.code || '');
  const text = `${code} ${error?.message || error || ''}`;
  const status = Number(error?.statusCode) || Number((/HttpError: (\d{3})|^HTTP_ERROR_(\d{3})/.exec(text) || []).slice(1).find(Boolean)) || 0;
  if (code === 'ERR_UPDATER_INVALID_SIGNATURE' || /not signed by the application owner/i.test(text)) return 'signature';
  if (code === 'ERR_CHECKSUM_MISMATCH' || /checksum mismatch/i.test(text)) return 'corrupted';
  if (/ENOSPC|ERR_WEPER_DISK/.test(text)) return 'disk';
  if (/\b(EACCES|EPERM|EBUSY)\b/.test(text)) return 'permission';
  if (/ERR_UPDATER_(CHANNEL_FILE_NOT_FOUND|INVALID_UPDATE_INFO|NO_FILES_PROVIDED|NO_CHECKSUM|INVALID_VERSION|LATEST_VERSION_NOT_FOUND|ZIP_FILE_NOT_FOUND)/.test(text)) return 'metadata';
  if (status >= 400) return status === 404 ? 'metadata' : 'unavailable';
  if (/INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|NETWORK_CHANGED|ENOTFOUND|EAI_AGAIN|ENETUNREACH|ENETDOWN/.test(text)) return 'offline';
  if (/ERR_CONNECTION|ERR_TIMED_OUT|ERR_SSL|ERR_CERT|ETIMEDOUT|ECONNREFUSED|ECONNRESET|socket hang up|timed out|net::ERR_/i.test(text)) return 'unavailable';
  return 'unknown';
}

module.exports = { classify, MESSAGES };
