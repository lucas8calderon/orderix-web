'use strict';

/**
 * Gera o build do React para a Weper Desktop, a partir do MESMO código da web (../src).
 * Só muda o destino (desktop/renderer) e as variáveis do ambiente escolhido:
 *   WEPER_DESKTOP_ENV=homolog (padrão) | production
 * Não toca no build da web (../build).
 */
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { readReleaseConfig } = require('./release-config');

const desktopDir = path.join(__dirname, '..');
const webDir = path.join(desktopDir, '..');
let target;
try {
  target = readReleaseConfig(process.env);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const outDir = path.join(desktopDir, 'renderer');
fs.rmSync(outDir, { recursive: true, force: true });

const env = {
  ...process.env,
  // Igual ao build da web no Render: aviso de lint não derruba o build no CI.
  CI: 'false',
  BUILD_PATH: outDir,
  PUBLIC_URL: '/',
  REACT_APP_API_BASE_URL: target.apiBaseUrl,
  // O script inline do runtime do CRA quebraria a CSP; ele vira arquivo.
  INLINE_RUNTIME_CHUNK: 'false',
  GENERATE_SOURCEMAP: 'false',
  // Analytics e pixel de marketing não rodam no app instalado.
  REACT_APP_ANALYTICS_DISABLED: 'true',
  REACT_APP_GTM_CONTAINER_ID: '',
  REACT_APP_CLARITY_PROJECT_ID: '',
};

console.log(`Weper Desktop: build do React para ${target.label} (${target.apiBaseUrl})`);
const assertApi = spawnSync(process.execPath, [path.join(webDir, 'scripts', 'assert-api-url.js')], { cwd: webDir, env, stdio: 'inherit' });
if (assertApi.status !== 0) process.exit(assertApi.status || 1);

const reactScripts = path.join(webDir, 'node_modules', 'react-scripts', 'bin', 'react-scripts.js');
const build = spawnSync(process.execPath, [reactScripts, 'build'], { cwd: webDir, env, stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status || 1);

fs.mkdirSync(path.join(desktopDir, 'config'), { recursive: true });
fs.writeFileSync(path.join(desktopDir, 'config', 'app-config.json'), JSON.stringify({
  environment: target.name,
  builtAt: new Date().toISOString(),
  updates: { url: target.updateUrl, signed: target.signed, allowUnsigned: target.allowUnsigned },
}, null, 2));
if (!target.updateUrl) console.warn('Aviso: sem WEPER_DESKTOP_UPDATE_URL este instalador não se atualiza sozinho.');
else if (!target.signed && target.name === 'production' && !target.allowUnsigned) {
  console.warn('Aviso: sem certificado de assinatura este instalador de produção não se atualiza sozinho.');
}
console.log(`Pronto: ${outDir}`);
