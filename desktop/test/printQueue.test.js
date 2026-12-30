'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createPrintQueue, PrintError, STATUS } = require('../src/services/printer/printQueue');

function memoryStorage(initial = null) {
  let data = initial;
  return {
    load: () => (data ? JSON.parse(JSON.stringify(data)) : null),
    save: (value) => { data = JSON.parse(JSON.stringify(value)); },
    peek: () => data,
  };
}

function fakeClock(start = 1_000_000) {
  let time = start;
  return { now: () => time, advance: (ms) => { time += ms; } };
}

function manualScheduler() {
  const timers = [];
  return {
    schedule: (fn, ms) => { const handle = { fn, ms }; timers.push(handle); return handle; },
    cancel: (handle) => { const index = timers.indexOf(handle); if (index >= 0) timers.splice(index, 1); },
    runAll: async () => { while (timers.length) { const { fn } = timers.shift(); await fn(); } },
    count: () => timers.length,
  };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

function job(overrides = {}) {
  return { kind: 'auto', storeId: '10', orderId: '55', sector: 'cozinha', html: '<p>comanda</p>', copies: 1, paper: '80', printerName: 'EPSON', channel: 'delivery', ...overrides };
}

function setup({ storage = memoryStorage(), print, clock = fakeClock(), scheduler = manualScheduler(), ...rest } = {}) {
  const calls = [];
  const failed = [];
  const printer = {
    print: async (args) => {
      calls.push(args);
      if (print) return print(args, calls.length);
      return { copiesSent: args.copies, printerName: args.printerName };
    },
  };
  let counter = 0;
  const queue = createPrintQueue({
    storage,
    printer,
    clock: clock.now,
    idFactory: () => `job-${++counter}`,
    schedule: scheduler.schedule,
    cancelSchedule: scheduler.cancel,
    onFailed: (item) => failed.push(item),
    ...rest,
  });
  return { queue, calls, failed, storage, clock, scheduler };
}

test('a mesma chave (loja, pedido, setor) imprime uma vez só', async () => {
  const { queue, calls } = setup();
  assert.equal(queue.enqueue(job()).accepted, true);
  const again = queue.enqueue(job());
  assert.equal(again.accepted, false);
  assert.equal(again.reason, 'duplicate');
  await flush();
  assert.equal(calls.length, 1);
});

test('outro setor do mesmo pedido é outro trabalho', async () => {
  const { queue, calls } = setup();
  queue.enqueue(job({ sector: 'cozinha' }));
  queue.enqueue(job({ sector: 'expedicao' }));
  await flush();
  await flush();
  assert.equal(calls.length, 2);
});

test('reinício do app: o registro em disco impede reimprimir', async () => {
  const storage = memoryStorage();
  const first = setup({ storage });
  first.queue.enqueue(job());
  await flush();
  assert.equal(first.calls.length, 1);

  const second = setup({ storage });
  assert.equal(second.queue.enqueue(job()).accepted, false);
  assert.equal(second.queue.isKnown('10', '55', 'cozinha'), true);
  await flush();
  assert.equal(second.calls.length, 0);
});

test('trabalho que estava imprimindo quando o app caiu vira falha incerta, sem reenvio', async () => {
  const storage = memoryStorage({
    jobs: [{ id: 'old', kind: 'auto', storeId: '10', orderId: '9', sector: 'cozinha', html: '<p>x</p>', status: STATUS.PROCESSING, attempts: 1, errors: [], createdAt: 1, updatedAt: 1 }],
    ledger: { '10:9:cozinha': 1 },
  });
  const { queue, calls } = setup({ storage });
  await queue.start();
  assert.equal(calls.length, 0);
  const [recovered] = queue.list('10');
  assert.equal(recovered.status, STATUS.FAILED);
  assert.equal(recovered.uncertain, true);
  assert.equal(recovered.canRetry, true);
});

test('falha antes do spooler tenta de novo com espera; falha durante o envio não', async () => {
  const scheduler = manualScheduler();
  const clock = fakeClock();
  let attempt = 0;
  const { queue, calls, failed } = setup({
    scheduler,
    clock,
    print: () => {
      attempt += 1;
      if (attempt === 1) throw new PrintError('Impressora não encontrada', { code: 'printer_not_found', retryable: true });
      throw new PrintError('Falhou no envio', { code: 'print_failed', retryable: false });
    },
  });
  queue.enqueue(job());
  await flush();
  assert.equal(calls.length, 1);
  assert.equal(queue.list('10')[0].status, STATUS.PENDING);
  assert.equal(scheduler.count(), 1);

  clock.advance(5000);
  await scheduler.runAll();
  await flush();
  assert.equal(calls.length, 2);
  const [final] = queue.list('10');
  assert.equal(final.status, STATUS.FAILED);
  assert.equal(final.uncertain, true);
  assert.equal(failed.length, 1);
  clock.advance(60000);
  await scheduler.runAll();
  assert.equal(calls.length, 2, 'falha incerta não volta sozinha para a impressora');
});

test('desiste depois do limite de tentativas seguras', async () => {
  const scheduler = manualScheduler();
  const clock = fakeClock();
  const { queue, calls, failed } = setup({
    scheduler,
    clock,
    maxAttempts: 3,
    print: () => { throw new PrintError('offline', { code: 'printer_not_found', retryable: true }); },
  });
  queue.enqueue(job());
  for (let i = 0; i < 5; i += 1) {
    await flush();
    clock.advance(60000);
    await scheduler.runAll();
  }
  assert.equal(calls.length, 3);
  assert.equal(queue.list('10')[0].status, STATUS.FAILED);
  assert.equal(queue.list('10')[0].uncertain, false);
  assert.equal(failed.length, 1);
});

test('reimpressão é trabalho novo, pedido pelo operador', async () => {
  const { queue, calls } = setup({ print: (args, n) => { if (n === 1) throw new PrintError('x'); return { copiesSent: 1 }; } });
  queue.enqueue(job());
  await flush();
  const [failedJob] = queue.list('10');
  const copy = queue.retry(failedJob.id);
  assert.equal(copy.kind, 'manual');
  assert.equal(copy.reprintOf, failedJob.id);
  await flush();
  assert.equal(calls.length, 2);
});

test('comanda enviada não fica guardada no disco', async () => {
  const storage = memoryStorage();
  const { queue } = setup({ storage });
  queue.enqueue(job({ kind: 'manual', orderId: '1' }));
  await flush();
  const saved = storage.peek().jobs[0];
  assert.equal(saved.status, STATUS.SENT);
  assert.equal(saved.html, undefined);
  assert.throws(() => queue.retry(saved.id), /não pode ser reimpressa/);
});

test('manual não usa o registro de duplicidade', async () => {
  const { queue, calls } = setup();
  queue.enqueue(job({ kind: 'manual' }));
  queue.enqueue(job({ kind: 'manual' }));
  await flush();
  await flush();
  assert.equal(calls.length, 2);
});

test('pedido antigo parado na fila é cancelado, não impresso', async () => {
  const clock = fakeClock();
  const storage = memoryStorage({
    jobs: [{ id: 'p', kind: 'auto', storeId: '10', orderId: '3', sector: 'cozinha', html: '<p>x</p>', status: STATUS.PENDING, attempts: 0, errors: [], createdAt: clock.now() - 40 * 60 * 1000, updatedAt: 0, nextAttemptAt: 0 }],
    ledger: {},
  });
  const { queue, calls } = setup({ storage, clock });
  await queue.start();
  assert.equal(calls.length, 0);
  assert.equal(queue.list('10')[0].status, STATUS.CANCELLED);
});

test('troca de loja cancela o que estava esperando da outra loja', async () => {
  const { queue } = setup({ print: () => new Promise(() => {}) });
  queue.enqueue(job({ storeId: '10', orderId: '1' }));
  queue.enqueue(job({ storeId: '10', orderId: '2' }));
  queue.enqueue(job({ storeId: '20', orderId: '3' }));
  assert.equal(queue.cancelPendingExcept('20'), 1);
  const statuses = queue.list(null).map((item) => `${item.orderId}:${item.status}`).sort();
  assert.deepEqual(statuses, ['1:processing', '2:cancelled', '3:pending']);
});

test('remember marca a base sem imprimir', async () => {
  const { queue, calls } = setup();
  assert.equal(queue.remember([{ storeId: '10', orderId: '7', sector: 'cozinha' }, { storeId: 'x', orderId: '8', sector: 'cozinha' }]), 1);
  assert.equal(queue.enqueue(job({ orderId: '7' })).accepted, false);
  await flush();
  assert.equal(calls.length, 0);
});

test('entrada inválida é recusada antes da fila', () => {
  const { queue } = setup();
  assert.throws(() => queue.enqueue(job({ sector: 'bar' })), /Setor/);
  assert.throws(() => queue.enqueue(job({ storeId: '../x' })), /Loja/);
  assert.throws(() => queue.enqueue(job({ orderId: null })), /Pedido/);
  assert.throws(() => queue.enqueue(job({ html: '' })), /vazia/);
  assert.throws(() => queue.enqueue(job({ kind: 'shell' })), /Tipo/);
  assert.throws(() => queue.enqueue(job({ html: 'x'.repeat(3 * 1024 * 1024) })), /grande/);
});

test('cópias ficam entre 1 e 5', async () => {
  const { queue, calls } = setup();
  queue.enqueue(job({ copies: 99, kind: 'manual' }));
  await flush();
  assert.equal(calls[0].copies, 5);
});

test('a página de 48 mm acompanha o trabalho até a impressora e a reimpressão', async () => {
  const { queue, calls } = setup({
    print: (args, count) => {
      if (count === 1) throw new PrintError('recusou', { code: 'print_failed', retryable: false });
      return { copiesSent: 1, printerName: args.printerName };
    },
  });
  queue.enqueue(job({ paper: '58', narrowPage: true }));
  await flush();
  queue.retry('job-1');
  await flush();
  assert.deepEqual(calls.map((call) => call.narrowPage), [true, true]);
  queue.enqueue(job({ orderId: '56' }));
  await flush();
  assert.equal(calls.at(-1).narrowPage, false);
});
