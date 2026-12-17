import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThermalPrintPanel } from './ThermalPrintPanel';
import { saveSession, clearSession } from '../services/session';
import { ensureDeliveryReceiptRoute } from '../services/deliveryRouteApi';
import { ensureDeliveryRunLink, regenerateDeliveryRunLink } from '../services/deliveryRunApi';
import { getDeliverySettings } from '../services/deliveryService';

jest.mock('../services/deliveryService', () => ({
  ...jest.requireActual('../services/deliveryService'),
  getDeliverySettings: jest.fn(),
}));

jest.mock('../services/deliveryRouteApi', () => ({
  ensureDeliveryReceiptRoute: jest.fn(),
  apiErrorMessage: (error, fallback) => error?.response?.data?.message || fallback,
}));

jest.mock('../services/deliveryRunApi', () => ({
  ...jest.requireActual('../services/deliveryRunApi'),
  ensureDeliveryRunLink: jest.fn(),
  regenerateDeliveryRunLink: jest.fn(),
}));

jest.mock('qrcode', () => ({
  __esModule: true,
  default: { toString: jest.fn((url, options) => jest.requireActual('qrcode').toString(url, options)) },
}));

function installIframePrint() {
  const probe = document.createElement('iframe');
  document.body.appendChild(probe);
  const win = probe.contentWindow;
  if (win) {
    Object.getPrototypeOf(win).print = function print() {};
  }
  probe.remove();
}

beforeAll(() => { installIframePrint(); });
beforeEach(() => {
  ensureDeliveryRunLink.mockImplementation(() => Promise.resolve({ data: { enabled: false } }));
  // Loja sem tempo de entrega configurado: a comanda sai sem a previsão.
  getDeliverySettings.mockImplementation(() => Promise.resolve({ data: {} }));
});
afterEach(() => {
  clearSession();
  delete process.env.REACT_APP_THERMAL_PRINT_SCOPE;
  window.localStorage.removeItem('weper.thermal.paper');
  jest.restoreAllMocks();
  document.querySelectorAll('iframe').forEach((frame) => frame.remove());
});
test('clientes não habilitados preservam a tela atual', () => {
  const { container } = render(<ThermalPrintPanel />);
  expect(container).toBeEmptyDOMElement();
});
test('teste apresenta instruções, falha de impressão e relatório copiável sem clipboard', async () => {
  saveSession('test', { storeId: 3 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  const append = document.body.appendChild.bind(document.body);
  jest.spyOn(document.body, 'appendChild').mockImplementation((node) => {
    const added = append(node);
    if (node.tagName === 'IFRAME' && node.contentWindow) {
      node.contentWindow.print = () => { throw new Error('bloqueado'); };
    }
    return added;
  });
  render(<ThermalPrintPanel />);
  fireEvent.click(screen.getByRole('button', { name: 'Imprimir teste KP-IM609' }));
  expect(screen.getByRole('alert')).toHaveTextContent(/Não foi possível enviar a comanda/);
  fireEvent.click(screen.getByRole('button', { name: 'Copiar relatório de teste' }));
  expect((await screen.findByLabelText('Relatório para suporte')).value).toContain('"state": "error"');
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/copie o relatório/i));
});
test('a bobina 58 mm fica neste navegador e a comanda sai em 58 mm', () => {
  saveSession('test', { storeId: 3 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  render(<ThermalPrintPanel />);
  expect(screen.getByRole('heading', { name: 'Impressão térmica USB — 80 mm' })).toBeInTheDocument();
  fireEvent.mouseDown(screen.getByLabelText('Bobina'));
  fireEvent.click(screen.getByRole('option', { name: '58 mm — portátil USB/Bluetooth' }));
  expect(window.localStorage.getItem('weper.thermal.paper')).toBe('58');
  expect(screen.getByRole('heading', { name: 'Impressão térmica — 58 mm' })).toBeInTheDocument();
  expect(screen.getByText(/papel 58 mm/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Imprimir teste 58 mm' }));
  const frame = document.querySelector('iframe');
  expect(frame.dataset.printed).toBe('1');
  expect(frame.getAttribute('style').replace(/\s/g, '')).toContain('width:58mm');
  const printed = frame.contentDocument.documentElement.innerHTML;
  expect(printed).toContain('width: 58mm');
  expect(printed).toContain('padding: 1.5mm 12mm 1.5mm 2mm');
  expect(printed).toContain('text-align: right');
  expect(printed).toContain('57,00');
  expect(printed).not.toContain('display: flex');
  expect(printed).not.toContain('width: 80mm');
  expect(printed).not.toContain('width: 48mm');
});
test('na conta a bobina gravada formata a comanda sem mostrar o diagnóstico', () => {
  saveSession('test', { storeId: 3 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  window.localStorage.setItem('weper.thermal.paper', '58');
  render(<ThermalPrintPanel account={{ orders: [{ id: 9, products: [{ name: 'Café', quantity: 1, value: 4 }] }] }} />);
  expect(screen.queryByLabelText('Bobina')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Imprimir' }));
  const html = document.querySelector('iframe').contentDocument.documentElement.innerHTML;
  expect(html).toContain('width: 58mm');
  expect(html).toContain('Café');
});
test('na conta mostra só o botão Imprimir, sem o diagnóstico e sem aba nova', () => {
  saveSession('test', { storeId: 3 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  const open = jest.spyOn(window, 'open');
  render(<ThermalPrintPanel account={{ orders: [{ id: 9, products: [{ name: 'Café', quantity: 1, value: 4 }] }] }} placeLabel="Comanda 21" />);
  expect(screen.queryByText(/Impressão térmica USB/)).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Resultado no papel')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Copiar relatório de teste' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Imprimir' }));
  expect(open).not.toHaveBeenCalled();
  const frame = document.querySelector('iframe');
  expect(frame.dataset.printed).toBe('1');
  expect(frame.contentDocument.documentElement.innerHTML).toContain('Comanda 21');
  expect(frame.contentDocument.documentElement.innerHTML).not.toContain('NÃO É COMPROVANTE DE PAGAMENTO');
  expect(frame.contentDocument.documentElement.innerHTML).not.toContain('WEPER');
});
function deliveryAccount() {
  return {
    orders: [{
      id: 158,
      displayCode: '0158',
      customerName: 'João Silva',
      customerPhone: '11977776666',
      deliveryFulfillment: 'DELIVERY',
      createdAt: '2026-11-14T20:35:00',
      deliveryStreet: 'Rua das Flores',
      deliveryNumber: '120',
      deliveryNeighborhood: 'Centro',
      deliveryCity: 'São Paulo',
      deliveryState: 'SP',
      deliveryFee: 5,
      totalAmount: 55,
      products: [{ name: 'X-Burger', quantity: 2, value: 25 }],
    }],
  };
}
test('entrega oferece as duas vias; a da cozinha sai sem rota, endereço nem valores', async () => {
  saveSession('test', { storeId: 3, storeName: 'Weper Burger' });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  ensureDeliveryReceiptRoute.mockClear();
  render(<ThermalPrintPanel account={deliveryAccount()} />);
  expect(screen.queryByRole('button', { name: 'Imprimir' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Imprimir motoboy' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Imprimir cozinha' }));
  await waitFor(() => {
    expect(document.querySelector('iframe')?.dataset.printed).toBe('1');
  });
  const frame = document.querySelector('iframe');
  const html = frame.contentDocument.documentElement.innerHTML;
  expect(html).toContain('VIA COZINHA');
  expect(html).toContain('PEDIDO #0158');
  expect(html).toContain('Cliente: João Silva');
  expect(html).toContain('2x X-Burger');
  ['Rua das Flores', 'ROTA DE ENTREGA', '<svg', 'TOTAL', 'R$'].forEach((value) => expect(html).not.toContain(value));
  expect(ensureDeliveryReceiptRoute).not.toHaveBeenCalled();
});
test('via motoboy coloca o QR na comanda e não o telefone', async () => {
  saveSession('test', { storeId: 3 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  ensureDeliveryReceiptRoute.mockResolvedValue({
    data: { publicUrl: 'https://www.weper.com.br/rotas/token-somente', storeName: 'Weper Burger' },
  });
  render(<ThermalPrintPanel account={deliveryAccount()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Imprimir motoboy' }));
  await waitFor(() => {
    expect(document.querySelector('iframe')?.dataset.printed).toBe('1');
  });
  const html = document.querySelector('iframe').contentDocument.documentElement.innerHTML;
  expect(html).toContain('aria-label="QR Code da rota"');
  expect(html).toMatch(/<svg[^>]*viewBox="0 0 \d+ \d+"/);
  expect(html).not.toContain('<img');
  expect(html).toContain('WEPER BURGER');
  expect(html).toContain('PEDIDO #0158');
  expect(html).toContain('Escaneie para abrir a rota');
  expect(html).toContain('Rua das Flores, 120');
  expect(html).not.toContain('VIA COZINHA');
  expect(html).not.toContain('11977776666');
  expect(html).not.toContain('token-somente');
  expect(ensureDeliveryReceiptRoute).toHaveBeenCalledWith(158);
});
test('na conta, falha ao imprimir aparece como erro', () => {
  saveSession('test', { storeId: 3 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  const append = document.body.appendChild.bind(document.body);
  jest.spyOn(document.body, 'appendChild').mockImplementation((node) => {
    const added = append(node);
    if (node.tagName === 'IFRAME') {
      Object.defineProperty(node, 'contentWindow', { configurable: true, get: () => null });
      Object.defineProperty(node, 'contentDocument', { configurable: true, get: () => null });
    }
    return added;
  });
  render(<ThermalPrintPanel account={{ orders: [{ id: 9, products: [{ name: 'Café', quantity: 1, value: 4 }] }] }} />);
  fireEvent.click(screen.getByRole('button', { name: 'Imprimir' }));
  expect(screen.getByRole('alert')).toHaveTextContent(/Não foi possível imprimir neste navegador/);
});

test('com o QR do entregador ligado, a via motoboy imprime INICIAR ENTREGA e permite gerar um QR novo', async () => {
  saveSession('test', { storeId: 3 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  const token = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNO12';
  const other = 'ZYXWVUTSRQPONMLKJIHGFEDCBAzyxwvutsrqponml_-';
  ensureDeliveryRunLink.mockResolvedValue({ data: { enabled: true, publicUrl: `https://www.weper.com.br/entrega/${token}` } });
  regenerateDeliveryRunLink.mockResolvedValue({ data: { enabled: true, publicUrl: `https://www.weper.com.br/entrega/${other}` } });
  const QRCode = (await import('qrcode')).default;
  QRCode.toString.mockImplementation(() => Promise.resolve('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29" shape-rendering="crispEdges"><path fill="#ffffff" d="M0 0h29v29H0z"/><path stroke="#000000" d="M2 2.5h7m3 0h1M2 3.5h1"/></svg>'));
  render(<ThermalPrintPanel account={deliveryAccount()} />);
  expect(screen.queryByRole('button', { name: 'Gerar novo QR do entregador' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Imprimir motoboy' }));
  await waitFor(() => expect(document.querySelector('iframe')?.dataset.printed).toBe('1'));
  const html = document.querySelector('iframe').contentDocument.documentElement.innerHTML;
  expect(html).toContain('INICIAR ENTREGA');
  expect(html).not.toContain(token);

  fireEvent.click(await screen.findByRole('button', { name: 'Gerar novo QR do entregador' }));
  expect(screen.getByRole('alert')).toHaveTextContent('O QR impresso antes deixa de funcionar.');
  expect(regenerateDeliveryRunLink).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Gerar e imprimir' }));
  await waitFor(() => expect(regenerateDeliveryRunLink).toHaveBeenCalledWith(158));
  expect(ensureDeliveryReceiptRoute).not.toHaveBeenCalled();
});
