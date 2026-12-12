import { diagnosticReport, fitNarrowPrintFrame, loadDeliveryReceiptOptions, openThermalPrint, readThermalPaper, RECEIPT_COPY, receiptHtml, resolveThermalPaper, TEST_ACCOUNT, thermalEnabled, thermalPageWidth, writeThermalPaper } from './thermalPrint';
import { formatCurrency } from '../services/accessControl';
import { saveSession, clearSession } from '../services/session';
import { ensureDeliveryReceiptRoute } from '../services/deliveryRouteApi';
import { ensureDeliveryRunLink, regenerateDeliveryRunLink } from '../services/deliveryRunApi';

jest.mock('../services/deliveryRouteApi', () => ({
  ensureDeliveryReceiptRoute: jest.fn(),
  apiErrorMessage: (error, fallback) => error?.response?.data?.message || fallback,
}));

jest.mock('../services/deliveryRunApi', () => ({
  ...jest.requireActual('../services/deliveryRunApi'),
  ensureDeliveryRunLink: jest.fn(() => Promise.resolve({ data: { enabled: false } })),
  regenerateDeliveryRunLink: jest.fn(),
}));

jest.mock('qrcode', () => ({
  __esModule: true,
  default: { toString: jest.fn((url, options) => jest.requireActual('qrcode').toString(url, options)) },
}));

const QR_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29" shape-rendering="crispEdges"><path fill="#ffffff" d="M0 0h29v29H0z"/><path stroke="#000000" d="M2 2.5h7m3 0h1M2 3.5h1"/></svg>\n';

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
afterEach(() => {
  clearSession();
  jest.restoreAllMocks();
  delete process.env.REACT_APP_THERMAL_PRINT_SCOPE;
  window.localStorage.removeItem('weper.thermal.paper');
  document.querySelectorAll('iframe').forEach((frame) => frame.remove());
});
test('bobina 58 mm formata a página em 58 mm e fica neste navegador', () => {
  expect(readThermalPaper()).toBe('80');
  expect(writeThermalPaper('estreita')).toBe('80');
  expect(window.localStorage.getItem('weper.thermal.paper')).toBe('80');
  expect(writeThermalPaper('58')).toBe('58');
  expect(readThermalPaper()).toBe('58');
  expect(resolveThermalPaper('80')).toBe('80');
  expect(resolveThermalPaper()).toBe('58');
  expect(thermalPageWidth('58')).toBe('58mm');
  expect(thermalPageWidth('80mm')).toBe('80mm');

  const html = receiptHtml(TEST_ACCOUNT, { test: true });
  expect(html).toContain('width: 58mm');
  expect(html).toContain('font: 11pt/1.35 monospace');
  expect(html).toContain('padding: 1.5mm 12mm 1.5mm 2mm');
  expect(html).toContain('size: 58mm auto');
  expect(html).toContain('height: auto');
  expect(html).toContain('overflow-wrap: break-word');
  expect(html).toContain('hyphens: manual');
  expect(html).toContain('.line { display: block; }');
  expect(html).toContain('.line > span:last-child { display: block; margin-top: 0.4mm; text-align: right; white-space: nowrap; }');
  expect(html).not.toContain('display: flex');
  expect(html).not.toContain('overflow-wrap: anywhere');
  expect(html).not.toContain('width: 80mm');
  expect(html).not.toContain('width: 48mm');
  expect(html).not.toContain('size: 48mm');
  expect(html).toContain('Hambúrguer com queijo');
  expect(html).toContain('57,00');
  expect(html).toContain('<strong>TOTAL</strong><span>');
  const wide = receiptHtml(TEST_ACCOUNT, { paper: '80' });
  expect(wide).toContain('width: 80mm');
  expect(wide).toContain('display: flex');
  expect(wide).toContain('overflow-wrap: anywhere');
  expect(wide).toContain('@page { margin: 0; }');
  expect(wide).not.toContain('size: 80mm auto');
  expect(wide).not.toContain('padding: 1.5mm 12mm 1.5mm 2mm');

  const pickup = receiptHtml({
    orders: [{
      id: 2,
      displayCode: '2',
      customerName: 'Lucas Calderon',
      deliveryFulfillment: 'PICKUP',
      paymentMethod: 'PIX',
      onlinePayment: true,
      totalAmount: 7.99,
      products: [{ name: 'Guaraná Antártica Lata 350ml', quantity: 1, value: 7.99 }],
    }],
  }, { paper: '58', placeLabel: 'Retirada #2 – Lucas Calderon' });
  expect(pickup).toContain('O pedido será retirado na loja.');
  expect(pickup).toContain('<strong>1x Guaraná Antártica Lata 350ml</strong><span>');
  expect(pickup).toContain('<strong>TOTAL</strong><span>');
  expect(pickup.match(/7,99/g).length).toBeGreaterThanOrEqual(2);
  expect(pickup).toContain('padding: 1.5mm 12mm 1.5mm 2mm');
  expect(pickup).not.toContain('overflow-wrap: anywhere');

  const delivery = receiptHtml({
    orders: [{
      id: 158,
      displayCode: '0158',
      customerName: 'João',
      deliveryFulfillment: 'DELIVERY',
      products: [{ name: 'X-Burger', quantity: 1, value: 10 }],
    }],
  }, { paper: '58', routeQrByOrderId: { 158: QR_SVG } });
  expect(delivery).toContain('width: 58mm');
  expect(delivery).toContain('width: 40mm');
  expect(delivery).toContain('padding: 1.5mm 12mm 1.5mm 2mm');
  expect(delivery).toContain('size: 58mm auto');
  expect(delivery).toContain('text-align: right');
  expect(delivery).toContain('10,00');
  expect(delivery).toContain('<strong>TOTAL</strong><span>');
  expect(delivery).not.toContain('display: flex');
  expect(delivery).not.toContain('overflow-wrap: anywhere');
  expect(delivery).not.toContain('width: 80mm');
  expect(delivery).not.toContain('width: 48mm');
  expect(delivery).not.toContain('size: 48mm');

  saveSession('test', { storeId: 1 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  openThermalPrint(TEST_ACCOUNT);
  expect(document.querySelector('iframe').getAttribute('style').replace(/\s/g, '')).toContain('width:58mm');
  const report = diagnosticReport({ result: 'Imprimiu corretamente' });
  expect(report).toContain('"paper": "58mm"');
  expect(diagnosticReport({ result: 'Imprimiu corretamente', paper: '80' })).toContain('"paper": "80mm"');
});
test('bobina 58 mm encolhe o iframe à altura do conteúdo e a de 80 mm não', () => {
  const narrow = document.createElement('iframe');
  narrow.style.cssText = 'position:fixed;left:-10000px;top:0;width:58mm;height:200mm;border:0;';
  fitNarrowPrintFrame(narrow, {
    body: { getBoundingClientRect: () => ({ height: 180.2 }), scrollHeight: 100, offsetHeight: 90 },
  }, '58');
  expect(narrow.getAttribute('style').replace(/\s/g, '')).toContain('width:58mm');
  expect(narrow.getAttribute('style').replace(/\s/g, '')).toContain('height:181px');

  const wide = document.createElement('iframe');
  wide.style.cssText = 'position:fixed;left:-10000px;top:0;width:80mm;height:200mm;border:0;';
  fitNarrowPrintFrame(wide, {
    body: { getBoundingClientRect: () => ({ height: 180 }), scrollHeight: 180, offsetHeight: 180 },
  }, '80');
  expect(wide.getAttribute('style').replace(/\s/g, '')).toContain('height:200mm');
  expect(wide.getAttribute('style').replace(/\s/g, '')).not.toContain('height:180px');
});
test('flag desativada, loja permitida e liberação global exigem contexto da loja', () => {
  expect(thermalEnabled({ storeId: 1 }, '')).toBe(false);
  expect(thermalEnabled({ storeId: 1 }, '11')).toBe(false);
  expect(thermalEnabled({ storeId: 1 }, '1, 2')).toBe(true);
  expect(thermalEnabled({ storeId: 9 }, 'all')).toBe(true);
  expect(thermalEnabled({ storeId: 9 }, ' ALL ')).toBe(true);
  expect(thermalEnabled({ storeId: 4 }, ' 4 , 8 ')).toBe(true);
  expect(thermalEnabled({ storeId: 4 }, 'almost')).toBe(false);
  expect(thermalEnabled(null, 'all')).toBe(false);
  expect(thermalEnabled({ storeId: '' }, 'all')).toBe(false);
});
test('cupom escapa dados, mantém acentos, quantidades e adicionais', () => {
  const account = JSON.parse(JSON.stringify(TEST_ACCOUNT));
  account.orders[0].products[0].observation = '<img src=x onerror=alert(1)> ação';
  const html = receiptHtml(account, { test: true, placeLabel: '<mesa>' });
  expect(html).toContain('&lt;img');
  expect(html).toContain('&lt;mesa&gt;');
  expect(html).not.toContain('<img');
  expect(html).not.toContain('<mesa>');
  expect(html).toContain('ação');
  expect(html).toContain('2x');
  expect(html).toContain('Bacon');
  expect(html).toContain('57,00');
  expect(html).toContain('width: 80mm');
  expect(html).toContain('@page { margin: 0; }');
  expect(html).not.toContain('size: 80mm auto');
  expect(html).not.toContain('NÃO É DOCUMENTO FISCAL');
  expect(html).not.toContain('NÃO É COMPROVANTE DE PAGAMENTO');
  expect(html).not.toContain('WEPER');
  expect(html).not.toMatch(/cupom fiscal|recibo|quitad/i);
  expect(() => receiptHtml({ orders: [] })).toThrow();
});
test('comanda espelha a tela: nome longo, acentos, adicionais, observação e código', () => {
  const html = receiptHtml({
    orders: [{
      id: 41,
      displayCode: '0041',
      customerName: 'João',
      status: 'CANCELLED',
      cancelReason: 'Cliente desistiu',
      paymentMethod: 'PIX',
      deliveryFee: 12.34,
      discount: 5,
      totalAmount: 99,
      observation: 'Sem pressa',
      products: [{
        name: 'Pão de queijo com nome extremamente longo para a bobina de 80 mm',
        quantity: 2,
        value: 8,
        observation: 'Bem assado, açúcar à parte',
        extras: [{ name: 'Requeijão', quantity: 2, price: 1.5 }],
        mandatoryGroups: [{ id: 7, name: 'Tamanho', items: [{ id: 3, name: 'Médio', price: 2 }] }],
        mandatorySelections: [{ mandatoryGroupId: 7, selectedItemId: 3 }],
      }, {
        name: 'Água com gás',
        quantity: 1.5,
        value: 4,
      }],
    }],
  }, { placeLabel: 'Mesa 12' });
  expect(html).toContain('Pedido #0041 · João');
  expect(html).not.toContain('Pedido #41 ');
  expect(html).not.toContain('Código 0041');
  expect(html).toContain('Mesa 12');
  expect(html).toContain('Pão de queijo com nome extremamente longo para a bobina de 80 mm');
  expect(html).toContain('2x');
  expect(html).toContain('1,5x Água com gás');
  expect(html).toContain('Tamanho: Médio');
  expect(html).toContain('Extra: 2x Requeijão');
  expect(html).toContain('açúcar');
  expect(html).toContain('Obs.:');
  expect(html).toContain('Observação do pedido:');
  expect(html).toContain('Sem pressa');
  expect(html).toContain('Cancelado: Cliente desistiu');
  expect(html).toContain('26,00');
  expect(html).toContain('TOTAL');
  expect(html).toContain('99,00');
  expect(html).not.toContain('PIX');
  expect(html).not.toContain('Pago');
  expect(html).not.toContain('A receber');
  expect(html).not.toContain('12,34');
  expect(html).not.toContain('WEPER');
  expect(html).not.toContain('NÃO É DOCUMENTO FISCAL');
  expect(html).toContain('overflow-wrap: anywhere');
});
test('dois itens do mesmo produto não compartilham adicional nem observação', () => {
  const html = receiptHtml({
    orders: [{
      id: 147,
      customerName: 'Balcão',
      orderSource: 'COUNTER',
      totalAmount: 55,
      products: [{
        id: 9,
        name: 'Dog Maluco',
        quantity: 1,
        value: 26,
        observation: 'com ovo',
        mandatoryGroups: [{ id: 1, name: 'Adicionais', items: [{ id: 4, name: 'Ovo', price: 3 }] }],
        mandatorySelections: [{ mandatoryGroupId: 1, selectedItemId: 4 }],
      }, {
        id: 9,
        name: 'Dog Maluco',
        quantity: 1,
        value: 26,
        observation: 'sem ovo',
        mandatoryGroups: [{ id: 1, name: 'Adicionais', items: [{ id: 4, name: 'Ovo', price: 3 }] }],
        mandatorySelections: [],
      }],
    }],
  }, { placeLabel: 'Pedido 147' });
  expect(html).toContain('Pedido #147 · Balcão');
  expect(html).not.toMatch(/>\s*Pedido 147\s*</);
  expect(html.split('Adicionais: Ovo').length - 1).toBe(1);
  expect(html).toContain('Obs.:');
  expect(html).toContain('com ovo');
  expect(html).toContain('sem ovo');
  expect(html).not.toContain('RETIRADA NA LOJA');
  expect(html).toContain('TOTAL');
  expect(html).toContain('55,00');
  expect(html).not.toContain('WEPER');
});
test('entrega mostra endereço, complemento e referência; retirada não inventa endereço', () => {
  const qr = QR_SVG;
  const delivery = receiptHtml({
    orders: [{
      id: 158,
      displayCode: '0158',
      customerName: 'João Silva',
      customerPhone: '11999998888',
      deliveryFulfillment: 'DELIVERY',
      orderSource: 'DELIVERY',
      createdAt: '2026-11-14T20:35:00',
      deliveryStreet: 'Rua das Flores',
      deliveryNumber: '120',
      deliveryNeighborhood: 'Centro',
      deliveryCity: 'São Paulo',
      deliveryState: 'SP',
      deliveryComplement: 'Casa 2',
      deliveryReference: 'portão azul',
      deliveryFee: 5,
      totalAmount: 55,
      products: [{ name: 'X-Burger', quantity: 2, value: 25 }],
    }],
  }, {
    storeName: 'Weper Burger',
    routeQrByOrderId: { 158: qr },
  });
  expect(delivery).toContain('WEPER BURGER');
  expect(delivery).toContain('PEDIDO #0158');
  expect(delivery).toContain('14/11/2026 - 17:35');
  expect(delivery).toContain('ENTREGA');
  expect(delivery).toContain('Cliente: João Silva');
  expect(delivery).toContain('Rua das Flores, 120');
  expect(delivery).toContain('Centro - São Paulo/SP');
  expect(delivery).toContain('Compl.: Casa 2');
  expect(delivery).toContain('Ref.: portão azul');
  expect(delivery).toContain('2x X-Burger');
  expect(delivery).toContain('Taxa entrega');
  expect(delivery).toContain('5,00');
  expect(delivery).toContain('TOTAL');
  expect(delivery).toContain('55,00');
  expect(delivery).toContain('ROTA DE ENTREGA');
  expect(delivery).toContain('Escaneie para abrir a rota');
  expect(delivery).toContain(qr.trim());
  expect(delivery).toContain('class="qr"');
  expect(delivery).not.toContain('<img');
  expect(delivery).toContain('margin: 4mm auto');
  const at = (label) => {
    const index = delivery.indexOf(label);
    expect(index).toBeGreaterThanOrEqual(0);
    return index;
  };
  expect(at('PEDIDO #0158')).toBeLessThan(at('2x X-Burger'));
  expect(at('2x X-Burger')).toBeLessThan(at('Taxa entrega'));
  expect(at('Taxa entrega')).toBeLessThan(at('TOTAL'));
  expect(at('TOTAL')).toBeLessThan(at('A receber na entrega'));
  expect(at('A receber na entrega')).toBeLessThan(at('ROTA DE ENTREGA'));
  expect(at('ROTA DE ENTREGA')).toBeLessThan(at('<svg'));
  expect(at('<svg')).toBeLessThan(at('Escaneie para abrir a rota'));
  expect(at('Escaneie para abrir a rota')).toBeLessThan(at('<h3>ENTREGA</h3>'));
  expect(at('<h3>ENTREGA</h3>')).toBeLessThan(at('Cliente: João Silva'));
  expect(at('Cliente: João Silva')).toBeLessThan(at('Rua das Flores, 120'));
  expect(at('Rua das Flores, 120')).toBeLessThan(at('Centro - São Paulo/SP'));
  expect(at('Centro - São Paulo/SP')).toBeLessThan(at('Compl.: Casa 2'));
  expect(at('Compl.: Casa 2')).toBeLessThan(at('Ref.: portão azul'));
  expect(delivery).not.toContain('[QR CODE]');
  expect(delivery).not.toContain('11999998888');
  expect(delivery).not.toContain('RETIRADA NA LOJA');
  expect(delivery).not.toContain('COMANDA');
  expect(delivery).not.toContain('Fim da comanda');
  expect(delivery).toContain('width: 80mm');
  expect(delivery).toContain('@page { margin: 0; }');

  const missingDetails = receiptHtml({
    orders: [{
      id: 21,
      customerName: 'Ana',
      deliveryFulfillment: 'DELIVERY',
      deliveryStreet: 'Rua das Flores',
      deliveryNumber: '100',
      deliveryComplement: '  ',
      deliveryReference: null,
      products: [{ name: 'Suco', quantity: 1, value: 10 }],
    }],
  });
  expect(missingDetails).toContain('Rua das Flores, 100');
  expect(missingDetails).toContain('<h3>ENTREGA</h3>');
  expect(missingDetails).toContain('Cliente: Ana');
  expect(missingDetails).not.toContain('ROTA DE ENTREGA');
  expect(missingDetails).not.toContain('Escaneie para abrir a rota');
  expect(missingDetails.indexOf('TOTAL')).toBeLessThan(missingDetails.indexOf('<h3>ENTREGA</h3>'));
  expect(missingDetails).not.toContain('Compl.:');
  expect(missingDetails).not.toContain('Ref.:');
  expect(missingDetails).not.toContain('null');

  const pickup = receiptHtml({
    orders: [{
      id: 22,
      customerName: 'Ana',
      deliveryFulfillment: 'PICKUP',
      orderSource: 'PICKUP',
      deliveryStreet: 'Rua que não deve sair',
      deliveryComplement: 'apto 9',
      deliveryReference: 'portão',
      products: [{ name: 'Suco', quantity: 1, value: 10 }],
    }],
  });
  expect(pickup).toContain('RETIRADA NA LOJA');
  expect(pickup).toContain('O pedido será retirado na loja.');
  expect(pickup).not.toContain('Rua que não deve sair');
  expect(pickup).not.toContain('Complemento:');
  expect(pickup).not.toContain('apto 9');
});

function deliveryPrintOrder(extra) {
  return {
    id: 158,
    displayCode: '0158',
    customerName: 'João Silva',
    deliveryFulfillment: 'DELIVERY',
    orderSource: 'DELIVERY',
    deliveryStreet: 'Rua das Flores',
    deliveryNumber: '120',
    totalAmount: 55,
    products: [{ name: 'X-Burger', quantity: 1, value: 50 }],
    ...extra,
  };
}

function paymentComesAfterTotal(html, label) {
  const totalAt = html.indexOf('TOTAL');
  const payAt = html.indexOf(label);
  expect(totalAt).toBeGreaterThanOrEqual(0);
  expect(payAt).toBeGreaterThan(totalAt);
  return payAt;
}

test('comanda de entrega mostra pago com Pix, a receber e a forma', () => {
  const paid = receiptHtml({
    orders: [deliveryPrintOrder({
      paymentStatus: 'PAID',
      paymentMethod: 'PIX',
      onlinePayment: true,
    })],
  }, { routeQrByOrderId: { 158: QR_SVG } });
  paymentComesAfterTotal(paid, 'Pago · Pix');
  expect(paid.indexOf('Pago · Pix')).toBeLessThan(paid.indexOf('ROTA DE ENTREGA'));
  expect(paid).not.toContain('A receber');
  expect(paid).not.toContain('Dinheiro');

  const cash = receiptHtml({
    orders: [deliveryPrintOrder({
      paymentStatus: null,
      paymentMethod: 'CASH',
      onlinePayment: false,
    })],
  }, { routeQrByOrderId: { 158: QR_SVG } });
  paymentComesAfterTotal(cash, 'A receber na entrega');
  expect(cash.indexOf('A receber na entrega')).toBeLessThan(cash.indexOf('ROTA DE ENTREGA'));
  expect(cash).toContain('Dinheiro');
  expect(cash).not.toContain('Pago');

  const pickup = receiptHtml({
    orders: [{
      id: 22,
      customerName: 'Ana',
      deliveryFulfillment: 'PICKUP',
      orderSource: 'PICKUP',
      paymentMethod: 'DEBIT',
      onlinePayment: false,
      products: [{ name: 'Suco', quantity: 1, value: 10 }],
    }],
  });
  paymentComesAfterTotal(pickup, 'A receber na retirada');
  expect(pickup).toContain('Cartão de débito');
  expect(pickup).toContain('COMANDA');
  expect(pickup).not.toContain('ROTA DE ENTREGA');
  expect(pickup).not.toContain('Pago');
  expect(pickup).not.toContain('A receber na entrega');

  const noMethod = receiptHtml({
    orders: [deliveryPrintOrder({
      paymentMethod: null,
      onlinePayment: false,
    })],
  });
  paymentComesAfterTotal(noMethod, 'A receber na entrega');
  expect(noMethod).not.toContain('Pix');
  expect(noMethod).not.toContain('Dinheiro');
  expect(noMethod).not.toContain('Cartão');
  expect(noMethod).not.toContain('Pago');

  const paidWithoutMethod = receiptHtml({
    orders: [deliveryPrintOrder({
      paymentStatus: 'APPROVED',
      paymentMethod: '',
      onlinePayment: true,
    })],
  });
  expect(paidWithoutMethod).toContain('>Pago<');
  expect(paidWithoutMethod).not.toContain('Pago ·');
  expect(paidWithoutMethod).not.toContain('Pix');

  const onlinePending = receiptHtml({
    orders: [deliveryPrintOrder({
      paymentMethod: 'PIX',
      onlinePayment: true,
    })],
  });
  expect(onlinePending).toContain('Não pago');
  expect(onlinePending).toContain('Pix');
  expect(onlinePending).not.toContain('A receber na entrega');
  expect(onlinePending).not.toContain('Pago ·');
});
test('dinheiro na entrega com troco sai na via da cozinha e na do motoboy', () => {
  const line = `O cliente escolheu o pagamento na entrega e precisa de troco para ${formatCurrency(100)}.`;
  const order = deliveryPrintOrder({
    paymentMethod: 'CASH',
    onlinePayment: false,
    deliveryChangeFor: 100,
  });
  const options = { routeQrByOrderId: { 158: QR_SVG } };
  const kitchen = receiptHtml({ orders: [order] }, { copy: RECEIPT_COPY.KITCHEN });
  const courier = receiptHtml({ orders: [order] }, { ...options, copy: RECEIPT_COPY.COURIER });
  expect(kitchen).toContain('VIA COZINHA');
  expect(kitchen).toContain(line);
  expect(kitchen).not.toContain('TOTAL');
  expect(kitchen).not.toContain('A receber');
  expect(kitchen).not.toContain('Rua das Flores');
  expect(courier).toContain(line);
  expect(courier).toContain('A receber na entrega');
  expect(courier).toContain('Dinheiro');
  expect(courier.indexOf('A receber na entrega')).toBeLessThan(courier.indexOf(line));
  expect(receiptHtml({
    orders: [deliveryPrintOrder({ paymentMethod: 'CASH', onlinePayment: false, changeFor: 80 })],
  }, { copy: RECEIPT_COPY.KITCHEN })).toContain(`precisa de troco para ${formatCurrency(80)}.`);

  const quiet = [
    deliveryPrintOrder({ paymentMethod: 'CASH', onlinePayment: false }),
    deliveryPrintOrder({ paymentMethod: 'CASH', onlinePayment: false, deliveryChangeFor: 0 }),
    deliveryPrintOrder({ paymentMethod: 'CASH', onlinePayment: false, deliveryChangeFor: '' }),
    deliveryPrintOrder({ paymentMethod: 'PIX', onlinePayment: false, deliveryChangeFor: 100 }),
    deliveryPrintOrder({ paymentMethod: 'CREDIT', onlinePayment: false, deliveryChangeFor: 100 }),
    deliveryPrintOrder({ paymentMethod: 'DEBIT', onlinePayment: false, deliveryChangeFor: 100 }),
    deliveryPrintOrder({ paymentMethod: 'PIX', onlinePayment: true, deliveryChangeFor: 100 }),
    {
      ...deliveryPrintOrder({ paymentMethod: 'CASH', onlinePayment: false, deliveryChangeFor: 100 }),
      deliveryFulfillment: 'PICKUP',
      orderSource: 'PICKUP',
    },
  ];
  quiet.forEach((item) => {
    expect(receiptHtml({ orders: [item] }, { copy: RECEIPT_COPY.KITCHEN })).not.toContain('precisa de troco');
    expect(receiptHtml({ orders: [item] }, options)).not.toContain('precisa de troco');
  });
});
test('o QR da entrega recebe só a URL e a comanda não repete o link', async () => {
  const QRCode = (await import('qrcode')).default;
  ensureDeliveryReceiptRoute.mockResolvedValue({
    data: {
      publicUrl: 'https://www.weper.com.br/rotas/abc',
      storeName: 'Weper Burger',
    },
  });
  const account = {
    orders: [{
      id: 158,
      displayCode: '0158',
      customerName: 'João',
      customerPhone: '11988887777',
      deliveryFulfillment: 'DELIVERY',
      deliveryStreet: 'Rua das Flores',
      deliveryNumber: '120',
      products: [{ name: 'X-Burger', quantity: 1, value: 10 }],
    }],
  };
  const options = await loadDeliveryReceiptOptions(account);
  expect(ensureDeliveryReceiptRoute).toHaveBeenCalledWith(158);
  expect(QRCode.toString).toHaveBeenCalledWith(
    'https://www.weper.com.br/rotas/abc',
    expect.objectContaining({ type: 'svg', margin: 2, errorCorrectionLevel: 'M' }),
  );
  const html = receiptHtml(account, options);
  expect(html).toContain(options.routeQrByOrderId[158].trim());
  expect(html).toMatch(/<div class="qr" role="img" aria-label="QR Code da rota"><svg /);
  expect(html).not.toContain('<img');
  expect(html).not.toContain('https://www.weper.com.br/rotas/abc');
  expect(html).not.toContain('11988887777');

  ensureDeliveryReceiptRoute.mockResolvedValue({
    data: { publicUrl: 'https://www.weper.com.br/rotas/abc?telefone=11988887777' },
  });
  await expect(loadDeliveryReceiptOptions(account)).rejects.toThrow('QR');
});
test('o QR já está desenhado no iframe quando print() é chamado', () => {
  saveSession('test', { storeId: 1 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  let snapshot = null;
  const append = document.body.appendChild.bind(document.body);
  jest.spyOn(document.body, 'appendChild').mockImplementation((node) => {
    const added = append(node);
    if (node.tagName === 'IFRAME' && node.contentWindow) {
      node.contentWindow.print = () => {
        const doc = node.contentDocument;
        const qr = doc.querySelector('.qr svg');
        snapshot = {
          hasSvg: Boolean(qr),
          paths: qr ? qr.querySelectorAll('path').length : 0,
          images: doc.querySelectorAll('img').length,
        };
      };
    }
    return added;
  });
  const result = openThermalPrint({
    orders: [deliveryPrintOrder({ id: 158 })],
  }, { routeQrByOrderId: { 158: QR_SVG } });
  expect(result.state).toBe('print_requested');
  expect(snapshot).toEqual({ hasSvg: true, paths: 2, images: 0 });
});
test('via cozinha da entrega mostra o preparo, sem endereço, rota, QR, valores ou pagamento', () => {
  ensureDeliveryReceiptRoute.mockClear();
  saveSession('test', { storeId: 1, storeName: 'Minions' });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  const order = deliveryPrintOrder({
    createdAt: '2026-11-30T20:50:00',
    deliveryNeighborhood: 'Vila Menezes',
    deliveryCity: 'Itaquaquecetuba',
    deliveryState: 'SP',
    deliveryComplement: 'Casa 2',
    deliveryReference: 'portão azul',
    deliveryFee: 5,
    paymentMethod: 'CASH',
    onlinePayment: false,
    observation: 'Caprichar',
    products: [{
      name: 'Dog Bacon',
      quantity: 1,
      value: 26,
      observation: 'sem cebola',
      extras: [{ name: 'Queijo', quantity: 1, price: 2 }],
      mandatoryGroups: [{ id: 1, name: 'Adicionais', items: [{ id: 4, name: 'Calabresa', price: 5 }] }],
      mandatorySelections: [{ mandatoryGroupId: 1, selectedItemId: 4 }],
    }],
  });
  const html = receiptHtml({ orders: [order] }, { copy: RECEIPT_COPY.KITCHEN });
  expect(html).toContain('MINIONS');
  expect(html).toContain('VIA COZINHA');
  expect(html).toContain('PEDIDO #0158');
  expect(html).toContain('30/11/2026 - 17:50');
  expect(html).toContain('Cliente: João Silva');
  expect(html).toContain('1x Dog Bacon');
  expect(html).toContain('Adicionais: Calabresa');
  expect(html).toContain('Extra: 1x Queijo');
  expect(html).toContain('sem cebola');
  expect(html).toContain('Caprichar');
  [
    'Rua das Flores', 'Vila Menezes', 'Itaquaquecetuba', 'Casa 2', 'portão azul',
    'ENTREGA</h3>', 'ROTA DE ENTREGA', 'Escaneie', 'class="qr"', '<svg', '<img',
    'R$', 'TOTAL', 'Taxa entrega', 'A receber', 'Dinheiro', 'Pago',
  ].forEach((value) => expect(html).not.toContain(value));

  const cancelled = receiptHtml({ orders: [{ ...order, status: 'CANCELLED', cancelReason: 'Cliente desistiu' }] }, { copy: RECEIPT_COPY.KITCHEN });
  expect(cancelled).toContain('Cancelado: Cliente desistiu');

  const result = openThermalPrint({ orders: [order] }, { copy: RECEIPT_COPY.KITCHEN });
  expect(result.state).toBe('print_requested');
  expect(ensureDeliveryReceiptRoute).not.toHaveBeenCalled();
  expect(document.querySelector('iframe').contentDocument.documentElement.innerHTML).toContain('VIA COZINHA');
});
test('comanda do motoboy usa o total gravado e mostra o desconto de primeira compra', () => {
  const order = {
    id: 10,
    displayCode: '10',
    customerName: 'Jeniffer',
    deliveryFulfillment: 'DELIVERY',
    orderSource: 'DELIVERY',
    createdAt: '2026-12-02T23:06:00',
    deliveryStreet: 'Rua Rio Grande',
    deliveryNumber: '156',
    deliveryNeighborhood: 'Jardim Nova Itaqua',
    deliveryFee: 3,
    totalAmount: 46.17,
    promoLabel: 'Primeira compra',
    promoDiscountAmount: 4.8,
    paymentMethod: 'DEBIT',
    onlinePayment: false,
    products: [
      { name: 'DOG 02 QUEIJO', quantity: 2, value: 15.99 },
      { name: 'DOG 02 QUEIJO', quantity: 1, value: 15.99 },
    ],
  };
  const html = receiptHtml({ orders: [order] }, { storeName: 'Mega Dogão da VJ', copy: RECEIPT_COPY.COURIER });
  expect(html).toContain('Desconto primeira compra');
  expect(html).toContain('4,80');
  expect(html).toContain('Taxa entrega');
  expect(html).toContain('3,00');
  expect(html).toContain('46,17');
  expect(html).not.toContain('50,97');
  expect(html).toContain('PRIMEIRA COMPRA');
  expect(html).toContain('A receber na entrega');
  expect(html).toContain('Cartão de débito');

  const kitchen = receiptHtml({ orders: [order] }, { storeName: 'Mega Dogão da VJ', copy: RECEIPT_COPY.KITCHEN });
  expect(kitchen).toContain('VIA COZINHA');
  expect(kitchen).toContain('2x DOG 02 QUEIJO');
  expect(kitchen).not.toContain('46,17');
  expect(kitchen).not.toContain('50,97');
  expect(kitchen).not.toContain('TOTAL');
});
test('comanda mostra a entrega prevista a partir do horário do pedido', () => {
  const order = {
    id: 4781,
    displayCode: '4781',
    customerName: 'Lih Fritz Halls',
    deliveryFulfillment: 'DELIVERY',
    orderSource: 'DELIVERY',
    createdAt: '2026-09-08T22:38:00',
    products: [{ name: 'Combo Salad VJ', quantity: 1, value: 53.99 }],
  };
  const window = receiptHtml({ orders: [order] }, { estimateMin: 30, estimateMax: 60, routeQrByOrderId: { 4781: QR_SVG } });
  expect(window).toContain('08/09/2026 - 19:38');
  expect(window).toContain('<p class="center forecast"><strong>Entrega prevista 20:08 - 20:38</strong></p>');
  expect(window).toContain('p.forecast { font-size: 16pt; font-weight: 700; }');
  const kitchen = receiptHtml({ orders: [order] }, { copy: RECEIPT_COPY.KITCHEN, estimateMin: 30, estimateMax: 60 });
  expect(kitchen).toContain('<p class="center forecast"><strong>Entrega prevista 20:08 - 20:38</strong></p>');
  const narrow = receiptHtml({ orders: [order] }, { copy: RECEIPT_COPY.KITCHEN, paper: '58', estimateMin: 30, estimateMax: 60 });
  expect(narrow).toContain('p.forecast { font-size: 14pt; font-weight: 700; }');
  expect(narrow).toContain('<strong>Entrega prevista 20:08 - 20:38</strong>');

  const single = receiptHtml({
    orders: [{ ...order, createdAt: '2026-12-06T00:30:00' }],
  }, { estimateMax: 30, routeQrByOrderId: { 4781: QR_SVG } });
  expect(single).toContain('05/12/2026 - 21:30');
  expect(single).toContain('Entrega prevista 22:00');
  expect(single).not.toContain('Entrega prevista 22:00 -');

  const saved = receiptHtml({
    orders: [{ ...order, slaStartedAt: '2026-09-08T22:38:00', slaMinMinutes: 30, slaMaxMinutes: 60 }],
  }, { estimateMin: 10, estimateMax: 15, routeQrByOrderId: { 4781: QR_SVG } });
  expect(saved).toContain('Entrega prevista 20:08 - 20:38');

  const pickup = receiptHtml({
    orders: [{ ...order, deliveryFulfillment: 'PICKUP' }],
  }, { copy: RECEIPT_COPY.KITCHEN, estimateMin: 30, estimateMax: 60 });
  expect(pickup).not.toContain('Entrega prevista');
  const missing = receiptHtml({ orders: [order] }, { copy: RECEIPT_COPY.KITCHEN });
  expect(missing).not.toContain('Entrega prevista');
});
test('comanda converte horário UTC sem fuso para São Paulo', () => {
  const html = receiptHtml({
    orders: [{
      id: 8,
      displayCode: '8',
      customerName: 'Kaio Lafayette',
      deliveryFulfillment: 'DELIVERY',
      orderSource: 'DELIVERY',
      createdAt: '2026-12-05T01:43:00',
      products: [{ name: 'X-SALAD VJ', quantity: 1, value: 23 }],
    }],
  }, { copy: RECEIPT_COPY.KITCHEN });
  expect(html).toContain('04/12/2026 - 22:43');
  const zoned = receiptHtml({
    orders: [{
      id: 8,
      displayCode: '8',
      deliveryFulfillment: 'DELIVERY',
      orderSource: 'DELIVERY',
      createdAt: '2026-12-04T22:43:00-03:00',
      products: [{ name: 'X-SALAD VJ', quantity: 1, value: 23 }],
    }],
  }, { copy: RECEIPT_COPY.KITCHEN });
  expect(zoned).toContain('04/12/2026 - 22:43');
});
test('via motoboy é a comanda completa e continua sendo o padrão', () => {
  const order = deliveryPrintOrder({ paymentMethod: 'CASH', onlinePayment: false });
  const options = { routeQrByOrderId: { 158: QR_SVG } };
  const standard = receiptHtml({ orders: [order] }, options);
  const courier = receiptHtml({ orders: [order] }, { ...options, copy: RECEIPT_COPY.COURIER });
  expect(courier).toBe(standard);
  expect(courier).not.toContain('VIA COZINHA');
  ['TOTAL', 'A receber na entrega', 'ROTA DE ENTREGA', '<svg', '<h3>ENTREGA</h3>', 'Rua das Flores, 120']
    .forEach((value) => expect(courier).toContain(value));
  saveSession('test', { storeId: 1 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  expect(() => openThermalPrint({ orders: [order] }, { copy: RECEIPT_COPY.COURIER })).toThrow('QR');
});
test('QR que não é o SVG do gerador não entra na comanda', () => {
  saveSession('test', { storeId: 1 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  const order = deliveryPrintOrder({ id: 158 });
  [
    'data:image/png;base64,QUJD',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29" shape-rendering="crispEdges"><script>alert(1)</script></svg>',
    QR_SVG.replace('<path stroke', '<path onload="alert(1)" stroke'),
  ].forEach((value) => {
    const html = receiptHtml({ orders: [order] }, { routeQrByOrderId: { 158: value } });
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onload');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('ROTA DE ENTREGA');
    expect(html).toContain('<h3>ENTREGA</h3>');
    expect(() => openThermalPrint({ orders: [order] }, { routeQrByOrderId: { 158: value } })).toThrow('QR');
  });
});
test('entrega sem QR não abre a impressão; balcão continua sem a rota', () => {
  saveSession('test', { storeId: 1 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  const delivery = {
    orders: [{
      id: 9,
      deliveryFulfillment: 'DELIVERY',
      products: [{ name: 'X-Burger', quantity: 1, value: 10 }],
    }],
  };
  expect(() => openThermalPrint(delivery)).toThrow('QR');
  const counter = openThermalPrint(TEST_ACCOUNT);
  expect(counter.state).toBe('print_requested');
  const html = document.querySelector('iframe').contentDocument.documentElement.innerHTML;
  expect(html).toContain('COMANDA');
  expect(html).not.toContain('ROTA DE ENTREGA');
  expect(html).not.toContain('<img');
});
test('flag impede a impressão e o clique não abre aba', () => {
  const open = jest.spyOn(window, 'open');
  expect(() => openThermalPrint(TEST_ACCOUNT)).toThrow('desativada');
  expect(open).not.toHaveBeenCalled();
  saveSession('test', { storeId: 1 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  const attempt = openThermalPrint(TEST_ACCOUNT);
  expect(open).not.toHaveBeenCalled();
  expect(attempt.state).toBe('print_requested');
  const frame = document.querySelector('iframe');
  expect(frame.dataset.printed).toBe('1');
  expect(frame.contentDocument.documentElement.innerHTML).toContain('COMANDA');
  expect(frame.contentDocument.documentElement.innerHTML).not.toContain('WEPER');
});
test('solicitação não confirma impressão física', () => {
  saveSession('test', { storeId: 1 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  const open = jest.spyOn(window, 'open');
  const attempt = openThermalPrint(TEST_ACCOUNT);
  expect(open).not.toHaveBeenCalled();
  expect(attempt.state).toBe('print_requested');
  const report = diagnosticReport({ result: 'Cancelei a impressão', attempt });
  expect(report).toContain('"physicalPrintVerified": false');
  expect(report).toContain('Cancelei a impressão');
  expect(report).not.toContain('Cliente de teste');
  expect(report).not.toContain('weper.token');
});
test('falha ao escrever a comanda não confirma impressão', () => {
  saveSession('test', { storeId: 1 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  const append = document.body.appendChild.bind(document.body);
  jest.spyOn(document.body, 'appendChild').mockImplementation((node) => {
    const added = append(node);
    if (node.tagName === 'IFRAME' && node.contentDocument) {
      node.contentDocument.write = () => { throw new Error('bloqueado'); };
    }
    return added;
  });
  expect(() => openThermalPrint(TEST_ACCOUNT)).toThrow('Não foi possível preparar');
  expect(document.querySelector('iframe')).toBeNull();
});
test('falha no print não confirma impressão', () => {
  saveSession('test', { storeId: 1 });
  process.env.REACT_APP_THERMAL_PRINT_SCOPE = 'all';
  const append = document.body.appendChild.bind(document.body);
  jest.spyOn(document.body, 'appendChild').mockImplementation((node) => {
    const added = append(node);
    if (node.tagName === 'IFRAME' && node.contentWindow) {
      node.contentWindow.print = () => { throw new Error('bloqueado'); };
    }
    return added;
  });
  expect(() => openThermalPrint(TEST_ACCOUNT)).toThrow('Não foi possível enviar');
  expect(document.querySelector('iframe')).toBeNull();
});

describe('QR do entregador (Automação de pedidos)', () => {
  const TOKEN = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNO12';
  const account = {
    orders: [{
      id: 158,
      displayCode: '48',
      customerName: 'João',
      deliveryFulfillment: 'DELIVERY',
      deliveryStreet: 'Rua das Flores',
      deliveryNumber: '120',
      products: [{ name: 'X-Bacon', quantity: 2, value: 25 }],
    }],
  };

  beforeEach(async () => {
    const QRCode = (await import('qrcode')).default;
    QRCode.toString.mockImplementation(() => Promise.resolve(QR_SVG));
    ensureDeliveryReceiptRoute.mockReset();
    ensureDeliveryRunLink.mockReset();
    regenerateDeliveryRunLink.mockReset();
  });

  test('com o QR ligado, a via motoboy imprime INICIAR ENTREGA com o link /entrega', async () => {
    const QRCode = (await import('qrcode')).default;
    ensureDeliveryRunLink.mockResolvedValue({
      data: { enabled: true, publicUrl: `https://www.weper.com.br/entrega/${TOKEN}`, storeName: 'Weper Burger' },
    });

    const options = await loadDeliveryReceiptOptions(account);

    expect(ensureDeliveryRunLink).toHaveBeenCalledWith(158);
    expect(ensureDeliveryReceiptRoute).not.toHaveBeenCalled();
    expect(QRCode.toString).toHaveBeenCalledWith(
      `https://www.weper.com.br/entrega/${TOKEN}`,
      expect.objectContaining({ type: 'svg', errorCorrectionLevel: 'M' }),
    );
    expect(options.qrModeByOrderId[158]).toBe('delivery-run');
    const html = receiptHtml(account, options);
    expect(html).toContain('INICIAR ENTREGA');
    expect(html).toContain('Escaneie para iniciar a entrega e acessar a rota do cliente.');
    expect(html).not.toContain('ROTA DE ENTREGA');
    expect(html).not.toContain(TOKEN);
  });

  test('com o QR desligado, a comanda segue com a rota de sempre', async () => {
    ensureDeliveryRunLink.mockResolvedValue({ data: { enabled: false } });
    ensureDeliveryReceiptRoute.mockResolvedValue({ data: { publicUrl: 'https://www.weper.com.br/rotas/abc' } });

    const options = await loadDeliveryReceiptOptions(account);

    expect(options.qrModeByOrderId[158]).toBe('route');
    const html = receiptHtml(account, options);
    expect(html).toContain('ROTA DE ENTREGA');
    expect(html).toContain('Escaneie para abrir a rota');
    expect(html).not.toContain('INICIAR ENTREGA');
  });

  test('backend sem o recurso (404) cai na rota; outro erro aparece para o operador', async () => {
    ensureDeliveryRunLink.mockRejectedValueOnce({ response: { status: 404 } });
    ensureDeliveryReceiptRoute.mockResolvedValue({ data: { publicUrl: 'https://www.weper.com.br/rotas/abc' } });
    await expect(loadDeliveryReceiptOptions(account)).resolves.toMatchObject({ qrModeByOrderId: { 158: 'route' } });

    ensureDeliveryRunLink.mockRejectedValueOnce({ response: { status: 400, data: { message: 'Este pedido foi cancelado. Entre em contato com o estabelecimento.' } } });
    await expect(loadDeliveryReceiptOptions(account)).rejects.toThrow('cancelado');
  });

  test('link fora do formato /entrega/{token} não vira QR', async () => {
    ensureDeliveryRunLink.mockResolvedValue({
      data: { enabled: true, publicUrl: `https://www.weper.com.br/entrega/${TOKEN}?x=1` },
    });
    await expect(loadDeliveryReceiptOptions(account)).rejects.toThrow('QR');
    ensureDeliveryRunLink.mockResolvedValue({ data: { enabled: true, publicUrl: 'https://evil.example/entrega/curto' } });
    await expect(loadDeliveryReceiptOptions(account)).rejects.toThrow('QR');
  });

  test('gerar novo QR usa a troca do link', async () => {
    regenerateDeliveryRunLink.mockResolvedValue({
      data: { enabled: true, publicUrl: `/entrega/${TOKEN}` },
    });
    const options = await loadDeliveryReceiptOptions(account, { regenerate: true });
    expect(regenerateDeliveryRunLink).toHaveBeenCalledWith(158);
    expect(ensureDeliveryRunLink).not.toHaveBeenCalled();
    expect(options.qrModeByOrderId[158]).toBe('delivery-run');
  });
});

test('cupom iFood traz o código e só marca PEDIDO SIMULADO quando o pedido é simulado', () => {
  const base = {
    origin: 'IFOOD',
    externalDisplayCode: '4821',
    customerName: 'Ana',
    items: [{
      name: 'Smash Burger',
      quantity: 2,
      optionsText: 'Adicional de bacon',
      observation: 'Sem cebola',
      totalPrice: 59.8,
    }],
    paymentLabel: 'Pago online',
    deliveryLabel: 'Entrega pela plataforma',
    total: 74.8,
  };
  const simulated = receiptHtml({ orders: [{ ...base, simulated: true }] });
  const real = receiptHtml({ orders: [{ ...base, simulated: false }] });
  expect(simulated).toContain('PEDIDO IFOOD');
  expect(simulated).toContain('#4821');
  expect(simulated).toContain('PEDIDO SIMULADO');
  expect(simulated).toContain('SEM VALOR COMERCIAL');
  expect(real).not.toContain('SEM VALOR COMERCIAL');
  expect(simulated).toContain('2x Smash Burger');
  expect(simulated).toContain('Adicional de bacon');
  expect(simulated).toContain('Pago online');
  expect(simulated).toContain('Entrega pela plataforma');
  expect(simulated).toContain('74,80');
  expect(real).toContain('PEDIDO IFOOD');
  expect(real).not.toContain('PEDIDO SIMULADO');
});

test('cupom iFood traz bandeira, cupom e código de coleta, sem CPF quando o entregador é do iFood', () => {
  const order = {
    origin: 'IFOOD',
    externalDisplayCode: '4821',
    items: [{ name: 'Combo fictício', quantity: 1, totalPrice: 40 }],
    total: 40,
    deliveryMode: 'PLATFORM',
    cardBrand: 'VISA',
    pickupCode: '1234',
    benefits: 'Desconto de R$ 5,00 no pedido, pago por iFood (R$ 5,00)',
    customerDocument: '00000000000',
    deliveryAddress: 'Rua Fictícia, 10',
  };
  const html = receiptHtml({ orders: [order] });
  expect(html).toContain('Bandeira: Visa');
  expect(html).toContain('Código de coleta: 1234');
  expect(html).toContain('pago por iFood');
  expect(html).not.toContain('000.000.000-00');
  expect(html).not.toContain('Rua Fictícia');

  const own = receiptHtml({ orders: [{ ...order, deliveryMode: 'MERCHANT', changeFor: 50 }] });
  expect(own).toContain('CPF/CNPJ na nota: 000.000.000-00');
  expect(own).toContain('Endereço: Rua Fictícia, 10');
  expect(own).toContain('Troco para: R$ 50,00 (devolver R$ 10,00)');
});

test('cupom 99Food usa o título próprio e marca simulado só quando a API diz', () => {
  const base = {
    origin: 'FOOD99',
    externalDisplayCode: '9901',
    customerName: 'Cliente fictício',
    items: [{ name: 'Combo fictício', quantity: 1, totalPrice: 35 }],
    total: 35,
  };
  const simulated = receiptHtml({ orders: [{ ...base, simulated: true }] });
  const real = receiptHtml({ orders: [{ ...base, simulated: false }] });
  expect(simulated).toContain('PEDIDO 99FOOD');
  expect(simulated).toContain('PEDIDO SIMULADO');
  expect(simulated).not.toContain('PEDIDO IFOOD');
  expect(real).toContain('PEDIDO 99FOOD');
  expect(real).not.toContain('PEDIDO SIMULADO');
});

test('cupom Keeta usa o título próprio, marca simulado e não imprime dado pessoal', () => {
  const html = receiptHtml({
    orders: [{
      origin: 'KEETA',
      externalDisplayCode: 'K7001',
      simulated: true,
      customerName: 'Cliente fictício',
      customerPhone: '11999998888',
      document: '12345678900',
      items: [{ name: 'Combo fictício', quantity: 1, optionsText: 'Molho extra', totalPrice: 35 }],
      total: 35,
    }],
  });
  expect(html).toContain('PEDIDO KEETA');
  expect(html).toContain('PEDIDO SIMULADO');
  expect(html).toContain('#K7001');
  expect(html).toContain('Molho extra');
  expect(html).not.toContain('11999998888');
  expect(html).not.toContain('12345678900');
  expect(html).not.toContain('PEDIDO IFOOD');
  expect(html).not.toContain('PEDIDO 99FOOD');
});
