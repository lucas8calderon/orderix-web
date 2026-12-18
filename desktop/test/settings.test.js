'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { sanitizePrinting, sanitizeApp, defaultPrinting, printerForSector, autoSectorsFor } = require('../src/services/settings/schema');
const { createSettingsStore } = require('../src/services/settings/settingsStore');
const { createCrashGuard } = require('../src/main/crashGuard');
const { restoreBounds, minimumSize } = require('../src/main/windowState');
const { redact } = require('../src/services/logging/redact');
const { resolveEnvironment } = require('../src/main/environment');

test('impressão: valores estranhos caem no padrão seguro', () => {
  const out = sanitizePrinting({
    paper: '120',
    silent: 'sim',
    printers: { cozinha: 'EPSON\u0000TM-T20', hacker: 'x' },
    copies: { cozinha: 50, caixa: -3, delivery: 'abc' },
    auto: { enabled: true, sectors: { cozinha: true, bar: true }, channels: { delivery: ['cozinha', 'bar'], cardapio_digital: ['cozinha'] } },
    extra: 'ignorado',
  });
  assert.equal(out.paper, '80');
  assert.equal(out.silent, true);
  assert.equal(out.printers.cozinha, 'EPSONTM-T20');
  assert.equal(out.printers.hacker, undefined);
  assert.deepEqual(out.copies, { caixa: 1, cozinha: 5, expedicao: 1, delivery: 1 });
  assert.deepEqual(out.auto.channels.delivery, ['cozinha']);
  assert.deepEqual(out.auto.channels.cardapio_digital, []);
  // Marketplaces entram com o padrão quando a configuração antiga não os conhece. iFood desmarcado:
  // muitas lojas já imprimem pelo Gestor de Pedidos.
  assert.deepEqual(out.auto.channels.ifood, []);
  assert.deepEqual(out.auto.channels.food99, []);
  assert.deepEqual(out.auto.channels.keeta, ['cozinha', 'expedicao']);
  assert.equal(out.auto.sectors.bar, undefined);
  assert.equal(out.extra, undefined);
});

test('impressão automática começa desligada e sem setor responsável', () => {
  const printing = defaultPrinting();
  assert.equal(printing.auto.enabled, false);
  assert.deepEqual(autoSectorsFor(printing, 'delivery'), []);
});

test('impressora do setor cai na principal e depois na padrão do Windows', () => {
  assert.equal(printerForSector({ printers: { cozinha: 'K', principal: 'P' } }, 'cozinha'), 'K');
  assert.equal(printerForSector({ printers: { cozinha: '', principal: 'P' } }, 'cozinha'), 'P');
  assert.equal(printerForSector({ printers: {} }, 'cozinha'), '');
});

test('automática só com silenciosa e com o setor marcado neste computador', () => {
  const printing = sanitizePrinting({ auto: { enabled: true, sectors: { cozinha: true } } });
  assert.deepEqual(autoSectorsFor(printing, 'delivery'), ['cozinha']);
  assert.deepEqual(autoSectorsFor({ ...printing, silent: false }, 'delivery'), []);
});

test('app: iniciar com o Windows é desligado por padrão', () => {
  assert.equal(sanitizeApp({}).openAtLogin, false);
  assert.equal(sanitizeApp({ openAtLogin: 'true' }).openAtLogin, false);
  assert.equal(sanitizeApp({ openAtLogin: true }).openAtLogin, true);
});

test('configurações ficam por loja e sobrevivem ao reinício; arquivo corrompido não derruba', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'weper-desktop-'));
  const first = createSettingsStore(dir);
  first.setPrinting('10', { printers: { cozinha: 'Cozinha-80' } });
  first.setPrinting('20', { printers: { cozinha: 'Outra' } });
  first.flush();
  const deviceId = first.deviceId();

  const second = createSettingsStore(dir);
  assert.equal(second.getPrinting('10').printers.cozinha, 'Cozinha-80');
  assert.equal(second.getPrinting('20').printers.cozinha, 'Outra');
  assert.equal(second.getPrinting('30').printers.cozinha, '');
  assert.equal(second.deviceId(), deviceId);
  assert.throws(() => second.setPrinting('../x', {}), /Loja/);

  fs.writeFileSync(path.join(dir, 'settings.json'), '{ quebrado');
  const third = createSettingsStore(dir);
  assert.equal(third.getApp().closeToTray, true);
  assert.ok(fs.readdirSync(dir).some((name) => name.startsWith('settings.json.corrompido')));
});

test('janela volta ao monitor principal quando o monitor salvo sumiu', () => {
  const primary = { workArea: { x: 0, y: 0, width: 1920, height: 1040 } };
  const second = { workArea: { x: 1920, y: 0, width: 1280, height: 1000 } };
  const saved = { bounds: { x: 2000, y: 50, width: 1200, height: 800 }, maximized: true };
  assert.deepEqual(restoreBounds(saved, [primary, second], primary).bounds, saved.bounds);
  const restored = restoreBounds(saved, [primary], primary);
  assert.ok(restored.bounds.x >= 0 && restored.bounds.x + restored.bounds.width <= 1920);
  assert.equal(restored.maximized, true);
  assert.ok(restoreBounds(null, [primary], primary).bounds.width >= 1024);
});

test('a janela cabe na tela pequena com a escala do Windows em 125%', () => {
  const small = { workArea: { x: 0, y: 0, width: 1093, height: 574 } };
  const large = { workArea: { x: 0, y: 0, width: 1920, height: 1040 } };
  assert.deepEqual(minimumSize([small], small), { minWidth: 1024, minHeight: 574 });
  assert.deepEqual(minimumSize([large], large), { minWidth: 1024, minHeight: 640 });
  const { bounds } = restoreBounds(null, [small], small);
  assert.deepEqual(bounds, { x: 0, y: 0, width: 1093, height: 574 });
});

test('tela que cai recarrega sozinha, mas quedas em sequência param e esperam o operador', () => {
  let time = 0;
  const guard = createCrashGuard({ maxReloads: 3, windowMs: 1000, now: () => time });
  assert.deepEqual([1, 2, 3, 4].map(() => guard.shouldReload()), [true, true, true, false]);
  guard.reset();
  assert.equal(guard.shouldReload(), true);
  time = 5000;
  assert.deepEqual([1, 2, 3].map(() => guard.shouldReload()), [true, true, true]);
});

test('log nunca leva token, e-mail, telefone nem comanda', () => {
  const out = JSON.stringify(redact({
    message: 'Bearer abc.def.ghi falhou para maria@exemplo.com (11) 98765-4321 cpf 123.456.789-09',
    token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJlc2ln',
    html: '<p>Rua das Flores, 10</p>',
    customerName: 'Maria',
    orderId: 55,
  }));
  assert.doesNotMatch(out, /abc\.def|maria@|98765|123\.456|eyJhbGci|Flores|Maria/);
  assert.match(out, /"orderId":55/);
});

test('ambiente: app instalado sem config cai em produção; dev usa o servidor local', () => {
  const prod = resolveEnvironment({ isPackaged: true, baseDir: os.tmpdir() });
  assert.equal(prod.name, 'production');
  assert.equal(prod.apiBaseUrl, 'https://api.weper.com.br');
  assert.equal(prod.appOrigin, 'weper://app');
  assert.equal(prod.updates.allowUnsigned, false);
  const dev = resolveEnvironment({ isPackaged: false, env: {} });
  assert.equal(dev.useDevServer, true);
  assert.equal(dev.appOrigin, 'http://localhost:3000');
  const homolog = resolveEnvironment({ isPackaged: false, env: { WEPER_DESKTOP_ENV: 'homolog' } });
  assert.equal(homolog.rendererUrl, 'weper://app/');
  assert.match(homolog.apiBaseUrl, /^https:/);
});
