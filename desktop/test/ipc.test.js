'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { INVOKE, EVENTS } = require('../src/ipc/channels');
const v = require('../src/ipc/validators');
const { isSafeExternalUrl, isAppUrl, isBlankPopup } = require('../src/main/urlPolicy');

const preload = fs.readFileSync(path.join(__dirname, '..', 'src', 'preload', 'index.js'), 'utf8');

test('o preload expõe exatamente os canais autorizados', () => {
  const invokeInPreload = [...preload.matchAll(/'(desktop:(?!event)[a-z-]+:[a-z-]+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(invokeInPreload, Object.values(INVOKE).sort());
  const eventsInPreload = [...preload.matchAll(/'(desktop:event:[a-z-]+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(eventsInPreload, Object.values(EVENTS).sort());
});

test('o preload não expõe ipcRenderer, require ou Node ao React', () => {
  const exposed = preload.slice(preload.indexOf('exposeInMainWorld'));
  assert.doesNotMatch(exposed, /ipcRenderer\s*[,}]/);
  assert.doesNotMatch(exposed, /\brequire\b/);
  assert.doesNotMatch(exposed, /process\./);
});

test('remetente confiável é só a origem do app', () => {
  assert.equal(v.isTrustedSender('weper://app/app/cozinha', 'weper://app'), true);
  assert.equal(v.isTrustedSender('https://evil.example/', 'weper://app'), false);
  assert.equal(v.isTrustedSender('weper://other/', 'weper://app'), false);
  assert.equal(v.isTrustedSender(undefined, 'weper://app'), false);
  assert.equal(v.isTrustedSender('http://localhost:3000/app', 'http://localhost:3000'), true);
});

test('validação de argumentos', () => {
  assert.equal(v.storeId(12), '12');
  assert.throws(() => v.storeId('1;rm'), v.IpcValidationError);
  assert.throws(() => v.jobId('../../etc'), v.IpcValidationError);
  assert.throws(() => v.windowModule('constructor'), v.IpcValidationError);
  assert.equal(v.windowModule('kds'), 'kds');
  assert.throws(() => v.plainObject([]), v.IpcValidationError);
});

test('aviso de pedido não leva dado do cliente', () => {
  const notice = v.orderNotice({ storeId: 1, orderId: 99, code: '#1042', channelLabel: 'Delivery', total: 'R$ 58,90', customerName: 'Maria', phone: '11999999999' });
  assert.deepEqual(Object.keys(notice).sort(), ['channelLabel', 'code', 'orderId', 'storeId', 'total']);
});

test('links externos só https, mailto e tel', () => {
  assert.equal(isSafeExternalUrl('https://wa.me/5511'), true);
  assert.equal(isSafeExternalUrl('mailto:contato@weper.com.br'), true);
  assert.equal(isSafeExternalUrl('http://example.com'), false);
  assert.equal(isSafeExternalUrl('file:///C:/Windows/system32/calc.exe'), false);
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('https://user:pass@example.com'), false);
  assert.equal(isAppUrl('weper://app/app', 'weper://app'), true);
  assert.equal(isAppUrl('https://www.weper.com.br', 'weper://app'), false);
  assert.equal(isBlankPopup('about:blank'), true);
  assert.equal(isBlankPopup('https://x'), false);
});
