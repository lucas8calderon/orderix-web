'use strict';

const crypto = require('node:crypto');
const { SECTORS, PAPERS, MAX_COPIES, isValidStoreKey } = require('../settings/schema');

/**
 * Fila local de impressão da Weper Desktop.
 *
 * Regras que protegem contra papel duplicado:
 * - Impressão automática tem chave (loja, pedido, setor) num registro gravado em disco ANTES
 *   de mandar à impressora. Evento repetido, reconexão do WebSocket, mudança de status do pedido,
 *   outra janela ou reinício do app encontram a chave e não imprimem de novo.
 * - Só repete sozinha a falha que aconteceu antes de qualquer coisa chegar ao spooler
 *   (impressora não encontrada, comanda não carregou). Falha durante o envio é "incerta":
 *   vira Falha e espera o operador decidir a reimpressão.
 * - Trabalho que estava "Processando" quando o app fechou vira Falha incerta, nunca reenvio.
 * - "Enviado à impressora" quer dizer entregue ao spooler do Windows. Não confirma o papel.
 *
 * Reimpressão manual é sempre um trabalho novo, pedido explicitamente pelo operador.
 */

const STATUS = Object.freeze({
  PENDING: 'pending',
  PROCESSING: 'processing',
  SENT: 'sent',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
});

const KINDS = ['auto', 'manual', 'test'];
const MAX_HTML_BYTES = 2 * 1024 * 1024;
const DAY = 24 * 60 * 60 * 1000;

class PrintError extends Error {
  constructor(message, { code = 'print_failed', retryable = false } = {}) {
    super(message);
    this.name = 'PrintError';
    this.code = code;
    this.retryable = retryable;
  }
}

function ledgerKey(storeId, orderId, sector) {
  return `${storeId}:${orderId}:${sector}`;
}

function cleanId(value) {
  if (value == null || value === '') return null;
  const text = String(value).trim();
  return /^[A-Za-z0-9_-]{1,40}$/.test(text) ? text : null;
}

function cleanLabel(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 80);
}

/** Valida o que vem do React. Erro de validação nunca vira trabalho na fila. */
function validateJobInput(input) {
  if (!input || typeof input !== 'object') throw new PrintError('Trabalho de impressão inválido.', { code: 'invalid' });
  const kind = KINDS.includes(input.kind) ? input.kind : null;
  if (!kind) throw new PrintError('Tipo de impressão inválido.', { code: 'invalid' });
  const storeId = String(input.storeId ?? '');
  if (!isValidStoreKey(storeId)) throw new PrintError('Loja inválida.', { code: 'invalid' });
  const sector = SECTORS.includes(input.sector) ? input.sector : null;
  if (!sector) throw new PrintError('Setor inválido.', { code: 'invalid' });
  const orderId = cleanId(input.orderId);
  if (kind === 'auto' && !orderId) throw new PrintError('Pedido inválido.', { code: 'invalid' });
  if (typeof input.html !== 'string' || !input.html.trim()) throw new PrintError('Comanda vazia.', { code: 'invalid' });
  if (Buffer.byteLength(input.html, 'utf8') > MAX_HTML_BYTES) throw new PrintError('Comanda grande demais.', { code: 'invalid' });
  const paper = PAPERS.includes(String(input.paper)) ? String(input.paper) : '80';
  const copies = Math.min(MAX_COPIES, Math.max(1, Math.floor(Number(input.copies)) || 1));
  const printerName = typeof input.printerName === 'string' ? input.printerName.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 200) : '';
  const channel = typeof input.channel === 'string' && /^[a-z_]{1,30}$/.test(input.channel) ? input.channel : null;
  return { kind, storeId, sector, orderId, html: input.html, paper, narrowPage: input.narrowPage === true, copies, printerName, channel, label: cleanLabel(input.label) };
}

function createPrintQueue({
  storage,
  printer,
  clock = () => Date.now(),
  idFactory = () => crypto.randomUUID(),
  schedule = (fn, ms) => setTimeout(fn, ms),
  cancelSchedule = (handle) => clearTimeout(handle),
  onChange = () => {},
  onFailed = () => {},
  logger = null,
  maxAttempts = 3,
  backoffMs = [5000, 15000, 45000],
  staleMs = 30 * 60 * 1000,
  ledgerTtlMs = 3 * DAY,
  maxLedger = 5000,
  maxHistory = 150,
} = {}) {
  if (!storage || !printer) throw new Error('Fila de impressão sem armazenamento ou impressora.');

  const loaded = storage.load() || {};
  let jobs = Array.isArray(loaded.jobs) ? loaded.jobs.filter((job) => job && typeof job.id === 'string') : [];
  let ledger = loaded.ledger && typeof loaded.ledger === 'object' ? { ...loaded.ledger } : {};
  let running = false;
  let wakeHandle = null;
  let stopped = false;

  const now = () => clock();
  const save = () => {
    try {
      storage.save({ version: 1, jobs, ledger });
    } catch (error) {
      logger?.error('Fila de impressão não foi gravada', error);
    }
  };

  function view(job) {
    const { html, ...rest } = job;
    return { ...rest, errors: [...(job.errors || [])], canRetry: Boolean(html) && (job.status === STATUS.FAILED || job.status === STATUS.CANCELLED) };
  }

  function emit() {
    try { onChange(); } catch { /* quem escuta não derruba a fila */ }
  }

  function prune() {
    const time = now();
    Object.keys(ledger).forEach((key) => {
      if (time - Number(ledger[key]) > ledgerTtlMs) delete ledger[key];
    });
    const keys = Object.keys(ledger);
    if (keys.length > maxLedger) {
      keys.sort((a, b) => Number(ledger[a]) - Number(ledger[b]))
        .slice(0, keys.length - maxLedger)
        .forEach((key) => { delete ledger[key]; });
    }
    jobs.forEach((job) => {
      // Comanda com dados de cliente não fica no disco mais que o necessário.
      if (job.html && job.status === STATUS.SENT) delete job.html;
      if (job.html && (job.status === STATUS.FAILED || job.status === STATUS.CANCELLED) && time - job.updatedAt > DAY) delete job.html;
    });
    const finished = jobs.filter((job) => job.status !== STATUS.PENDING && job.status !== STATUS.PROCESSING);
    if (finished.length > maxHistory) {
      const drop = new Set(finished.sort((a, b) => a.updatedAt - b.updatedAt).slice(0, finished.length - maxHistory).map((job) => job.id));
      jobs = jobs.filter((job) => !drop.has(job.id));
    }
  }

  function recover() {
    const time = now();
    let changed = false;
    jobs.forEach((job) => {
      if (job.status === STATUS.PROCESSING) {
        job.status = STATUS.FAILED;
        job.uncertain = true;
        job.errors = [...(job.errors || []), { at: time, message: 'A Weper Desktop fechou durante a impressão. Confira o papel antes de reimprimir.' }];
        job.updatedAt = time;
        changed = true;
      }
    });
    if (changed) save();
  }

  function addJob(fields) {
    const time = now();
    const job = {
      id: idFactory(),
      ...fields,
      status: STATUS.PENDING,
      attempts: 0,
      errors: [],
      createdAt: time,
      updatedAt: time,
      nextAttemptAt: time,
    };
    jobs.push(job);
    prune();
    save();
    emit();
    kick();
    return job;
  }

  function enqueue(input) {
    const data = validateJobInput(input);
    if (data.kind === 'auto') {
      const key = ledgerKey(data.storeId, data.orderId, data.sector);
      if (ledger[key]) return { accepted: false, reason: 'duplicate' };
      ledger[key] = now();
    }
    const job = addJob(data);
    return { accepted: true, job: view(job) };
  }

  /** Já impresso (ou marcado como base) neste computador? */
  function isKnown(storeId, orderId, sector) {
    return Boolean(ledger[ledgerKey(String(storeId), String(orderId), sector)]);
  }

  /**
   * Marca pedidos como já vistos sem imprimir: é a base da primeira leitura depois de abrir o app,
   * para não sair de uma vez a fila inteira da cozinha.
   */
  function remember(entries) {
    let added = 0;
    (Array.isArray(entries) ? entries : []).slice(0, 1000).forEach((entry) => {
      const storeId = String(entry?.storeId ?? '');
      const orderId = cleanId(entry?.orderId);
      if (!isValidStoreKey(storeId) || !orderId || !SECTORS.includes(entry?.sector)) return;
      const key = ledgerKey(storeId, orderId, entry.sector);
      if (!ledger[key]) {
        ledger[key] = now();
        added += 1;
      }
    });
    if (added) {
      prune();
      save();
    }
    return added;
  }

  function nextReady() {
    const time = now();
    return jobs
      .filter((job) => job.status === STATUS.PENDING && (job.nextAttemptAt || 0) <= time)
      .sort((a, b) => a.createdAt - b.createdAt)[0] || null;
  }

  function scheduleWake() {
    if (stopped) return;
    if (wakeHandle) {
      cancelSchedule(wakeHandle);
      wakeHandle = null;
    }
    const waiting = jobs.filter((job) => job.status === STATUS.PENDING);
    if (!waiting.length) return;
    const soonest = Math.min(...waiting.map((job) => job.nextAttemptAt || 0));
    const delay = Math.max(0, soonest - now());
    wakeHandle = schedule(() => {
      wakeHandle = null;
      kick();
    }, delay);
  }

  async function runJob(job) {
    const time = now();
    if (time - job.createdAt > staleMs) {
      job.status = STATUS.CANCELLED;
      job.errors = [...job.errors, { at: time, message: 'Cancelado: ficou na fila por tempo demais.' }];
      job.updatedAt = time;
      save();
      emit();
      return;
    }
    job.status = STATUS.PROCESSING;
    job.attempts += 1;
    job.updatedAt = time;
    save();
    emit();
    try {
      const result = await printer.print({
        html: job.html,
        printerName: job.printerName,
        paper: job.paper,
        narrowPage: job.narrowPage === true,
        copies: job.copies,
      });
      job.status = STATUS.SENT;
      job.sentCopies = result?.copiesSent ?? job.copies;
      job.printerUsed = result?.printerName || job.printerName || '';
      job.updatedAt = now();
      delete job.html;
      logger?.info('Comanda enviada ao spooler', { jobId: job.id, kind: job.kind, sector: job.sector, orderId: job.orderId, copies: job.sentCopies });
    } catch (error) {
      const message = String(error?.message || 'Falha ao imprimir.').slice(0, 300);
      const retryable = Boolean(error?.retryable);
      job.errors = [...job.errors, { at: now(), message, code: error?.code || 'print_failed' }].slice(-10);
      job.updatedAt = now();
      if (retryable && job.attempts < maxAttempts) {
        job.status = STATUS.PENDING;
        job.nextAttemptAt = now() + (backoffMs[job.attempts - 1] ?? backoffMs[backoffMs.length - 1]);
        logger?.warn('Impressão vai tentar de novo', { jobId: job.id, attempts: job.attempts, code: error?.code });
      } else {
        job.status = STATUS.FAILED;
        job.uncertain = !retryable;
        if (error?.copiesSent) job.sentCopies = error.copiesSent;
        logger?.error('Impressão falhou', { jobId: job.id, kind: job.kind, sector: job.sector, orderId: job.orderId, code: error?.code, uncertain: job.uncertain });
        try { onFailed(view(job)); } catch { /* aviso é opcional */ }
      }
    }
    save();
    emit();
  }

  async function pump() {
    if (running || stopped) return;
    running = true;
    try {
      for (let job = nextReady(); job && !stopped; job = nextReady()) {
        // eslint-disable-next-line no-await-in-loop
        await runJob(job);
      }
    } finally {
      running = false;
      scheduleWake();
    }
  }

  function kick() {
    if (stopped) return Promise.resolve();
    return pump();
  }

  function retry(jobId) {
    const job = jobs.find((item) => item.id === jobId);
    if (!job || !job.html || (job.status !== STATUS.FAILED && job.status !== STATUS.CANCELLED)) {
      throw new PrintError('Essa comanda não pode ser reimpressa daqui. Use o botão Imprimir do pedido.', { code: 'invalid' });
    }
    const { kind, storeId, sector, orderId, html, paper, narrowPage, copies, printerName, channel, label } = job;
    const copy = addJob({ kind: kind === 'test' ? 'test' : 'manual', storeId, sector, orderId, html, paper, narrowPage, copies, printerName, channel, label, reprintOf: job.id });
    return view(copy);
  }

  function cancel(jobId) {
    const job = jobs.find((item) => item.id === jobId);
    if (!job || job.status !== STATUS.PENDING) return false;
    job.status = STATUS.CANCELLED;
    job.updatedAt = now();
    job.errors = [...job.errors, { at: job.updatedAt, message: 'Cancelado pelo operador.' }];
    save();
    emit();
    return true;
  }

  /** Troca de loja ou saída: o que estava esperando de outra loja não imprime mais. */
  function cancelPendingExcept(storeId) {
    const keep = storeId == null ? null : String(storeId);
    let changed = 0;
    jobs.forEach((job) => {
      if (job.status === STATUS.PENDING && job.storeId !== keep) {
        job.status = STATUS.CANCELLED;
        job.updatedAt = now();
        job.errors = [...job.errors, { at: job.updatedAt, message: 'Cancelado: sessão da loja encerrada.' }];
        delete job.html;
        changed += 1;
      }
    });
    if (changed) {
      save();
      emit();
    }
    return changed;
  }

  function list(storeId, limit = 100) {
    const key = storeId == null ? null : String(storeId);
    return jobs
      .filter((job) => key == null || job.storeId === key)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, Math.min(200, Math.max(1, limit)))
      .map(view);
  }

  function stop() {
    stopped = true;
    if (wakeHandle) cancelSchedule(wakeHandle);
    wakeHandle = null;
  }

  recover();
  prune();
  save();

  return {
    enqueue,
    isKnown,
    remember,
    retry,
    cancel,
    cancelPendingExcept,
    list,
    start: () => kick(),
    kick,
    stop,
    /** Ainda há comanda para sair (inclusive a que espera nova tentativa). */
    hasWork: () => running || jobs.some((job) => job.status === STATUS.PENDING || job.status === STATUS.PROCESSING),
    idle: () => !running && !jobs.some((job) => job.status === STATUS.PROCESSING),
  };
}

module.exports = { createPrintQueue, PrintError, STATUS, ledgerKey, validateJobInput };
