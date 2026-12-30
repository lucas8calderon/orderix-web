'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { pageFor } = require('../src/services/printer/page');
const { sanitizePrinting, defaultPrinting } = require('../src/services/settings/schema');

const html = '<!doctype html><html><head><style>body{width:58mm}</style></head><body>x</body></html>';

test('página de 58 e 80 mm não muda para quem já imprime', () => {
  assert.deepEqual(pageFor({ html, paper: '58' }), { html, width: 58000 });
  assert.deepEqual(pageFor({ html, paper: '80' }), { html, width: 80000 });
  assert.deepEqual(pageFor({ html, paper: '80', narrowPage: true }), { html, width: 80000 });
  assert.equal(pageFor({ html, paper: 'x' }).width, 80000);
});

test('página de 48 mm vale só na bobina de 58 e vence o estilo da comanda', () => {
  const page = pageFor({ html, paper: '58', narrowPage: true });
  assert.equal(page.width, 48000);
  assert.ok(page.html.indexOf('width:48mm!important') > page.html.indexOf('width:58mm'));
  assert.ok(page.html.indexOf('width:48mm!important') < page.html.indexOf('</head>'));
  assert.match(pageFor({ html: '<p>x</p>', paper: '58', narrowPage: true }).html, /48mm!important.*<p>x<\/p>/);
});

test('opção de 48 mm começa desligada e sobrevive à configuração antiga', () => {
  assert.equal(defaultPrinting().narrowPage, false);
  assert.equal(sanitizePrinting({ paper: '58' }).narrowPage, false);
  assert.equal(sanitizePrinting({ narrowPage: 'sim' }).narrowPage, false);
  assert.equal(sanitizePrinting({ paper: '58' }, sanitizePrinting({ narrowPage: true })).narrowPage, true);
});
