import { createAutoPrintEngine, autoSectorsFor, desktopChannelOf, receiptPlanFor, orderNoticeFor, BASELINE_GRACE_MS } from './autoPrintEngine';

const NOW = Date.parse('2026-12-09T20:00:00Z');

function order(id, overrides = {}) {
  return {
    id,
    status: 'ACTIVE',
    createdAt: new Date(NOW - 60 * 1000).toISOString(),
    products: [{ id: 1, name: 'X-Burger', quantity: 1, price: 30 }],
    tableId: 999,
    orderSource: 'COUNTER',
    totalAmount: 30,
    ...overrides,
  };
}

function printing(overrides = {}) {
  return {
    paper: '80',
    silent: true,
    printers: {},
    copies: { caixa: 1, cozinha: 1, expedicao: 1, delivery: 1 },
    auto: {
      enabled: true,
      sectors: { caixa: false, cozinha: true, expedicao: true, delivery: false },
      channels: { delivery: ['cozinha', 'expedicao'], balcao: ['cozinha'], mesa: ['cozinha'], comanda: ['cozinha'], autoatendimento: ['cozinha'], pedido_cliente: ['cozinha'], garcom: ['cozinha'], ifood: ['cozinha', 'expedicao'], food99: ['cozinha', 'expedicao'], keeta: ['cozinha', 'expedicao'], cardapio_digital: [] },
    },
    ...overrides,
  };
}

function fakeDesktop() {
  const known = new Set();
  const enqueued = [];
  return {
    enqueued,
    known,
    print: {
      check: jest.fn(async ({ storeId, orderId, sector }) => known.has(`${storeId}:${orderId}:${sector}`)),
      remember: jest.fn(async (entries) => { entries.forEach((e) => known.add(`${e.storeId}:${e.orderId}:${e.sector}`)); return entries.length; }),
      enqueue: jest.fn(async (job) => {
        const key = `${job.storeId}:${job.orderId}:${job.sector}`;
        if (known.has(key)) return { accepted: false, reason: 'duplicate' };
        known.add(key);
        enqueued.push(job);
        return { accepted: true };
      }),
    },
  };
}

function setup({ lists, prefs = printing(), claim = async () => 'granted', buildHtml = async () => '<p>ok</p>', marketplacePrints } = {}) {
  const desktop = fakeDesktop();
  let call = 0;
  const engine = createAutoPrintEngine({
    desktop,
    storeId: '10',
    getPrinting: () => prefs,
    fetchOrders: async () => lists[Math.min(call++, lists.length - 1)],
    claim: jest.fn(claim),
    buildHtml: jest.fn(buildHtml),
    marketplacePrints,
    now: () => NOW,
  });
  return { engine, desktop };
}

test('primeira leitura não imprime pedido antigo, só o recente', async () => {
  const old = order(1, { createdAt: new Date(NOW - BASELINE_GRACE_MS - 1000).toISOString() });
  const recent = order(2);
  const { engine, desktop } = setup({ lists: [[old, recent]] });
  const summary = await engine.run();
  expect(desktop.enqueued.map((job) => job.orderId)).toEqual(['2']);
  expect(summary.newOrders).toHaveLength(0);
});

test('pedido que chega depois imprime e notifica uma vez, mesmo com ciclos repetidos', async () => {
  const { engine, desktop } = setup({ lists: [[], [order(5)], [order(5)], [order(5)]] });
  await engine.run();
  const second = await engine.run();
  await engine.run();
  await engine.run();
  expect(second.newOrders.map((o) => o.id)).toEqual([5]);
  expect(desktop.enqueued).toHaveLength(1);
  expect(desktop.enqueued[0]).toMatchObject({ kind: 'auto', storeId: '10', orderId: '5', sector: 'cozinha', channel: 'balcao' });
});

test('pedido HELD (fora da lista ACTIVE) não imprime; imprime quando é liberado', async () => {
  const held = order(7, { status: 'HELD' });
  const { engine, desktop } = setup({ lists: [[], [held], [order(7, { createdAt: new Date(NOW - 3600 * 1000).toISOString() })]] });
  await engine.run();
  await engine.run();
  expect(desktop.enqueued).toHaveLength(0);
  await engine.run();
  expect(desktop.enqueued.map((job) => job.orderId)).toEqual(['7']);
});

test('outro computador ficou com o pedido: não imprime e não pergunta de novo', async () => {
  const { engine, desktop } = setup({ lists: [[], [order(9)], [order(9)]], claim: async () => 'denied' });
  await engine.run();
  const summary = await engine.run();
  expect(summary.claimedElsewhere).toBe(1);
  expect(desktop.enqueued).toHaveLength(0);
  expect(desktop.print.remember).toHaveBeenCalledWith([{ storeId: '10', orderId: '9', sector: 'cozinha' }]);
});

test('falha de rede na reserva tenta no próximo ciclo', async () => {
  let verdict = 'error';
  const { engine, desktop } = setup({ lists: [[], [order(11)], [order(11)]], claim: async () => verdict });
  await engine.run();
  await engine.run();
  expect(desktop.enqueued).toHaveLength(0);
  verdict = 'granted';
  await engine.run();
  expect(desktop.enqueued).toHaveLength(1);
});

test('delivery sai na cozinha e na expedição; setor não marcado neste computador não sai', async () => {
  const delivery = order(12, { orderSource: 'DELIVERY', deliveryFulfillment: 'DELIVERY', tableId: null });
  const { engine, desktop } = setup({ lists: [[], [delivery]] });
  await engine.run();
  await engine.run();
  expect(desktop.enqueued.map((job) => job.sector).sort()).toEqual(['cozinha', 'expedicao']);
});

test('impressão automática desligada ou sem silenciosa não imprime, mas notifica', async () => {
  const { engine, desktop } = setup({ lists: [[], [order(13)]], prefs: printing({ silent: false }) });
  await engine.run();
  const summary = await engine.run();
  expect(desktop.enqueued).toHaveLength(0);
  expect(summary.newOrders).toHaveLength(1);
});

test('ligar a automática não imprime a fila que já estava na tela', async () => {
  const prefs = printing();
  prefs.auto.enabled = false;
  const { engine, desktop } = setup({ lists: [[], [order(20)], [order(20)]], prefs });
  await engine.run();
  await engine.run();
  prefs.auto.enabled = true;
  await engine.run();
  expect(desktop.enqueued).toHaveLength(0);
});

test('dois disparos ao mesmo tempo viram um ciclo só', async () => {
  const { engine, desktop } = setup({ lists: [[order(30)]] });
  await Promise.all([engine.run(), engine.run(), engine.run()]);
  expect(desktop.enqueued).toHaveLength(1);
});

test('canais e vias', () => {
  expect(desktopChannelOf({ orderSource: 'TABLET_SELF_SERVICE' })).toBe('autoatendimento');
  expect(autoSectorsFor(printing(), 'cardapio_digital')).toEqual([]);
  expect(autoSectorsFor(printing(), 'delivery')).toEqual(['cozinha', 'expedicao']);
  expect(receiptPlanFor(order(1), 'delivery')).toBeNull();
  expect(receiptPlanFor(order(1, { deliveryFulfillment: 'DELIVERY' }), 'cozinha')).toEqual({ copy: 'kitchen', needsQr: false });
  expect(receiptPlanFor(order(1, { deliveryFulfillment: 'DELIVERY' }), 'expedicao')).toEqual({ copy: 'courier', needsQr: true });
});

test('pedido do iFood aceito sai na cozinha e na expedição, sem QR de rota, com aviso iFood', async () => {
  const ifood = order(40, {
    origin: 'IFOOD', orderSource: 'IFOOD', deliveryFulfillment: 'DELIVERY', tableId: null, externalDisplayCode: '8116',
  });
  const { engine, desktop } = setup({ lists: [[], [ifood], [ifood]] });
  await engine.run();
  const summary = await engine.run();
  await engine.run();
  expect(desktop.enqueued.map((job) => job.sector).sort()).toEqual(['cozinha', 'expedicao']);
  expect(desktop.enqueued.every((job) => job.channel === 'ifood')).toBe(true);
  expect(summary.newOrders).toHaveLength(1);
  expect(orderNoticeFor('10', ifood).channelLabel).toBe('iFood');
});

test('marketplaces: canal pela origem e comanda própria do pedido', () => {
  expect(desktopChannelOf({ origin: 'IFOOD' })).toBe('ifood');
  expect(desktopChannelOf({ origin: 'FOOD99' })).toBe('food99');
  expect(desktopChannelOf({ orderSource: 'KEETA' })).toBe('keeta');
  const ifood = order(1, { origin: 'IFOOD', deliveryFulfillment: 'DELIVERY' });
  expect(receiptPlanFor(ifood, 'cozinha')).toEqual({ copy: null, needsQr: false });
  expect(receiptPlanFor(ifood, 'expedicao')).toEqual({ copy: null, needsQr: false });
  expect(receiptPlanFor(ifood, 'delivery')).toBeNull();
  const off = printing();
  off.auto.channels.ifood = [];
  expect(autoSectorsFor(off, 'ifood')).toEqual([]);
});

test('aviso do Windows não leva nome nem telefone do cliente', () => {
  const notice = orderNoticeFor('10', order(1042, { customerName: 'Maria Souza', customerPhone: '11999990000', orderSource: 'DELIVERY', deliveryFulfillment: 'DELIVERY', totalAmount: 58.9 }));
  expect(JSON.stringify(notice)).not.toMatch(/Maria|9999/);
  expect(notice).toMatchObject({ orderId: '1042', code: '#1042', channelLabel: 'Delivery' });
  expect(notice.total).toMatch(/58,90/);
});

test('iFood que já imprime pelo Gestor de Pedidos não sai na Weper; balcão continua saindo', async () => {
  const ifood = order(20, { origin: 'IFOOD', orderSource: 'IFOOD', tableId: null });
  const balcao = order(21);
  const { engine, desktop } = setup({ lists: [[], [ifood, balcao]], marketplacePrints: async () => ({ ifood: true }) });
  await engine.run();
  await engine.run();
  expect(desktop.enqueued.map((job) => job.orderId)).toEqual(['21']);
});

test('99Food que já imprime pelo app da 99 não sai na Weper', async () => {
  const food99 = order(23, { origin: 'FOOD99', orderSource: 'FOOD99', tableId: null });
  const { engine, desktop } = setup({ lists: [[], [food99]], marketplacePrints: async () => ({ ifood: false, food99: true }) });
  await engine.run();
  await engine.run();
  expect(desktop.enqueued).toEqual([]);
});

test('iFood sem a chave imprime nos setores marcados; falha ao consultar a chave não trava a impressão', async () => {
  const ifood = order(22, { origin: 'IFOOD', orderSource: 'IFOOD', tableId: null });
  const { engine, desktop } = setup({ lists: [[], [ifood]], marketplacePrints: async () => { throw new Error('offline'); } });
  await engine.run();
  await engine.run();
  expect(desktop.enqueued.map((job) => job.sector).sort()).toEqual(['cozinha', 'expedicao']);
});
