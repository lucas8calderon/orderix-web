'use strict';

const { BrowserWindow, session } = require('electron');
const { PrintError } = require('./printQueue');
const { pageFor } = require('./page');

const PRINT_PARTITION = 'weper-print';
const LOAD_TIMEOUT_MS = 15000;
const PRINT_TIMEOUT_MS = 60000;
const MICRONS_PER_CSS_PX = 25400 / 96;

/** A comanda não busca nada fora: SVG do QR e estilo vêm dentro do HTML. */
const PRINT_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:";

let printSessionReady = false;

function printSession() {
  const ses = session.fromPartition(PRINT_PARTITION, { cache: false });
  if (!printSessionReady) {
    printSessionReady = true;
    ses.webRequest.onBeforeRequest((details, callback) => {
      callback({ cancel: !details.url.startsWith('data:') });
    });
    ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  }
  return ses;
}

function withCsp(html) {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${PRINT_CSP}">`;
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head([^>]*)>/i, `<head$1>${meta}`);
  return `<!doctype html><html><head>${meta}</head><body>${html}</body></html>`;
}

function timeout(promise, ms, error) {
  let handle;
  return Promise.race([
    promise,
    new Promise((_, reject) => { handle = setTimeout(() => reject(error), ms); }),
  ]).finally(() => clearTimeout(handle));
}

/**
 * Lista as impressoras do Windows. Uma janela qualquer da Weper serve de ponto de consulta.
 * O Electron não informa a impressora padrão em todas as versões; quando informa, vem marcada.
 */
async function listPrinters(webContents) {
  if (!webContents || webContents.isDestroyed()) return [];
  const printers = await webContents.getPrintersAsync();
  return printers.map((printer) => ({
    name: printer.name,
    displayName: printer.displayName || printer.name,
    description: printer.description || '',
    isDefault: Boolean(printer.isDefault || printer.options?.['printer-is-default'] === 'true' || printer.options?.isDefault === 'true'),
  }));
}

function createPrinterService({ logger, getQueryContents }) {
  async function resolveDevice(printerName) {
    const contents = getQueryContents();
    if (!contents) throw new PrintError('A Weper Desktop ainda está abrindo. A impressão tenta de novo.', { code: 'not_ready', retryable: true });
    const printers = await listPrinters(contents);
    if (!printers.length) throw new PrintError('Nenhuma impressora instalada no Windows.', { code: 'printer_not_found', retryable: true });
    if (!printerName) {
      const fallback = printers.find((printer) => printer.isDefault);
      return fallback ? fallback.name : '';
    }
    const match = printers.find((printer) => printer.name === printerName);
    if (!match) throw new PrintError(`Impressora "${printerName}" não encontrada. Ela está ligada e instalada?`, { code: 'printer_not_found', retryable: true });
    return match.name;
  }

  /**
   * Imprime a comanda sem abrir o diálogo do Windows.
   * Sucesso = o Chromium entregou ao spooler. Não é confirmação de papel: a maioria das
   * térmicas não devolve esse retorno.
   */
  async function print({ html, printerName, paper = '80', narrowPage = false, copies = 1 }) {
    const page = pageFor({ html, paper, narrowPage });
    const deviceName = await resolveDevice(printerName);
    const win = new BrowserWindow({
      show: false,
      width: 400,
      height: 800,
      webPreferences: {
        session: printSession(),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        javascript: true,
        webSecurity: true,
        spellcheck: false,
        offscreen: false,
      },
    });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (event) => event.preventDefault());
    try {
      const url = `data:text/html;charset=utf-8,${encodeURIComponent(withCsp(page.html))}`;
      try {
        await timeout(win.loadURL(url), LOAD_TIMEOUT_MS, new Error('timeout'));
      } catch (error) {
        throw new PrintError('A comanda não carregou para impressão.', { code: 'load_failed', retryable: true });
      }

      let heightPx = 0;
      try {
        heightPx = Number(await win.webContents.executeJavaScript(
          'Math.ceil(Math.max(document.body.scrollHeight, document.documentElement.scrollHeight))',
          true,
        )) || 0;
      } catch { /* segue com a altura mínima */ }

      // Bobina contínua: a página tem a altura do cupom (mínimo 5 cm), sem folha em branco no fim.
      const height = Math.max(50000, Math.ceil((heightPx + 8) * MICRONS_PER_CSS_PX));
      let copiesSent = 0;
      for (let index = 0; index < copies; index += 1) {
        // Uma chamada por via: alguns drivers térmicos ignoram o campo "copies".
        // eslint-disable-next-line no-await-in-loop
        await timeout(new Promise((resolve, reject) => {
          win.webContents.print({
            silent: true,
            deviceName,
            printBackground: true,
            color: false,
            margins: { marginType: 'none' },
            pageSize: { width: page.width, height },
            scaleFactor: 100,
            copies: 1,
            landscape: false,
          }, (success, failureReason) => {
            if (success) resolve();
            else {
              const error = new PrintError(`O Windows recusou a impressão (${failureReason || 'sem motivo'}).`, { code: 'print_failed', retryable: false });
              error.copiesSent = copiesSent;
              reject(error);
            }
          });
        }), PRINT_TIMEOUT_MS, Object.assign(new PrintError('A impressora não respondeu. Confira o papel antes de reimprimir.', { code: 'timeout', retryable: false }), { copiesSent }));
        copiesSent += 1;
      }
      return { copiesSent, printerName: deviceName };
    } catch (error) {
      if (error instanceof PrintError) throw error;
      logger?.error('Erro inesperado na impressão', error);
      throw new PrintError('Falha inesperada na impressão.', { code: 'print_failed', retryable: false });
    } finally {
      if (!win.isDestroyed()) win.destroy();
    }
  }

  return { print, list: () => listPrinters(getQueryContents()) };
}

module.exports = { createPrinterService, listPrinters, withCsp, PRINT_CSP };
