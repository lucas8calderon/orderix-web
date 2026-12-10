'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { protocol } = require('electron');

/**
 * Serve o build React embarcado em weper://app, sem servidor local e sem página remota.
 * Rota que não é arquivo devolve o index.html (o React Router resolve /app/cozinha etc.).
 * Cada resposta leva a CSP; o script inline do tema entra por hash, não por 'unsafe-inline'.
 */
const SCHEME = 'weper';
const HOST = 'app';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function registerPrivilegedScheme() {
  protocol.registerSchemesAsPrivileged([{
    scheme: SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true },
  }]);
}

function inlineScriptHashes(html) {
  return [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => `'sha256-${crypto.createHash('sha256').update(match[1], 'utf8').digest('base64')}'`);
}

function buildCsp({ apiOrigin, scriptHashes = [] }) {
  const api = apiOrigin || '';
  const ws = api.replace(/^http/, 'ws');
  return [
    "default-src 'self'",
    `script-src 'self' ${scriptHashes.join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${api} https:`.replace(/\s+/g, ' ').trim(),
    "font-src 'self' data:",
    `connect-src 'self' ${api} ${ws} https://viacep.com.br`.replace(/\s+/g, ' ').trim(),
    "media-src 'self' data: blob: https:",
    "frame-src 'self' about: blob: data:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

/** Caminho dentro de rootDir, nunca fora (bloqueia ../ e barras invertidas). */
function resolveInside(rootDir, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;
  const target = path.normalize(path.join(rootDir, decoded));
  const root = path.normalize(rootDir + path.sep);
  return target.startsWith(root) ? target : null;
}

function registerAppProtocol({ rootDir, apiOrigin, logger }) {
  const indexFile = path.join(rootDir, 'index.html');
  let indexCache = null;

  function readIndex() {
    if (!indexCache) {
      const html = fs.readFileSync(indexFile, 'utf8');
      indexCache = { html, csp: buildCsp({ apiOrigin, scriptHashes: inlineScriptHashes(html) }) };
    }
    return indexCache;
  }

  protocol.handle(SCHEME, async (request) => {
    try {
      const url = new URL(request.url);
      if (url.host !== HOST) return new Response('Não encontrado', { status: 404 });
      const file = resolveInside(rootDir, url.pathname);
      if (!file) return new Response('Proibido', { status: 403 });
      let target = file;
      let isFile = false;
      try {
        isFile = fs.statSync(target).isFile();
      } catch { /* rota do React */ }
      if (!isFile) {
        // Arquivo com extensão que não existe é 404 de verdade; rota sem extensão é do React.
        if (path.extname(url.pathname)) return new Response('Não encontrado', { status: 404 });
        target = indexFile;
      }
      const { csp } = readIndex();
      const headers = {
        'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream',
        'Content-Security-Policy': csp,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Cache-Control': target === indexFile ? 'no-cache' : 'public, max-age=31536000, immutable',
      };
      const body = target === indexFile ? readIndex().html : fs.readFileSync(target);
      return new Response(body, { status: 200, headers });
    } catch (error) {
      logger?.error('Falha ao servir arquivo do app', error);
      return new Response('Erro', { status: 500 });
    }
  });
}

module.exports = { registerPrivilegedScheme, registerAppProtocol, buildCsp, inlineScriptHashes, resolveInside, SCHEME, HOST };
