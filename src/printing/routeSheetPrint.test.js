import { thermalEnabled } from './thermalPrint';
import { openRouteSheetPrint, routeSheetHtml } from './routeSheetPrint';

jest.mock('qrcode', () => ({
  toString: jest.fn((url, options) => jest.requireActual('qrcode').toString(url, options)),
}));

const QR_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29" shape-rendering="crispEdges"><path fill="#ffffff" d="M0 0h29v29H0z"/><path stroke="#000000" d="M2 2.5h7m3 0h1M2 3.5h1"/></svg>\n';

const sheet = {
  storeName: 'Weper Burger',
  routeLabel: '0050',
  stopCount: 2,
  originAddress: 'Rua da Loja, 10',
  courierName: 'João',
  publicUrl: 'https://www.weper.com.br/rotas/abc',
  pin: '123456',
  stops: [
    {
      sequence: 1,
      orderLabel: '0040',
      address: 'Rua das Flores, 100 — Centro — São Paulo/SP',
      neighborhood: 'Centro',
      complement: 'Apto 2',
    },
    {
      sequence: 2,
      orderLabel: '0041',
      address: 'Avenida Brasil com nome bem longo para quebrar na bobina de 80 mm, 2500',
      complement: '',
    },
  ],
};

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
  window.localStorage.removeItem('weper.thermal.paper');
  jest.restoreAllMocks();
  document.querySelectorAll('iframe').forEach((frame) => frame.remove());
});

test('comprovante da rota lista as paradas e o QR sem distância', () => {
  const html = routeSheetHtml({ ...sheet, qrSvg: QR_SVG });
  expect(html).toContain('WEPER');
  expect(html).toContain('ROTA DE ENTREGAS');
  expect(html).toContain('Pedido 0040');
  expect(html).toContain('Rua das Flores, 100 — Centro — São Paulo/SP');
  expect(html).toContain('Apto 2');
  expect(html).toContain('Avenida Brasil com nome bem longo');
  expect(html).toContain(QR_SVG.trim());
  expect(html).not.toContain('<img');
  expect(html).toContain('PIN 123456');
  expect(html).toContain('overflow-wrap: anywhere');
  expect(html).toContain('width: 80mm');
  expect(html).not.toMatch(/distância|km|minutos/i);
});

test('folha de rota na bobina 58 mm usa a página de 58 mm', () => {
  const html = routeSheetHtml({ ...sheet, qrSvg: QR_SVG, paper: '58' });
  expect(html).toContain('width: 58mm');
  expect(html).toContain('width: 40mm');
  expect(html).toContain('padding: 1.5mm 12mm 1.5mm 2mm');
  expect(html).toContain('size: 58mm auto');
  expect(html).toContain('height: auto');
  expect(html).toContain('overflow-wrap: break-word');
  expect(html).toContain('hyphens: manual');
  expect(html).not.toContain('overflow-wrap: anywhere');
  expect(html).not.toContain('width: 48mm');
  expect(html).not.toContain('size: 48mm');
  expect(html).not.toContain('width: 80mm');
  expect(html).not.toContain('size: 80mm auto');
  expect(html).toContain('Avenida Brasil com nome bem longo');
});
test('QR que não é o SVG do gerador não entra na folha', () => {
  const html = routeSheetHtml({ ...sheet, qrSvg: '<svg><script>alert(1)</script></svg>' });
  expect(html).not.toContain('<script');
  expect(html).not.toContain('class="qr"');
});

test('impressão da rota não depende da flag térmica e o QR já está no iframe ao imprimir', async () => {
  expect(thermalEnabled()).toBe(false);
  let atPrint = null;
  const append = document.body.appendChild.bind(document.body);
  jest.spyOn(document.body, 'appendChild').mockImplementation((node) => {
    const added = append(node);
    if (node.tagName === 'IFRAME' && node.contentWindow) {
      node.contentWindow.print = () => {
        const doc = node.contentDocument;
        atPrint = { svg: Boolean(doc.querySelector('.qr svg')), images: doc.querySelectorAll('img').length };
      };
    }
    return added;
  });
  await expect(openRouteSheetPrint(sheet)).resolves.toEqual({ state: 'print_requested' });
  expect(atPrint).toEqual({ svg: true, images: 0 });
  const frame = document.querySelector('iframe');
  expect(frame?.contentDocument?.body?.innerHTML || '').toContain('Pedido 0040');
});
