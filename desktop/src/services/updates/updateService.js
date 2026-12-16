'use strict';

const { classify, MESSAGES } = require('./updateErrors');

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const TIMING = Object.freeze({
  startDelayMs: 10 * 1000,
  intervalMs: HOUR,
  /** Tempo do aviso "nova versão disponível" antes de o download começar. */
  announceMs: 5 * 1000,
  /** Depois de "Reiniciar depois", o aviso volta só após este prazo (ou na próxima abertura). */
  postponeMs: 12 * HOUR,
  installTimeoutMs: 30 * 1000,
  retryDelaysMs: [2 * MINUTE, 10 * MINUTE],
});
/** Uma versão que falha ao baixar esta quantidade de vezes só volta a baixar por ação do operador. */
const MAX_DOWNLOAD_FAILURES = 3;
/** Instalador baixado + arquivos instalados, com folga. */
const DISK_FACTOR = 5;
const NOTES_MAX = 4000;

/** Novidades como texto puro: o que vier em HTML perde as tags e a tela não interpreta nada. */
function plainNotes(value) {
  const raw = Array.isArray(value) ? value.map((item) => item?.note || '').join('\n') : value;
  if (typeof raw !== 'string') return null;
  const text = raw.replace(/<[^>]*>/g, '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim();
  return text ? text.slice(0, NOTES_MAX) : null;
}

/**
 * Atualização automática (electron-updater, provedor genérico: latest.yml + instalador NSIS).
 *
 * - Verifica ao abrir, a cada hora e quando o operador pede. Baixa em segundo plano.
 * - Só instala por ação do operador, e só sem operação crítica em andamento. Fechar o app ou
 *   desligar o computador não instala nada (autoInstallOnAppQuit = false).
 * - Falha automática não vira aviso: fica no log, com poucas tentativas. Falha de uma verificação
 *   pedida pelo operador aparece com uma mensagem simples.
 */
function createUpdateService({
  config,
  appInfo,
  store,
  isAutoEnabled,
  pendingOperations,
  publish: emit,
  onReady,
  logger,
  loadUpdater,
  freeSpace = async () => null,
  now = Date.now,
  schedule = setTimeout,
  cancelSchedule = clearTimeout,
  timing = TIMING,
}) {
  const saved = store.get();
  const timers = new Set();
  const failures = new Map();
  let updater = null;
  let running = null;
  let runningIsManual = false;
  let retryCount = 0;
  let retryTimer = null;
  let stopped = false;

  const disabledReason = (() => {
    if (!appInfo.isPackaged) return 'A atualização automática só funciona no aplicativo instalado.';
    if (!config?.url) return 'As atualizações automáticas ainda não estão ativas nesta versão.';
    if (!config.signed && !config.allowUnsigned) return 'As atualizações automáticas ainda não estão ativas nesta versão.';
    return null;
  })();

  let status = {
    state: disabledReason ? 'disabled' : 'idle',
    version: appInfo.version,
    available: null,
    notes: null,
    installedNotes: saved.installedNotes?.version === appInfo.version ? saved.installedNotes.text : null,
    updatedFrom: null,
    progress: null,
    lastCheckAt: saved.lastCheckAt || null,
    postponed: false,
    error: disabledReason,
  };

  function publish(patch) {
    status = { ...status, ...patch };
    emit(status);
  }

  function later(task, delay) {
    const handle = schedule(() => {
      timers.delete(handle);
      task();
    }, delay);
    timers.add(handle);
    return handle;
  }

  function wait(delay) {
    return new Promise((resolve) => { later(resolve, delay); });
  }

  /** A tentativa de instalar ficou registrada antes de fechar: aqui se sabe se ela deu certo. */
  function settleLastInstall() {
    const attempt = saved.installing;
    if (!attempt) return;
    store.set({ installing: null });
    if (attempt.to === appInfo.version) {
      const text = attempt.notes || null;
      store.set({ installedNotes: text ? { version: appInfo.version, text } : null });
      status = { ...status, updatedFrom: attempt.from, installedNotes: text };
      logger.info('Atualização concluída', { from: attempt.from, to: attempt.to });
    } else {
      logger.error('Atualização não concluída', { from: attempt.from, to: attempt.to, running: appInfo.version });
      if (!disabledReason) status = { ...status, state: 'error', error: MESSAGES.install };
    }
  }

  function ensureUpdater() {
    if (updater) return updater;
    updater = loadUpdater();
    updater.logger = {
      info: (message) => logger.info(`updater: ${message}`),
      warn: (message) => logger.warn(`updater: ${message}`),
      error: (message) => logger.error(`updater: ${message}`),
      debug: () => {},
    };
    // O R2 atende um intervalo por requisição; com vários de uma vez o download diferencial falharia.
    updater.setFeedURL({ provider: 'generic', url: config.url, channel: config.channel, useMultipleRangeRequest: false });
    updater.channel = config.channel;
    // Definir o canal liga o downgrade no electron-updater: desligar sempre depois.
    updater.allowDowngrade = false;
    updater.allowPrerelease = false;
    updater.disableWebInstaller = true;
    updater.autoDownload = false;
    updater.autoInstallOnAppQuit = false;
    updater.autoRunAppAfterInstall = true;

    updater.on('checking-for-update', () => logger.info('Verificando atualização', { version: appInfo.version }));
    updater.on('update-available', (info) => logger.info('Atualização disponível', { version: info?.version }));
    updater.on('update-not-available', () => logger.info('Nenhuma atualização disponível'));
    updater.on('download-progress', (progress) => {
      if (status.state !== 'downloading') return;
      publish({
        progress: {
          percent: Math.min(100, Math.max(0, Math.round(progress?.percent || 0))),
          transferred: progress?.transferred || 0,
          total: progress?.total || 0,
          bytesPerSecond: Math.round(progress?.bytesPerSecond || 0),
        },
      });
    });
    updater.on('update-downloaded', (info) => logger.info('Atualização baixada e conferida', { version: info?.version }));
    updater.on('error', (error) => {
      // Verificação e download também rejeitam a promessa e são tratados em run(). Aqui só interessa
      // a falha ao abrir o instalador, que não tem outro aviso.
      if (status.state !== 'installing') return;
      logger.error('O instalador não abriu', { code: classify(error) });
      store.set({ installing: null });
      publish({ state: 'ready', error: MESSAGES.install });
    });
    return updater;
  }

  async function assertDiskSpace(info) {
    const size = Math.max(0, ...(info?.files || []).map((file) => Number(file?.size) || 0));
    const free = await freeSpace().catch(() => null);
    if (size && Number.isFinite(free) && free < size * DISK_FACTOR) {
      throw Object.assign(new Error('Espaço em disco insuficiente'), { code: 'ERR_WEPER_DISK' });
    }
  }

  async function download(info) {
    const { version } = info;
    publish({ state: 'downloading', progress: null, error: null });
    try {
      await assertDiskSpace(info);
      await ensureUpdater().downloadUpdate();
    } catch (error) {
      failures.set(version, (failures.get(version) || 0) + 1);
      throw error;
    }
    failures.delete(version);
    publish({ state: 'ready', progress: null, postponed: false });
    onReady(version);
  }

  async function runOnce({ manual, forceDownload }) {
    const before = status;
    const readyVersion = before.state === 'ready' ? before.available : null;
    if (!readyVersion) publish({ state: 'checking', error: null });
    const checkedAt = new Date(now()).toISOString();
    const result = await ensureUpdater().checkForUpdates();
    store.set({ lastCheckAt: checkedAt });
    publish({ lastCheckAt: checkedAt });

    const info = result?.updateInfo;
    if (!result?.isUpdateAvailable || !info?.version) {
      // Versão já baixada que saiu do canal foi suspensa: não é mais oferecida.
      if (readyVersion) logger.warn('Versão baixada foi retirada do canal', { version: readyVersion });
      publish({ state: 'up-to-date', available: null, notes: null, progress: null });
      return;
    }
    if (info.version === readyVersion) return;

    publish({ state: 'available', available: info.version, notes: plainNotes(info.releaseNotes), progress: null, postponed: false });
    const gaveUp = (failures.get(info.version) || 0) >= MAX_DOWNLOAD_FAILURES;
    if (!forceDownload && !manual && gaveUp) return;
    if (!forceDownload && !isAutoEnabled()) return;
    if (!forceDownload) await wait(timing.announceMs);
    if (stopped) return;
    await download(info);
  }

  function scheduleRetry() {
    if (stopped || retryTimer || retryCount >= timing.retryDelaysMs.length) return;
    const delay = timing.retryDelaysMs[retryCount];
    retryCount += 1;
    retryTimer = later(() => {
      retryTimer = null;
      run({ manual: false });
    }, delay);
  }

  /** Uma verificação por vez: quem chega no meio recebe a mesma que já está em andamento. */
  function run(options) {
    if (disabledReason || stopped || status.state === 'installing') return Promise.resolve(status);
    if (running) {
      // O operador pediu durante uma verificação automática: o resultado passa a interessar a ele.
      runningIsManual = runningIsManual || Boolean(options.manual);
      return running;
    }
    runningIsManual = Boolean(options.manual);
    const readyBefore = status.state === 'ready';
    running = runOnce(options)
      .then(() => { retryCount = 0; })
      .catch((error) => {
        const code = classify(error);
        logger.warn('Falha na atualização', { code, manual: runningIsManual, detail: String(error?.message || error).slice(0, 300) });
        if (readyBefore && status.state === 'ready') {
          // A versão baixada continua boa: a falha foi só da verificação.
          if (runningIsManual) publish({ error: MESSAGES[code] });
          return;
        }
        if (runningIsManual) publish({ state: 'error', error: MESSAGES[code], progress: null });
        else {
          publish({ state: 'idle', error: null, progress: null });
          scheduleRetry();
        }
      })
      .then(() => {
        running = null;
        return status;
      });
    return running;
  }

  function automaticCheck() {
    if (status.postponed && now() - status.postponedAt >= timing.postponeMs) publish({ postponed: false });
    if (isAutoEnabled()) run({ manual: false });
  }

  settleLastInstall();

  return {
    status: () => status,
    /** Responde na hora com o estado; o resultado chega pelo evento de status. */
    check() {
      retryCount = 0;
      run({ manual: true });
      return status;
    },
    download() {
      run({ manual: true, forceDownload: true });
      return status;
    },
    postpone() {
      if (status.state === 'ready') publish({ postponed: true, postponedAt: now() });
      return status;
    },
    /** Só por ação do operador. Devolve o que impede, em vez de reiniciar por cima. */
    install() {
      if (status.state !== 'ready' || !updater || running) return { started: false, pending: [] };
      const pending = pendingOperations();
      if (pending.length) {
        logger.info('Instalação adiada: há operação em andamento', { pending });
        return { started: false, pending };
      }
      store.set({ installing: { from: appInfo.version, to: status.available, notes: status.notes, at: new Date(now()).toISOString() } });
      publish({ state: 'installing', error: null });
      logger.info('Instalando atualização autorizada pelo operador', { from: appInfo.version, to: status.available });
      later(() => {
        // Um carrinho pode ter começado entre o clique e o fechamento.
        const late = pendingOperations();
        if (late.length) {
          logger.info('Instalação cancelada: operação começou agora', { pending: late });
          store.set({ installing: null });
          publish({ state: 'ready', error: 'Uma operação começou agora. Conclua e tente de novo.' });
          return;
        }
        // Silencioso: com janela, o instalador assistido para em "Concluir" e o caixa fica sem a Weper até alguém clicar.
        updater.quitAndInstall(true, true);
        // Se o app ainda estiver aberto depois disto, o instalador não assumiu.
        later(() => {
          if (status.state !== 'installing') return;
          logger.error('O app não fechou para instalar');
          store.set({ installing: null });
          publish({ state: 'ready', error: MESSAGES.install });
        }, timing.installTimeoutMs);
      }, 300);
      return { started: true, pending: [] };
    },
    start() {
      if (disabledReason) {
        logger.info('Atualização automática desligada', { packaged: appInfo.isPackaged, hasUrl: Boolean(config?.url), signed: Boolean(config?.signed) });
        return;
      }
      const cycle = () => {
        automaticCheck();
        later(cycle, timing.intervalMs);
      };
      later(cycle, timing.startDelayMs);
    },
    stop() {
      stopped = true;
      timers.forEach((handle) => cancelSchedule(handle));
      timers.clear();
    },
  };
}

module.exports = { createUpdateService, plainNotes, MAX_DOWNLOAD_FAILURES, TIMING };
