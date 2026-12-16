'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { readArtifacts, createPublisher, assertCredentials, stableInstallerName, IMMUTABLE, NO_CACHE } = require('../scripts/publish-r2');

const URL_BASE = 'https://updates.test/windows/stable';

function dist(version, content = 'instalador') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'weper-dist-'));
  const name = `Weper-Desktop-Setup-${version}-x64.exe`;
  const hash = crypto.createHash('sha512').update(content).digest('base64');
  fs.writeFileSync(path.join(dir, name), content);
  fs.writeFileSync(path.join(dir, `${name}.blockmap`), 'mapa');
  fs.writeFileSync(path.join(dir, 'latest.yml'), `version: ${version}\nreleaseNotes: Novidades\nfiles:\n  - url: ${name}\n    sha512: ${hash}\n    size: ${content.length}\n`);
  return { dir, name };
}

/** Bucket em memória, com a mesma visão pública que o app teria. */
function bucket({ range = 206 } = {}) {
  const objects = new Map();
  const order = [];
  return {
    objects,
    order,
    aws: {
      head: (key) => objects.get(key) || null,
      put(input) {
        if (input.onlyIfAbsent) assert.equal(objects.has(input.key), false);
        order.push(input.key);
        objects.set(input.key, { body: fs.readFileSync(input.file), Metadata: { sha512: input.sha512 }, cacheControl: input.cacheControl });
      },
      copy(input) {
        order.push(input.key);
        objects.set(input.key, { ...objects.get(input.from), cacheControl: input.cacheControl });
      },
    },
    async fetchImpl(url, options = {}) {
      const object = objects.get(new URL(url).pathname.slice(1));
      if (!object) return new Response('', { status: 404 });
      if (options.headers?.Range) return new Response(object.body.subarray(0, 2), { status: range });
      return new Response(options.method === 'HEAD' ? null : object.body, { status: 200, headers: { 'content-length': String(object.body.length) } });
    },
  };
}

function publisher(version, store, content) {
  const { dir } = dist(version, content);
  const artifacts = readArtifacts({ dist: dir, version });
  return createPublisher({ config: { updateUrl: URL_BASE }, artifacts, aws: store.aws, fetchImpl: store.fetchImpl, log() {} });
}

test('publica o latest.yml por último, com cache certo em cada arquivo', async () => {
  const store = bucket();
  assert.deepEqual(await publisher('1.0.0', store).publish(), { previous: null, published: '1.0.0', download: `${URL_BASE}/Weper-Desktop-Setup-x64.exe` });
  assert.deepEqual(store.order, [
    'windows/stable/Weper-Desktop-Setup-1.0.0-x64.exe',
    'windows/stable/Weper-Desktop-Setup-1.0.0-x64.exe.blockmap',
    'windows/stable/metadata/latest-1.0.0.yml',
    'windows/stable/latest.yml',
    'windows/stable/Weper-Desktop-Setup-x64.exe',
  ]);
  assert.equal(store.objects.get('windows/stable/latest.yml').cacheControl, NO_CACHE);
  assert.equal(store.objects.get(store.order[0]).cacheControl, IMMUTABLE);
});

test('recusa versão igual ou menor e mantém as anteriores', async () => {
  const store = bucket();
  await publisher('1.0.1', store).publish();
  await assert.rejects(publisher('1.0.1', store).publish(), /precisa ser maior/);
  await assert.rejects(publisher('1.0.0', store).publish(), /precisa ser maior/);
  await publisher('1.0.2', store, 'outro').publish();
  assert.ok(store.objects.has('windows/stable/Weper-Desktop-Setup-1.0.1-x64.exe'));
});

test('sem HTTP Range ou com arquivo trocado, o latest.yml não muda', async () => {
  const noRange = bucket({ range: 200 });
  await assert.rejects(publisher('1.0.0', noRange).publish(), /Range/);
  assert.equal(noRange.objects.has('windows/stable/latest.yml'), false);
  noRange.fetchImpl = bucket().fetchImpl;

  const store = bucket();
  store.objects.set('windows/stable/Weper-Desktop-Setup-1.0.0-x64.exe', { body: Buffer.from('x'), Metadata: { sha512: 'outro' } });
  await assert.rejects(publisher('1.0.0', store).publish(), /outro conteúdo/);
  assert.equal(store.objects.has('windows/stable/latest.yml'), false);
});

test('repetir uma publicação interrompida aproveita o que já subiu', async () => {
  const store = bucket();
  await publisher('1.0.0', store).publish();
  store.objects.delete('windows/stable/latest.yml');
  assert.equal((await publisher('1.0.0', store).publish()).published, '1.0.0');
});

test('arquivos incoerentes não são publicados', () => {
  const { dir, name } = dist('1.0.0');
  assert.throws(() => readArtifacts({ dist: dir, version: '1.0.1' }), /versão/);
  fs.writeFileSync(path.join(dir, name), 'instaladoX');
  assert.throws(() => readArtifacts({ dist: dir, version: '1.0.0' }), /hash/);
  fs.writeFileSync(path.join(dir, name), 'curto');
  assert.throws(() => readArtifacts({ dist: dir, version: '1.0.0' }), /tamanho/);
});

test('chave mal colada é apontada pelo nome, sem mostrar o valor', () => {
  const good = { AWS_ACCESS_KEY_ID: 'a'.repeat(32), AWS_SECRET_ACCESS_KEY: 'b'.repeat(64) };
  assert.doesNotThrow(() => assertCredentials(good));
  assert.throws(() => assertCredentials({ ...good, AWS_ACCESS_KEY_ID: '\u0016' }), /R2_ACCESS_KEY_ID.*recebidos 1\./);
  assert.throws(() => assertCredentials({ ...good, AWS_SECRET_ACCESS_KEY: 'segredo' }), (error) => /R2_SECRET_ACCESS_KEY/.test(error.message) && !error.message.includes('segredo'));
});

test('o link fixo do site recebe o instalador da versão publicada, com cache curto', async () => {
  const store = bucket();
  await publisher('1.0.0', store, 'um').publish();
  await publisher('1.0.1', store, 'dois').publish();
  const fixed = store.objects.get('windows/stable/Weper-Desktop-Setup-x64.exe');
  assert.equal(String(fixed.body), String(store.objects.get('windows/stable/Weper-Desktop-Setup-1.0.1-x64.exe').body));
  assert.equal(fixed.cacheControl, 'public, max-age=300');
  assert.equal(stableInstallerName('Weper-Desktop-Homolog-Setup-0.2.3-x64.exe', '0.2.3'), 'Weper-Desktop-Homolog-Setup-x64.exe');
});
