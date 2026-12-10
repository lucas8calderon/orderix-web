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
const environments = require('../config/environments.json');

const desktopDir = path.join(__dirname, '..');
const webDir = path.join(desktopDir, '..');
const envName = process.env.WEPER_DESKTOP_ENV || 'homolog';
const target = environments[envName];
if (!target || envName === 'development') {
  console.error(`Ambiente inválido para build: "${envName}". Use homolog ou production.`);
  process.exit(1);
}

const outDir = path.join(desktopDir, 'renderer');
fs.rmSync(outDir, { recursive: true, force: true });

const env = {
  ...process.env,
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
fs.writeFileSync(path.join(desktopDir, 'config', 'app-config.json'), JSON.stringify({ environment: envName, builtAt: new Date().toISOString() }, null, 2));
console.log(`Pronto: ${outDir}`);
