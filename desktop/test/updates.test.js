'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { createUpdateService, plainNotes, TIMING } = require('../src/services/updates/updateService');
const { createOperationGuard } = require('../src/services/updates/operationGuard');
const { normalizeFeedUrl } = require('../src/services/updates/feedUrl');
const { classify } = require('../src/services/updates/updateErrors');
const { resolveEnvironment } = require('../src/main/environment');
const { createSettingsStore } = require('../src/services/settings/settingsStore');
const { readReleaseConfig } = require('../scripts/release-config');

const silent = { info() {}, warn() {}, error() {} };
const tick = async () => { for (let i = 0; i < 20; i += 1) await Promise.resolve(); };

/** Relógio manual: só avança quando o teste manda. */
function clock() {
  let time = 1_000_000;
  let id = 0;
  const jobs = new Map();
  return {
    now: () => time,
    schedule: (task, delay) => { id += 1; jobs.set(id, { at: time + delay, task }); return id; },
    cancelSchedule: (key) => jobs.delete(key),
    size: () => jobs.size,
    async advance(ms) {
      await tick();
      const end = time + ms;
      for (;;) {
        const next = [...jobs.entries()].filter(([, job]) => job.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        jobs.delete(next[0]);
        time = Math.max(time, next[1].at);
        next[1].task();
        await tick();
      }
      time = end;
      await tick();
    },
  };
}

class FakeUpdater extends EventEmitter {
  constructor() {
    super();
    this.calls = { check: 0, download: 0, install: [] };
    this.remote = { isUpdateAvailable: true, updateInfo: { version: '1.0.1', files: [{ size: 100 }], releaseNotes: 'Novidade' } };
  }

  set channel(value) { this.currentChannel = value; this.allowDowngrade = true; }

  setFeedURL(value) { this.feed = value; }

  async checkForUpdates() {
    this.calls.check += 1;
    if (this.checkError) throw this.checkError;
    return this.remote;
  }

  async downloadUpdate() {
    this.calls.download += 1;
    if (this.hold) await this.hold;
    if (this.downloadError) throw this.downloadError;
  }

  quitAndInstall(...args) { this.calls.install.push(args); }
}

function setup({ config, version = '1.0.0', saved = {}, pending = [], auto = true, packaged = true, freeSpace } = {}) {
  const time = clock();
  const updater = new FakeUpdater();
  const published = [];
  const ready = [];
  const state = { lastCheckAt: null, installing: null, installedNotes: null, ...saved };
  const service = createUpdateService({
    config: config === undefined ? { url: 'https://updates.test/windows/stable', channel: 'latest', signed: true, allowUnsigned: false } : config,
    appInfo: { version, isPackaged: packaged },
    store: { get: () => ({ ...state }), set: (patch) => Object.assign(state, patch) },
    isAutoEnabled: () => auto,
    pendingOperations: () => pending,
    publish: (status) => published.push(status),
    onReady: (value) => ready.push(value),
    logger: silent,
    loadUpdater: () => updater,
    freeSpace,
    now: time.now,
    schedule: time.schedule,
    cancelSchedule: time.cancelSchedule,
  });
  return { service, updater, time, published, ready, state, pending };
}

const toReady = async (ctx) => {
  ctx.service.start();
  await ctx.time.advance(TIMING.startDelayMs + TIMING.announceMs);
  assert.equal(ctx.service.status().state, 'ready');
};

test('ao abrir: encontra, avisa, baixa em segundo plano e fica pronta sem instalar', async () => {
  const ctx = setup();
  ctx.service.start();
  assert.equal(ctx.updater.calls.check, 0, 'não bloqueia a abertura');
  await ctx.time.advance(TIMING.startDelayMs);
  assert.equal(ctx.service.status().state, 'available');
  assert.equal(ctx.service.status().available, '1.0.1');
  await ctx.time.advance(TIMING.announceMs);
  assert.equal(ctx.service.status().state, 'ready');
  assert.deepEqual(ctx.ready, ['1.0.1']);
  await ctx.time.advance(5 * 60 * 60 * 1000);
  assert.deepEqual(ctx.updater.calls.install, [], 'nunca instala sozinha');
  assert.equal(ctx.updater.calls.download, 1, 'não baixa de novo a mesma versão');
});

test('configuração do electron-updater: sem instalar ao fechar, sem downgrade e sem download automático', async () => {
  const ctx = setup();
  await toReady(ctx);
  assert.equal(ctx.updater.autoInstallOnAppQuit, false);
  assert.equal(ctx.updater.allowDowngrade, false);
  assert.equal(ctx.updater.allowPrerelease, false);
  assert.equal(ctx.updater.autoDownload, false);
  assert.equal(ctx.updater.disableWebInstaller, true);
  assert.equal(ctx.updater.feed.useMultipleRangeRequest, false);
});

test('verifica de hora em hora', async () => {
  const ctx = setup();
  ctx.updater.remote = { isUpdateAvailable: false, updateInfo: { version: '1.0.0' } };
  ctx.service.start();
  await ctx.time.advance(TIMING.startDelayMs + 3 * 60 * 60 * 1000);
  assert.equal(ctx.updater.calls.check, 4);
  assert.equal(ctx.service.status().state, 'up-to-date');
});

test('verificações simultâneas viram uma só', async () => {
  const ctx = setup();
  ctx.service.check();
  ctx.service.check();
  ctx.service.download();
  await ctx.time.advance(TIMING.announceMs);
  assert.equal(ctx.updater.calls.check, 1);
  assert.equal(ctx.updater.calls.download, 1);
});

test('progresso do download chega com tamanho e velocidade', async () => {
  const ctx = setup();
  let release;
  ctx.updater.hold = new Promise((resolve) => { release = resolve; });
  ctx.service.check();
  await ctx.time.advance(TIMING.announceMs);
  ctx.updater.emit('download-progress', { percent: 41.6, transferred: 416, total: 1000, bytesPerSecond: 99.6 });
  assert.deepEqual(ctx.service.status().progress, { percent: 42, transferred: 416, total: 1000, bytesPerSecond: 100 });
  release();
  await tick();
  assert.equal(ctx.service.status().state, 'ready');
});

test('operação crítica impede a instalação e diz o que falta', async () => {
  const pending = ['cart', 'printing'];
  const ctx = setup({ pending });
  await toReady(ctx);
  assert.deepEqual(ctx.service.install(), { started: false, pending: ['cart', 'printing'] });
  await ctx.time.advance(1000);
  assert.deepEqual(ctx.updater.calls.install, []);
  pending.length = 0;
  assert.equal(ctx.service.install().started, true);
  await ctx.time.advance(300);
  assert.deepEqual(ctx.updater.calls.install, [[true, true]]);
  assert.equal(ctx.state.installing.to, '1.0.1');
});

test('carrinho iniciado logo depois do clique cancela a instalação', async () => {
  const pending = [];
  const ctx = setup({ pending });
  await toReady(ctx);
  ctx.service.install();
  pending.push('cart');
  await ctx.time.advance(300);
  assert.deepEqual(ctx.updater.calls.install, []);
  assert.equal(ctx.service.status().state, 'ready');
  assert.equal(ctx.state.installing, null);
});

test('instalar sem nada pronto não faz nada', () => {
  const ctx = setup();
  assert.deepEqual(ctx.service.install(), { started: false, pending: [] });
});

test('instalador que não abre devolve o botão em vez de travar', async () => {
  const ctx = setup();
  await toReady(ctx);
  ctx.service.install();
  await ctx.time.advance(300);
  ctx.updater.emit('error', Object.assign(new Error('spawn'), { code: 'EACCES' }));
  assert.equal(ctx.service.status().state, 'ready');
  assert.match(ctx.service.status().error, /continua funcionando/);
  assert.equal(ctx.state.installing, null);
});

test('adiar esconde o aviso por 12 h e mantém a versão pronta', async () => {
  const ctx = setup();
  await toReady(ctx);
  ctx.service.postpone();
  assert.equal(ctx.service.status().postponed, true);
  await ctx.time.advance(11 * 60 * 60 * 1000);
  assert.equal(ctx.service.status().postponed, true);
  await ctx.time.advance(2 * 60 * 60 * 1000);
  assert.equal(ctx.service.status().postponed, false);
  assert.equal(ctx.service.status().state, 'ready');
});

test('falha automática é silenciosa e as tentativas acabam', async () => {
  const ctx = setup();
  ctx.updater.checkError = new Error('net::ERR_INTERNET_DISCONNECTED');
  ctx.service.start();
  await ctx.time.advance(TIMING.startDelayMs + 50 * 60 * 1000);
  assert.equal(ctx.updater.calls.check, 3, 'uma verificação e duas tentativas');
  assert.ok(ctx.published.every((status) => status.state !== 'error' && !status.error));
});

test('falha de uma verificação pedida aparece com mensagem simples', async () => {
  const ctx = setup();
  ctx.updater.checkError = new Error('HttpError: 503 https://updates.test/windows/stable/latest.yml at Object.x (C:\\app.js:1)');
  ctx.service.check();
  await tick();
  const { state, error } = ctx.service.status();
  assert.equal(state, 'error');
  assert.doesNotMatch(error, /http|\.yml|\.js|503/i);
  ctx.updater.checkError = null;
  ctx.service.check();
  await ctx.time.advance(TIMING.announceMs);
  assert.equal(ctx.service.status().state, 'ready', 'tentar de novo funciona');
});

test('arquivo corrompido não fica sendo baixado para sempre', async () => {
  const ctx = setup();
  ctx.updater.downloadError = Object.assign(new Error('sha512 checksum mismatch'), { code: 'ERR_CHECKSUM_MISMATCH' });
  ctx.service.start();
  await ctx.time.advance(24 * 60 * 60 * 1000);
  assert.equal(ctx.updater.calls.download, 3);
  assert.deepEqual(ctx.ready, []);
  ctx.service.check();
  await ctx.time.advance(TIMING.announceMs);
  assert.equal(ctx.updater.calls.download, 4, 'o operador pode tentar de novo');
  assert.match(ctx.service.status().error, /descartado/);
});

test('versão retirada do canal depois de baixada deixa de ser oferecida', async () => {
  const ctx = setup();
  await toReady(ctx);
  ctx.updater.remote = { isUpdateAvailable: false, updateInfo: { version: '1.0.0' } };
  await ctx.time.advance(60 * 60 * 1000);
  assert.equal(ctx.service.status().state, 'up-to-date');
  assert.equal(ctx.service.install().started, false);
});

test('falha de rede na verificação não perde a versão já baixada', async () => {
  const ctx = setup();
  await toReady(ctx);
  ctx.updater.checkError = new Error('net::ERR_NAME_NOT_RESOLVED');
  await ctx.time.advance(60 * 60 * 1000);
  assert.equal(ctx.service.status().state, 'ready');
});

test('pouco espaço em disco nem começa o download', async () => {
  const ctx = setup({ freeSpace: async () => 200 });
  ctx.service.check();
  await ctx.time.advance(TIMING.announceMs);
  assert.equal(ctx.updater.calls.download, 0);
  assert.match(ctx.service.status().error, /espaço/i);
});

test('download automático desligado: só avisa, e baixa quando o operador pede', async () => {
  const ctx = setup({ auto: false });
  ctx.service.start();
  await ctx.time.advance(2 * 60 * 60 * 1000);
  assert.equal(ctx.updater.calls.check, 0);
  ctx.service.check();
  await ctx.time.advance(TIMING.announceMs);
  assert.equal(ctx.service.status().state, 'available');
  ctx.service.download();
  await tick();
  assert.equal(ctx.service.status().state, 'ready');
});

test('depois de reiniciar: reconhece a atualização concluída e a que falhou', () => {
  const installing = { from: '1.0.0', to: '1.0.1', notes: 'Novidade', at: '' };
  const done = setup({ version: '1.0.1', saved: { installing } });
  assert.equal(done.service.status().updatedFrom, '1.0.0');
  assert.equal(done.service.status().installedNotes, 'Novidade');
  assert.equal(done.state.installing, null);
  const failed = setup({ version: '1.0.0', saved: { installing } });
  assert.equal(failed.service.status().state, 'error');
  assert.match(failed.service.status().error, /não foi concluída/);
});

test('desligada: sem URL, em desenvolvimento e em produção sem assinatura', async () => {
  const base = { url: 'https://updates.test/x', channel: 'latest' };
  for (const options of [
    { config: { ...base, url: null, signed: true } },
    { packaged: false },
    { config: { ...base, signed: false, allowUnsigned: false } },
  ]) {
    const ctx = setup(options);
    ctx.service.start();
    ctx.service.check();
    await ctx.time.advance(2 * 60 * 60 * 1000);
    assert.equal(ctx.service.status().state, 'disabled');
    assert.equal(ctx.updater.calls.check, 0);
  }
});

test('fechar o app para os temporizadores', async () => {
  const ctx = setup();
  ctx.service.start();
  ctx.service.stop();
  assert.equal(ctx.time.size(), 0);
});

test('novidades viram texto puro', () => {
  assert.equal(plainNotes('<b>Olá</b>\n<script>x</script>'), 'Olá\nx');
  assert.equal(plainNotes([{ note: 'a' }, { note: 'b' }]), 'a\nb');
  assert.equal(plainNotes(undefined), null);
});

test('operações: junta as janelas, ignora tipo desconhecido e olha a fila', () => {
  let work = false;
  const guard = createOperationGuard({ queue: { hasWork: () => work } });
  guard.report(1, ['cart', 'cart', 'rm -rf']);
  guard.report(2, ['payment']);
  assert.deepEqual(guard.pending(), ['cart', 'payment']);
  guard.forget(1);
  guard.report(2, []);
  assert.deepEqual(guard.pending(), []);
  work = true;
  assert.deepEqual(guard.pending(), ['printing']);
});

test('endereço do canal: só https; local apenas em homologação', () => {
  assert.equal(normalizeFeedUrl('https://updates.weper.com.br/windows/stable/'), 'https://updates.weper.com.br/windows/stable');
  assert.equal(normalizeFeedUrl('http://updates.weper.com.br/x', { allowLoopback: true }), null);
  assert.equal(normalizeFeedUrl('http://127.0.0.1:9/x'), null);
  assert.equal(normalizeFeedUrl('http://127.0.0.1:9/x', { allowLoopback: true }), 'http://127.0.0.1:9/x');
  assert.equal(normalizeFeedUrl('https://u:p@updates.weper.com.br'), null);
  assert.equal(normalizeFeedUrl('https://updates.weper.com.br/?token=1'), null);
});

test('app instalado ignora variável de ambiente e usa só o que veio do build', () => {
  const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'weper-env-'));
  fs.mkdirSync(path.join(baseDir, 'config'));
  const bake = (value) => fs.writeFileSync(path.join(baseDir, 'config', 'app-config.json'), JSON.stringify(value));
  const env = { WEPER_DESKTOP_UPDATE_URL: 'https://evil.example', WEPER_DESKTOP_ENV: 'homolog', WEPER_DESKTOP_API_URL: 'https://evil.example' };
  bake({ environment: 'production', updates: { url: 'https://updates.weper.com.br/windows/stable', signed: true } });
  const prod = resolveEnvironment({ isPackaged: true, env, baseDir });
  assert.equal(prod.name, 'production');
  assert.equal(prod.apiBaseUrl, 'https://api.weper.com.br');
  assert.deepEqual(prod.updates, { channel: 'latest', url: 'https://updates.weper.com.br/windows/stable', signed: true, allowUnsigned: false });
  bake({ environment: 'production', updates: { url: 'http://127.0.0.1:1/x' } });
  assert.equal(resolveEnvironment({ isPackaged: true, env, baseDir }).updates.url, null);
  fs.rmSync(baseDir, { recursive: true, force: true });
});

test('identidade de produção é a dos instaladores já distribuídos', () => {
  const { identity } = readReleaseConfig({ WEPER_DESKTOP_ENV: 'production' });
  assert.deepEqual(identity, { productName: 'Weper Desktop', appId: 'br.com.weper.desktop', executableName: 'WeperDesktop', packageName: 'weper-desktop' });
  const homolog = readReleaseConfig({ WEPER_DESKTOP_ENV: 'homolog' }).identity;
  Object.keys(identity).forEach((key) => assert.notEqual(homolog[key], identity[key], key));
});

test('build recusa URL insegura e não libera sem assinatura por engano', () => {
  assert.throws(() => readReleaseConfig({ WEPER_DESKTOP_ENV: 'production', WEPER_DESKTOP_UPDATE_URL: 'http://127.0.0.1/x' }));
  assert.throws(() => readReleaseConfig({ WEPER_DESKTOP_ENV: 'development' }));
  assert.equal(readReleaseConfig({ WEPER_DESKTOP_ENV: 'production', WEPER_DESKTOP_ALLOW_UNSIGNED_UPDATES: '1' }).allowUnsigned, false);
});

test('erros conhecidos viram código', () => {
  const cases = {
    offline: 'net::ERR_INTERNET_DISCONNECTED',
    unavailable: 'connect ECONNREFUSED 1.2.3.4:443',
    disk: 'ENOSPC: no space left on device',
    permission: 'EPERM: operation not permitted',
    metadata: 'ERR_UPDATER_INVALID_UPDATE_INFO',
    unknown: 'qualquer coisa',
  };
  Object.entries(cases).forEach(([code, message]) => assert.equal(classify(new Error(message)), code));
  assert.equal(classify({ code: 'ERR_UPDATER_INVALID_SIGNATURE' }), 'signature');
  assert.equal(classify({ statusCode: 404 }), 'metadata');
  assert.equal(classify({ statusCode: 500 }), 'unavailable');
});

test('configurações antigas (0.1.x) são lidas sem perder impressoras nem computador', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'weper-old-'));
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({
    version: 1,
    deviceId: 'computador-antigo-01',
    app: { closeToTray: false },
    stores: { 7: { printing: { paper: '58', printers: { principal: 'EPSON TM-T20' } } } },
    updates: { lastCheckAt: '2026-12-12T10:00:00.000Z' },
  }));
  const store = createSettingsStore(dir);
  assert.equal(store.deviceId(), 'computador-antigo-01');
  assert.equal(store.getApp().closeToTray, false);
  assert.equal(store.getPrinting(7).printers.principal, 'EPSON TM-T20');
  assert.equal(store.getUpdates().lastCheckAt, '2026-12-12T10:00:00.000Z');
  store.setUpdates({ installing: { from: '0.1.3', to: '0.2.0', notes: null } });
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'settings.json'), 'utf8')).updates.installing.to, '0.2.0', 'gravado na hora');
  store.setUpdates({ installing: { from: '../x', to: 1 } });
  assert.equal(store.getUpdates().installing, null);
  store.flush();
  fs.rmSync(dir, { recursive: true, force: true });
});
