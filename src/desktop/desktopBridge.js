/**
 * Ponte com a Weper Desktop (Electron). No navegador `window.weperDesktop` não existe e tudo
 * aqui devolve null/false: a web segue igual, sem nenhuma API nativa.
 */
export function getDesktop() {
  if (typeof window === 'undefined') return null;
  const bridge = window.weperDesktop;
  return bridge && bridge.isDesktop === true && bridge.apiVersion >= 1 ? bridge : null;
}

export function isDesktop() {
  return getDesktop() != null;
}

export const DESKTOP_SECTORS = [
  { id: 'caixa', label: 'Caixa' },
  { id: 'cozinha', label: 'Cozinha' },
  { id: 'expedicao', label: 'Expedição' },
  { id: 'delivery', label: 'Delivery' },
];

export const DESKTOP_CHANNELS = [
  { id: 'delivery', label: 'Delivery' },
  { id: 'balcao', label: 'Balcão' },
  { id: 'mesa', label: 'Mesas' },
  { id: 'comanda', label: 'Comandas' },
  { id: 'autoatendimento', label: 'Autoatendimento' },
  { id: 'pedido_cliente', label: 'Pedido por cliente' },
  { id: 'garcom', label: 'Garçom (app)' },
  { id: 'ifood', label: 'iFood' },
  { id: 'food99', label: '99Food' },
  { id: 'keeta', label: 'Keeta' },
  { id: 'cardapio_digital', label: 'Cardápio digital', unavailable: 'O cardápio QR ainda não envia pedidos.' },
];

/** Preferências de impressão desta loja neste computador, guardadas pela DesktopRuntime. */
let printPrefs = { silent: true };

export function setDesktopPrintPrefs(prefs) {
  printPrefs = { ...printPrefs, ...(prefs || {}) };
}

export function desktopSilentPrint() {
  return isDesktop() && printPrefs.silent !== false;
}
