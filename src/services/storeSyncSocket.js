import { API_BASE_URL } from './apiConfig';
import { getCurrentUser, getToken } from './session';

/**
 * Aviso em tempo real da loja pelo STOMP em /ws/sync (o mesmo canal do Android).
 *
 * O navegador não põe Authorization no upgrade do WebSocket, então o JWT vai no header do frame
 * CONNECT (fora da URL e dos logs); o backend autentica ali e só aceita o tópico da própria loja.
 * O ping traz só o cursor: quem escuta continua buscando os dados pela API.
 *
 * Uma conexão por aba, aberta enquanto houver alguém escutando. Se cair, reconecta com espera
 * crescente (3 s até 30 s), e as telas voltam ao polling rápido enquanto isso (startAdaptivePoll).
 * Quando a internet volta ou o computador acorda, abre outra na hora: a antiga pode ter morrido sem
 * avisar, e as telas ficariam no polling lento achando que o tempo real funciona.
 */

const pingListeners = new Set();
const connectionListeners = new Set();
let socket = null;
let connected = false;
let retryMs = 3000;
let retryTimer = null;
let catchUp = false;
let wakeTimer = null;
let lastTickAt = 0;

const WAKE_CHECK_MS = 30000;
// Aba em segundo plano tem o timer espaçado para até 1 min; acima disso, o computador dormiu.
const WAKE_GAP_MS = 150000;

const frame = (command, headers = {}) => `${command}\n${Object.entries(headers)
  .map(([key, value]) => `${key}:${value}`)
  .join('\n')}\n\n\0`;

export function storeSyncUrl(apiBase = API_BASE_URL) {
  return `${String(apiBase || '').replace(/\/+$/, '').replace(/^http/, 'ws')}/ws/sync`;
}

function setConnected(value) {
  if (connected === value) return;
  connected = value;
  connectionListeners.forEach((listener) => listener(value));
}

function scheduleReconnect() {
  setConnected(false);
  socket = null;
  if (pingListeners.size === 0 || retryTimer) return;
  retryTimer = window.setTimeout(() => {
    retryTimer = null;
    connect();
  }, retryMs);
  retryMs = Math.min(retryMs * 2, 30000);
}

function handleFrames(ws, raw, storeId) {
  String(raw).split('\0').filter((part) => part.trim()).forEach((part) => {
    const command = part.replace(/^\n+/, '').split('\n')[0].trim();
    if (command === 'CONNECTED') {
      ws.send(frame('SUBSCRIBE', { id: `store-${storeId}`, destination: `/topic/store/${storeId}/sync` }));
      retryMs = 3000;
      setConnected(true);
      if (catchUp) {
        // O que mudou durante a queda não gera ping: busca agora.
        catchUp = false;
        pingListeners.forEach((listener) => listener());
      }
    } else if (command === 'MESSAGE') {
      pingListeners.forEach((listener) => listener());
    } else if (command === 'ERROR') {
      ws.close();
    }
  });
}

function connect() {
  if (socket || typeof WebSocket === 'undefined') return;
  const token = getToken();
  const storeId = getCurrentUser()?.storeId;
  if (!token || storeId == null) return;
  let ws;
  try {
    ws = new WebSocket(storeSyncUrl());
  } catch {
    scheduleReconnect();
    return;
  }
  socket = ws;
  ws.onopen = () => ws.send(frame('CONNECT', {
    'accept-version': '1.2',
    'heart-beat': '0,0',
    Authorization: `Bearer ${token}`,
  }));
  ws.onmessage = (event) => handleFrames(ws, event.data, storeId);
  ws.onclose = () => {
    if (socket === ws) scheduleReconnect();
  };
  ws.onerror = () => ws.close();
}

function reconnectNow() {
  if (pingListeners.size === 0) return;
  window.clearTimeout(retryTimer);
  retryTimer = null;
  retryMs = 3000;
  catchUp = true;
  const stale = socket;
  socket = null;
  setConnected(false);
  if (stale) stale.close();
  connect();
}

function watchWake() {
  if (wakeTimer) return;
  lastTickAt = Date.now();
  window.addEventListener('online', reconnectNow);
  wakeTimer = window.setInterval(() => {
    const now = Date.now();
    const slept = now - lastTickAt > WAKE_GAP_MS;
    lastTickAt = now;
    if (slept) reconnectNow();
  }, WAKE_CHECK_MS);
}

function stopWatchingWake() {
  window.removeEventListener('online', reconnectNow);
  window.clearInterval(wakeTimer);
  wakeTimer = null;
  catchUp = false;
}

function disconnectIfIdle() {
  if (pingListeners.size > 0) return;
  stopWatchingWake();
  if (retryTimer) {
    window.clearTimeout(retryTimer);
    retryTimer = null;
  }
  const ws = socket;
  socket = null;
  setConnected(false);
  if (ws) ws.close();
}

/** Escuta os pings da loja. Devolve a função que para de escutar. */
export function subscribeStoreSync(listener) {
  pingListeners.add(listener);
  connect();
  watchWake();
  return () => {
    pingListeners.delete(listener);
    disconnectIfIdle();
  };
}

export function onStoreSyncConnection(listener) {
  connectionListeners.add(listener);
  return () => connectionListeners.delete(listener);
}

export function isStoreSyncConnected() {
  return connected;
}

/**
 * Roda `task` em intervalos: `fastMs` sem WebSocket, `slowMs` com ele conectado (o ping avisa
 * antes), e na hora a cada ping (agrupando rajadas em `debounceMs`).
 */
export function startAdaptivePoll(task, { fastMs, slowMs = 60000, debounceMs = 300 } = {}) {
  let stopped = false;
  let timer = null;
  let debounce = null;

  const schedule = () => {
    if (stopped) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(run, isStoreSyncConnected() ? slowMs : fastMs);
  };
  const run = () => {
    if (stopped) return;
    try {
      task();
    } finally {
      schedule();
    }
  };
  const onPing = () => {
    window.clearTimeout(debounce);
    debounce = window.setTimeout(run, debounceMs);
  };

  const stopPings = subscribeStoreSync(onPing);
  // Ao cair, volta ao intervalo rápido já; ao conectar, o próximo agendamento já sai lento.
  const stopConnection = onStoreSyncConnection((isConnected) => {
    if (!isConnected) schedule();
  });
  schedule();

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    window.clearTimeout(debounce);
    stopPings();
    stopConnection();
  };
}
