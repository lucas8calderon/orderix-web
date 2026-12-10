'use strict';

/**
 * Desenvolvimento: sobe o dev server do React (mesmo código da web) e abre o Electron nele.
 * API: WEPER_DESKTOP_API_URL ou http://localhost:8081 (o backend local do launcher).
 */
const { spawn } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');

const desktopDir = path.join(__dirname, '..');
const webDir = path.join(desktopDir, '..');
const port = Number(process.env.PORT || 3000);
const apiUrl = process.env.WEPER_DESKTOP_API_URL || 'http://localhost:8081';
const children = [];

function run(command, args, options) {
  const child = spawn(command, args, { stdio: 'inherit', shell: false, ...options });
  children.push(child);
  child.on('exit', (code) => {
    children.forEach((other) => { if (other !== child && !other.killed) other.kill(); });
    process.exit(code ?? 0);
  });
  return child;
}

function waitForServer(retries = 240) {
  return new Promise((resolve, reject) => {
    const attempt = (left) => {
      http.get({ host: 'localhost', port, path: '/' }, (res) => { res.resume(); resolve(); })
        .on('error', () => (left <= 0 ? reject(new Error('Dev server não respondeu')) : setTimeout(() => attempt(left - 1), 500)));
    };
    attempt(retries);
  });
}

const reactScripts = path.join(webDir, 'node_modules', 'react-scripts', 'bin', 'react-scripts.js');
run(process.execPath, [reactScripts, 'start'], {
  cwd: webDir,
  env: { ...process.env, BROWSER: 'none', PORT: String(port), REACT_APP_API_BASE_URL: apiUrl },
});

waitForServer().then(() => {
  const electron = require('electron');
  run(electron, ['.'], { cwd: desktopDir, env: { ...process.env, WEPER_DESKTOP_ENV: 'development', WEPER_DESKTOP_API_URL: apiUrl } });
}).catch((error) => {
  console.error(error.message);
  children.forEach((child) => child.kill());
  process.exit(1);
});

process.on('SIGINT', () => children.forEach((child) => child.kill()));
