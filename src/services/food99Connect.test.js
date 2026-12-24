import axios from 'axios';
import {
  createSimulatedFood99Order,
  food99ConcludeLabel,
  food99StatusLabel,
  getFood99AuthorizationUrl,
  isFood99Order,
  postFood99OrderAction,
  showFood99Simulator,
} from './food99Connect';
import { buildSimulatorPayload, normalizeOrigin } from './ifoodConnect';

describe('food99Connect', () => {
  beforeEach(() => {
    axios.get.mockReset();
    axios.post.mockReset();
    axios.put.mockReset();
  });

  it('reconhece a origem 99Food e o ambiente simulado', () => {
    expect(normalizeOrigin('FOOD99')).toBe('FOOD99');
    expect(isFood99Order({ origin: 'FOOD99' })).toBe(true);
    expect(isFood99Order({ origin: 'IFOOD' })).toBe(false);
    expect(isFood99Order({ origin: 'WEPER' })).toBe(false);
    expect(food99StatusLabel({ mode: 'MOCK', connectionStatus: 'CONNECTED' })).toBe('Ambiente simulado');
    expect(food99StatusLabel({ mode: 'MOCK', connectionStatus: 'CONNECTED' })).not.toMatch(/conectado oficialmente/i);
    expect(showFood99Simulator({ enabled: true, mode: 'MOCK' })).toBe(true);
    expect(showFood99Simulator({ enabled: false, mode: 'MOCK' })).toBe(false);
  });

  it('avisa a conclusão e só abre a página de autorização da própria 99Food', async () => {
    axios.post.mockResolvedValue({ data: {} });
    await postFood99OrderAction(8, 'conclude');
    expect(axios.post.mock.calls[0][0]).toBe('/api/connect/food99/orders/8/conclude');
    expect(food99ConcludeLabel({ deliveryMode: 'PICKUP' })).toBe('Cliente retirou');
    expect(food99ConcludeLabel({ deliveryMode: 'MERCHANT' })).toBe('Pedido entregue');

    axios.get.mockResolvedValue({ data: { url: 'https://b.99app.com/auth?x=1' } });
    await expect(getFood99AuthorizationUrl()).resolves.toBe('https://b.99app.com/auth?x=1');
    axios.get.mockResolvedValue({ data: { url: 'https://exemplo.com/99app.com/' } });
    await expect(getFood99AuthorizationUrl()).rejects.toThrow();
  });

  it('troca o endpoint da ação e do simulador', async () => {
    axios.post.mockResolvedValue({ data: { externalSyncStatus: 'SYNCED', simulated: true } });
    await postFood99OrderAction(8, 'confirm');
    expect(axios.post.mock.calls[0][0]).toBe('/api/connect/food99/orders/8/confirm');
    expect(axios.post.mock.calls[0][2].headers['Idempotency-Key']).toEqual(expect.any(String));

    const payload = buildSimulatorPayload({
      provider: 'FOOD99',
      fulfillment: 'PLATFORM',
      useFixture: true,
      paymentType: 'ONLINE',
      discount: '5',
      deliveryFee: '6',
    });
    expect(payload.deliveredBy).toBe('FOOD99');
    expect(payload.discount).toBe(5);
    expect(payload.deliveryFee).toBe(6);

    await createSimulatedFood99Order({ admin: false, payload });
    expect(axios.post).toHaveBeenLastCalledWith('/api/connect/food99/simulator/orders', payload);
  });
});
