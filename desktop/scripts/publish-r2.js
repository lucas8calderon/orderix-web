'use strict';

/**
 * Publica no Cloudflare R2 uma versão já empacotada em desktop/dist.
 *
 *   node scripts/publish-r2.js check     confere só os arquivos locais
 *   node scripts/publish-r2.js publish   confere, envia e libera a versão
 *
 * Ordem: instalador e blockmap → conferência pela URL pública → latest.yml por último. Enquanto o
 * latest.yml não muda, nenhum cliente enxerga a versão nova; uma falha no meio não afeta ninguém.
 *
 * Ambiente: WEPER_DESKTOP_ENV, WEPER_DESKTOP_UPDATE_URL, R2_ACCOUNT_ID, R2_DESKTOP_BUCKET e
 * AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY (lidas pela AWS CLI, nunca impressas).
 */
const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');
const semver = require('semver');
const { readReleaseConfig } = require('./release-config');

const IMMUTABLE = 'public, max-age=31536000, immutable';
// O link fixo muda a cada versão: cache curto para o site entregar a nova em minutos.
const STABLE_LINK_CACHE = 'public, max-age=300';

/** Weper-Desktop-Setup-0.2.3-x64.exe → Weper-Desktop-Setup-x64.exe */
function stableInstallerName(name, version) {
  const fixed = name.replace(`-${version}-`, '-');
  ensure(fixed !== name, `O nome ${name} não traz a versão ${version}.`);
  return fixed;
}
const NO_CACHE = 'no-cache, max-age=0, must-revalidate';

class ReleaseError extends Error {}
const ensure = (condition, message) => { if (!condition) throw new ReleaseError(message); };

function sha512(file) {
  const hash = crypto.createHash('sha512');
  const handle = fs.openSync(file, 'r');
  const buffer = Buffer.alloc(1024 * 1024);
  try {
    for (let read = fs.readSync(handle, buffer); read > 0; read = fs.readSync(handle, buffer)) hash.update(buffer.subarray(0, read));
  } finally {
    fs.closeSync(handle);
  }
  return hash.digest('base64');
}

/** O que está em dist é coerente: versão, nome, tamanho e hash do latest.yml batem com o instalador. */
function readArtifacts({ dist, version, signed }) {
  const metadataFile = path.join(dist, 'latest.yml');
  ensure(fs.existsSync(metadataFile), 'latest.yml não foi gerado. Falta WEPER_DESKTOP_UPDATE_URL no build?');
  const metadata = yaml.load(fs.readFileSync(metadataFile, 'utf8'));
  ensure(metadata?.version === version, `latest.yml é da versão ${metadata?.version}, e o package.json, da ${version}.`);
  ensure(semver.valid(version) && !semver.prerelease(version), `Versão inválida para publicar: ${version}.`);
  ensure(Array.isArray(metadata.files) && metadata.files.length === 1, 'latest.yml deveria ter um instalador só.');
  ensure(String(metadata.releaseNotes || '').trim(), `Escreva desktop/release-notes/${version}.md: o cliente lê esse texto antes de atualizar.`);
  const [entry] = metadata.files;
  const name = entry.url;
  ensure(/^[A-Za-z0-9.-]+\.exe$/.test(name) && name.includes(version), `Nome de instalador inesperado: ${name}.`);
  const installer = path.join(dist, name);
  ensure(fs.existsSync(installer), `Instalador não encontrado: ${name}.`);
  const { size } = fs.statSync(installer);
  ensure(size === entry.size, 'O tamanho do instalador não bate com o latest.yml.');
  const hash = sha512(installer);
  ensure(hash === entry.sha512, 'O hash do instalador não bate com o latest.yml.');
  const blockmap = `${installer}.blockmap`;
  ensure(fs.existsSync(blockmap), 'Falta o .blockmap do instalador.');
  if (signed) {
    const appUpdate = yaml.load(fs.readFileSync(path.join(dist, 'win-unpacked', 'resources', 'app-update.yml'), 'utf8'));
    ensure(appUpdate?.publisherName?.length, 'Instalador assinado sem publisherName: o app não conferiria o publicador.');
  }
  return { version, name, size, sha512: hash, installer, blockmap, metadataFile };
}

function createPublisher({ config, artifacts, aws, fetchImpl = fetch, log = console.log }) {
  const prefix = new URL(config.updateUrl).pathname.replace(/^\/+/, '');
  const key = (name) => (prefix ? `${prefix}/${name}` : name);
  const publicUrl = (name) => `${config.updateUrl}/${name}`;
  const bust = () => `?check=${Date.now()}`;

  async function remoteVersion() {
    const response = await fetchImpl(publicUrl('latest.yml') + bust(), { cache: 'no-store' });
    if (response.status === 404) return null;
    ensure(response.ok, `Não foi possível ler o latest.yml publicado (HTTP ${response.status}).`);
    const value = yaml.load(await response.text())?.version;
    ensure(semver.valid(value), 'O latest.yml publicado não tem uma versão válida.');
    return value;
  }

  async function assertNewer() {
    const current = await remoteVersion();
    ensure(!current || semver.gt(artifacts.version, current), `A versão publicada é ${current}. A ${artifacts.version} precisa ser maior.`);
    return current;
  }

  /** Arquivo versionado nunca é sobrescrito. Repetir a publicação do mesmo arquivo é permitido. */
  function putImmutable(file, name, contentType) {
    const hash = sha512(file);
    const existing = aws.head(key(name));
    if (existing) {
      ensure(existing.Metadata?.sha512 === hash, `${name} já existe no R2 com outro conteúdo. Use um número de versão novo.`);
      log(`Já enviado: ${name}`);
      return;
    }
    aws.put({ key: key(name), file, contentType, cacheControl: IMMUTABLE, sha512: hash, onlyIfAbsent: true });
    log(`Enviado: ${name}`);
  }

  async function assertReachable() {
    const head = await fetchImpl(publicUrl(artifacts.name), { method: 'HEAD' });
    ensure(head.ok, `O instalador não abre pela URL pública (HTTP ${head.status}).`);
    ensure(Number(head.headers.get('content-length')) === artifacts.size, 'O instalador público tem outro tamanho.');
    const range = await fetchImpl(publicUrl(artifacts.name), { headers: { Range: 'bytes=0-1' } });
    ensure(range.status === 206, 'A distribuição não atende HTTP Range: o download diferencial não funcionaria.');
    await range.arrayBuffer();
    const blockmap = await fetchImpl(publicUrl(`${artifacts.name}.blockmap`), { method: 'HEAD' });
    ensure(blockmap.ok, `O blockmap não abre pela URL pública (HTTP ${blockmap.status}).`);
  }

  return {
    async publish() {
      const previous = await assertNewer();
      putImmutable(artifacts.installer, artifacts.name, 'application/vnd.microsoft.portable-executable');
      putImmutable(artifacts.blockmap, `${artifacts.name}.blockmap`, 'application/octet-stream');
      await assertReachable();
      // Cópia por versão: é ela que volta a ser o latest.yml num rollback.
      putImmutable(artifacts.metadataFile, `metadata/latest-${artifacts.version}.yml`, 'text/yaml');
      await assertNewer();
      aws.put({ key: key('latest.yml'), file: artifacts.metadataFile, contentType: 'text/yaml', cacheControl: NO_CACHE });
      const now = await remoteVersion();
      ensure(now === artifacts.version, `O latest.yml foi enviado, mas a URL pública ainda responde ${now}. Confira o cache do domínio.`);
      // Endereço fixo do botão "Baixar" do site: sempre a última versão publicada neste canal.
      const fixed = stableInstallerName(artifacts.name, artifacts.version);
      aws.copy({ from: key(artifacts.name), key: key(fixed), contentType: 'application/vnd.microsoft.portable-executable', cacheControl: STABLE_LINK_CACHE });
      return { previous, published: now, download: publicUrl(fixed) };
    },
  };
}

/** O R2 só responde "400 Bad Request" a uma chave mal colada. Aqui o erro diz qual é, sem mostrar o valor. */
function assertCredentials(env) {
  const check = (name, value, size) => ensure(
    new RegExp(`^[a-f0-9]{${size}}$`, 'i').test(value || ''),
    `${name} não parece uma chave do R2: esperados ${size} caracteres de 0 a 9 e a a f, recebidos ${(value || '').length}. Cadastre o secret de novo.`,
  );
  check('R2_ACCESS_KEY_ID', env.AWS_ACCESS_KEY_ID, 32);
  check('R2_SECRET_ACCESS_KEY', env.AWS_SECRET_ACCESS_KEY, 64);
}

/** AWS CLI: já vem nos runners do GitHub e evita mais uma dependência no projeto. */
function createAws({ accountId, bucket }) {
  ensure(/^[a-f0-9]{32}$/i.test(accountId || ''), 'R2_ACCOUNT_ID ausente ou inválido.');
  ensure(bucket, 'R2_DESKTOP_BUCKET ausente.');
  assertCredentials(process.env);
  const run = (args) => execFileSync('aws', ['s3api', ...args, '--bucket', bucket, '--endpoint-url', `https://${accountId}.r2.cloudflarestorage.com`, '--region', 'auto', '--output', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, AWS_REQUEST_CHECKSUM_CALCULATION: 'when_required', AWS_RESPONSE_CHECKSUM_VALIDATION: 'when_required' },
  });
  return {
    head(key) {
      try {
        return JSON.parse(run(['head-object', '--key', key]));
      } catch (error) {
        if (/\(404\)|Not Found/.test(String(error.stderr))) return null;
        throw new ReleaseError(`Falha ao consultar ${key} no R2: ${String(error.stderr || error.message).trim().slice(0, 300)}`);
      }
    },
    copy({ from, key, contentType, cacheControl }) {
      try {
        run(['copy-object', '--key', key, '--copy-source', `${bucket}/${from}`, '--metadata-directive', 'REPLACE', '--content-type', contentType, '--cache-control', cacheControl]);
      } catch (error) {
        throw new ReleaseError(`Falha ao copiar ${from} para ${key} no R2: ${String(error.stderr || error.message).trim().slice(0, 300)}`);
      }
    },
    put({ key, file, contentType, cacheControl, sha512: hash, onlyIfAbsent }) {
      const args = ['put-object', '--key', key, '--body', file, '--content-type', contentType, '--cache-control', cacheControl];
      if (hash) args.push('--metadata', `sha512=${hash}`);
      if (onlyIfAbsent) args.push('--if-none-match', '*');
      try {
        run(args);
      } catch (error) {
        throw new ReleaseError(`Falha ao enviar ${key} ao R2: ${String(error.stderr || error.message).trim().slice(0, 300)}`);
      }
    },
  };
}

async function main() {
  const command = process.argv[2];
  ensure(['check', 'publish'].includes(command), 'Uso: node scripts/publish-r2.js check|publish');
  const config = readReleaseConfig(process.env);
  ensure(config.updateUrl, 'Defina WEPER_DESKTOP_UPDATE_URL.');
  const { version } = require('../package.json');
  const artifacts = readArtifacts({ dist: path.join(__dirname, '..', 'dist'), version, signed: config.signed });
  console.log(`Arquivos conferidos: ${artifacts.name} (${(artifacts.size / 1048576).toFixed(1)} MB)`);
  if (command === 'check') return;
  ensure(config.updateUrl.startsWith('https://'), 'A publicação exige HTTPS.');
  const aws = createAws({ accountId: process.env.R2_ACCOUNT_ID, bucket: process.env.R2_DESKTOP_BUCKET });
  const result = await createPublisher({ config, artifacts, aws }).publish();
  const summary = `Weper Desktop ${result.published} publicada em ${config.label} (antes: ${result.previous || 'nenhuma'}).`;
  console.log(summary);
  console.log(`Link fixo do site: ${result.download}`);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n\nsha512: \`${artifacts.sha512}\`\n`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error instanceof ReleaseError ? error.message : error);
    process.exit(1);
  });
}

module.exports = { readArtifacts, createPublisher, assertCredentials, stableInstallerName, ReleaseError, IMMUTABLE, NO_CACHE };
