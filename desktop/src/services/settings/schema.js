'use strict';

/**
 * Formato das configurações locais da Weper Desktop. Funções puras: o que chega do React
 * passa por aqui antes de ser gravado, e o que é lido do disco também.
 *
 * As impressoras ficam por loja e por computador: nunca sobem ao servidor.
 */
const SECTORS = ['caixa', 'cozinha', 'expedicao', 'delivery'];
const SECTOR_LABELS = { caixa: 'Caixa', cozinha: 'Cozinha', expedicao: 'Expedição', delivery: 'Delivery' };

/** Canais da impressão automática. `cardapio_digital` existe na tela, mas o cardápio QR ainda não envia pedidos. */
const CHANNELS = ['delivery', 'balcao', 'mesa', 'comanda', 'autoatendimento', 'pedido_cliente', 'garcom', 'ifood', 'food99', 'keeta', 'cardapio_digital'];
const PAPERS = ['58', '80'];
const MAX_COPIES = 5;
const PRINTER_NAME_MAX = 200;

const DEFAULT_APP = Object.freeze({
  openAtLogin: false,
  startMaximized: true,
  minimizeToTray: false,
  closeToTray: true,
  soundAlerts: true,
  nativeNotifications: true,
  autoUpdate: true,
});

function defaultPrinting() {
  return {
    paper: '80',
    narrowPage: false,
    silent: true,
    printers: { principal: '', caixa: '', cozinha: '', expedicao: '', delivery: '' },
    copies: { caixa: 1, cozinha: 1, expedicao: 1, delivery: 1 },
    auto: {
      enabled: false,
      sectors: { caixa: false, cozinha: false, expedicao: false, delivery: false },
      channels: {
        delivery: ['cozinha', 'expedicao'],
        balcao: ['cozinha'],
        mesa: ['cozinha'],
        comanda: ['cozinha'],
        autoatendimento: ['cozinha'],
        pedido_cliente: ['cozinha'],
        garcom: ['cozinha'],
        // Marketplaces: o pedido só chega aqui depois de aceito (manual ou aceite automático).
        // iFood desmarcado: muitas lojas já imprimem pelo Gestor de Pedidos; quem não imprime marca aqui.
        ifood: [],
        food99: [],
        keeta: ['cozinha', 'expedicao'],
        cardapio_digital: [],
      },
    },
  };
}

const isPlainObject = (value) => value != null && typeof value === 'object' && !Array.isArray(value);

function bool(value, fallback) {
  return typeof value === 'boolean' ? value : fallback;
}

function printerName(value) {
  if (typeof value !== 'string') return '';
  // Nome de impressora do Windows: texto livre, mas sem caracteres de controle.
  return value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, PRINTER_NAME_MAX);
}

function copies(value) {
  const number = Math.floor(Number(value));
  if (!Number.isFinite(number)) return 1;
  return Math.min(MAX_COPIES, Math.max(1, number));
}

function sanitizeApp(input, base = DEFAULT_APP) {
  const source = isPlainObject(input) ? input : {};
  const out = {};
  Object.keys(DEFAULT_APP).forEach((key) => {
    out[key] = bool(source[key], bool(base[key], DEFAULT_APP[key]));
  });
  return out;
}

function sanitizePrinting(input, base = defaultPrinting()) {
  const source = isPlainObject(input) ? input : {};
  const fallback = isPlainObject(base) ? base : defaultPrinting();
  const defaults = defaultPrinting();
  const out = defaultPrinting();

  out.paper = PAPERS.includes(String(source.paper)) ? String(source.paper) : (PAPERS.includes(String(fallback.paper)) ? String(fallback.paper) : defaults.paper);
  out.narrowPage = bool(source.narrowPage, bool(fallback.narrowPage, defaults.narrowPage));
  out.silent = bool(source.silent, bool(fallback.silent, defaults.silent));

  const printers = isPlainObject(source.printers) ? source.printers : {};
  const basePrinters = isPlainObject(fallback.printers) ? fallback.printers : {};
  ['principal', ...SECTORS].forEach((key) => {
    out.printers[key] = printerName(key in printers ? printers[key] : basePrinters[key]);
  });

  const sourceCopies = isPlainObject(source.copies) ? source.copies : {};
  const baseCopies = isPlainObject(fallback.copies) ? fallback.copies : {};
  SECTORS.forEach((sector) => {
    out.copies[sector] = copies(sector in sourceCopies ? sourceCopies[sector] : baseCopies[sector]);
  });

  const auto = isPlainObject(source.auto) ? source.auto : {};
  const baseAuto = isPlainObject(fallback.auto) ? fallback.auto : {};
  out.auto.enabled = bool(auto.enabled, bool(baseAuto.enabled, false));
  const sectors = isPlainObject(auto.sectors) ? auto.sectors : {};
  const baseSectors = isPlainObject(baseAuto.sectors) ? baseAuto.sectors : {};
  SECTORS.forEach((sector) => {
    out.auto.sectors[sector] = bool(sectors[sector], bool(baseSectors[sector], false));
  });
  const channels = isPlainObject(auto.channels) ? auto.channels : {};
  const baseChannels = isPlainObject(baseAuto.channels) ? baseAuto.channels : defaults.auto.channels;
  CHANNELS.forEach((channel) => {
    const raw = channel in channels ? channels[channel] : baseChannels[channel];
    const list = Array.isArray(raw) ? raw : defaults.auto.channels[channel];
    out.auto.channels[channel] = [...new Set(list.filter((sector) => SECTORS.includes(sector)))];
  });
  // O cardápio digital é vitrine: não gera pedido, então não imprime nada.
  out.auto.channels.cardapio_digital = [];
  return out;
}

/** Impressora de um setor: a do setor, senão a principal, senão a padrão do Windows (''). */
function printerForSector(printing, sector) {
  const printers = printing?.printers || {};
  return printers[sector] || printers.principal || '';
}

/** Setores que este computador imprime sozinho para um canal. */
function autoSectorsFor(printing, channel) {
  if (!printing?.auto?.enabled || !printing.silent) return [];
  const wanted = printing.auto.channels?.[channel] || [];
  return wanted.filter((sector) => printing.auto.sectors?.[sector]);
}

function isValidStoreKey(value) {
  return typeof value === 'string' ? /^\d{1,18}$/.test(value) : Number.isSafeInteger(value) && value > 0;
}

module.exports = {
  SECTORS,
  SECTOR_LABELS,
  CHANNELS,
  PAPERS,
  MAX_COPIES,
  DEFAULT_APP,
  defaultPrinting,
  sanitizeApp,
  sanitizePrinting,
  printerForSector,
  autoSectorsFor,
  isValidStoreKey,
};
