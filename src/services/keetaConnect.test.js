import axios from 'axios';
import {
  KEETA_TEST_NOTICE,
  awaitingKeetaPickup,
  buildKeetaSimulatorPayload,
  countOrdersByChannel,
  createSimulatedKeetaOrder,
  isKeetaOrder,
  keetaStatusLabel,
  postKeetaLogisticsStep,
  postKeetaOrderAction,
  startKeetaLogisticsSequence,
  stopKeetaLogisticsSequence,
} from './keetaConnect';
import { normalizeOrigin } from './ifoodConnect';

jest.mock('axios');

describe('keetaConnect', () => {
  beforeEach(() => {
    axios.get.mockReset();
    axios.post.mockReset();
    axios.put.mockReset();
  });

  it('reconhece origem Keeta e não confunde com iFood ou 99Food', () => {
    expect(normalizeOrigin('keeta')).toBe('KEETA');
    expect(isKeetaOrder({ origin: 'KEETA' })).toBe(true);
    expect(isKeetaOrder({ origin: 'IFOOD' })).toBe(false);
    expect(isKeetaOrder({ origin: 'FOOD99' })).toBe(false);
    expect(isKeetaOrder({ orderSource: 'KEETA' })).toBe(true);
    expect(KEETA_TEST_NOTICE).toMatch(/exclusivamente para testes/);
    expect(keetaStatusLabel({ mode: 'MOCK', connectionStatus: 'CONNECTED' })).toBe('Ambiente simulado');
    expect(keetaStatusLabel({ mode: 'MOCK' })).not.toMatch(/oficial/i);
  });

  it('conta só pedido real e separa o simulado', () => {
    const counts = countOrdersByChannel([
      { origin: 'KEETA', simulated: true },
      { origin: 'KEETA', simulated: false },
      { origin: 'IFOOD', simulated: true },
      { origin: 'WEPER', simulated: false },
    ]);
    expect(counts.real.KEETA).toBe(1);
    expect(counts.simulated.KEETA).toBe(1);
    expect(counts.real.IFOOD).toBe(0);
    expect(counts.simulated.IFOOD).toBe(1);
    expect(counts.real.WEPER).toBe(1);
  });

  it('marca aguardando coleta nos status confirmados', () => {
    expect(awaitingKeetaPickup({ externalStatus: 'READY_FOR_PICKUP' })).toBe(true);
    expect(awaitingKeetaPickup({ externalStatus: 'PICKUP_ONGOING' })).toBe(true);
    expect(awaitingKeetaPickup({ externalStatus: 'CREATED' })).toBe(false);
  });

  it('manda MARKETPLACE na entrega da plataforma e troca o endpoint', async () => {
    expect(buildKeetaSimulatorPayload({
      fulfillment: 'PLATFORM',
      useFixture: true,
      scenario: 'OUT_OF_ORDER',
    })).toMatchObject({
      orderType: 'DELIVERY',
      deliveredBy: 'MARKETPLACE',
      scenario: 'OUT_OF_ORDER',
    });
    expect(buildKeetaSimulatorPayload({ fulfillment: 'MERCHANT', useFixture: true }).deliveredBy).toBe('MERCHANT');
    axios.post.mockResolvedValue({ data: { ok: true } });
    await createSimulatedKeetaOrder({ admin: false, payload: { items: [] } });
    expect(axios.post).toHaveBeenCalledWith('/api/connect/keeta/simulator/orders', { items: [] });
    await postKeetaOrderAction(8, 'confirm');
    expect(axios.post.mock.calls[1][0]).toBe('/api/connect/keeta/orders/8/confirm');
    await postKeetaLogisticsStep({ orderId: 8, eventType: 'PICKUP_ONGOING' });
    expect(axios.post).toHaveBeenCalledWith('/api/connect/keeta/simulator/logistics', {
      orderId: 8,
      eventType: 'PICKUP_ONGOING',
    });
    await startKeetaLogisticsSequence(8);
    await stopKeetaLogisticsSequence(8);
    expect(axios.post).toHaveBeenCalledWith('/api/connect/keeta/simulator/logistics/sequence', { orderId: 8 });
    expect(axios.post).toHaveBeenCalledWith('/api/connect/keeta/simulator/logistics/sequence/stop', { orderId: 8 });
  });
});
