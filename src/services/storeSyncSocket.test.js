import {
  isStoreSyncConnected,
  startAdaptivePoll,
  storeSyncUrl,
  subscribeStoreSync,
} from './storeSyncSocket';

jest.mock('./apiConfig', () => ({ API_BASE_URL: 'https://api.test' }));
jest.mock('./session', () => ({
  getToken: () => 'jwt-abc',
  getCurrentUser: () => ({ storeId: 7 }),
}));

class FakeSocket {
  static last = null;

  constructor(url) {
    this.url = url;
    this.sent = [];
    FakeSocket.last = this;
  }

  send(data) { this.sent.push(data); }

  close() { this.closed = true; this.onclose?.(); }

  receive(text) { this.onmessage?.({ data: text }); }
}

describe('storeSyncSocket', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    global.WebSocket = FakeSocket;
    FakeSocket.last = null;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('monta o endereço ws/wss a partir da API', () => {
    expect(storeSyncUrl('https://api.weper.com.br/')).toBe('wss://api.weper.com.br/ws/sync');
    expect(storeSyncUrl('http://localhost:8080')).toBe('ws://localhost:8080/ws/sync');
  });

  it('autentica no CONNECT, assina só a própria loja e repassa os pings', () => {
    const listener = jest.fn();
    const stop = subscribeStoreSync(listener);
    const ws = FakeSocket.last;
    expect(ws.url).toBe('wss://api.test/ws/sync');

    ws.onopen();
    expect(ws.sent[0]).toContain('CONNECT\n');
    expect(ws.sent[0]).toContain('Authorization:Bearer jwt-abc');
    expect(ws.url).not.toContain('jwt-abc');

    ws.receive('CONNECTED\nversion:1.2\n\n\0');
    expect(ws.sent[1]).toContain('destination:/topic/store/7/sync');
    expect(isStoreSyncConnected()).toBe(true);

    ws.receive('MESSAGE\ndestination:/topic/store/7/sync\n\n{"cursor":3}\0');
    expect(listener).toHaveBeenCalledTimes(1);

    stop();
    expect(ws.closed).toBe(true);
    expect(isStoreSyncConnected()).toBe(false);
  });

  it('poll rápido sem WebSocket, lento com ele, e na hora a cada ping', () => {
    const task = jest.fn();
    const stop = startAdaptivePoll(task, { fastMs: 1000, slowMs: 60000, debounceMs: 100 });
    const ws = FakeSocket.last;

    jest.advanceTimersByTime(1000);
    expect(task).toHaveBeenCalledTimes(1);

    ws.onopen();
    ws.receive('CONNECTED\n\n\0');
    jest.advanceTimersByTime(1000); // ainda no agendamento rápido anterior
    task.mockClear();
    jest.advanceTimersByTime(30000);
    expect(task).not.toHaveBeenCalled();

    ws.receive('MESSAGE\n\n{}\0');
    ws.receive('MESSAGE\n\n{}\0');
    jest.advanceTimersByTime(100);
    expect(task).toHaveBeenCalledTimes(1); // rajada agrupada

    // Caiu: volta ao intervalo rápido e tenta reconectar.
    ws.close();
    task.mockClear();
    jest.advanceTimersByTime(1000);
    expect(task).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(3000);
    expect(FakeSocket.last).not.toBe(ws);

    stop();
  });

  it('internet voltou ou computador acordou: troca a conexão na hora e busca o que perdeu', () => {
    const listener = jest.fn();
    const stop = subscribeStoreSync(listener);
    const first = FakeSocket.last;
    first.onopen();
    first.receive('CONNECTED\n\n\0');
    expect(listener).not.toHaveBeenCalled();

    window.dispatchEvent(new Event('online'));
    const second = FakeSocket.last;
    expect(second).not.toBe(first);
    expect(first.closed).toBe(true);
    second.receive('CONNECTED\n\n\0');
    expect(listener).toHaveBeenCalledTimes(1);

    // Funcionando normalmente, não fica trocando de conexão.
    jest.advanceTimersByTime(10 * 60 * 1000);
    expect(FakeSocket.last).toBe(second);

    // Dormiu 10 minutos: o relógio pula sem os timers rodarem.
    jest.setSystemTime(Date.now() + 10 * 60 * 1000);
    jest.advanceTimersByTime(30000);
    expect(FakeSocket.last).not.toBe(second);

    stop();
    const last = FakeSocket.last;
    window.dispatchEvent(new Event('online'));
    expect(FakeSocket.last).toBe(last);
  });
});
