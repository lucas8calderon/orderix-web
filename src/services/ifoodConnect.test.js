import axios from 'axios';
import {
  actionOutcome,
  buildSimulatorPayload,
  createSimulatedIfoodOrder,
  isIfoodOrder,
  listConnectOrders,
  normalizeOrigin,
  orderHasAction,
  postIfoodOrderAction,
  showIfoodSimulator,
  showSimulatedBadge,
  syncFeedback,
  unwrapOrderList,
} from './ifoodConnect';

describe('ifoodConnect', () => {
  beforeEach(() => {
    axios.get.mockReset();
    axios.post.mockReset();
    axios.put.mockReset();
  });

  it('normaliza a origem e não inventa pedido fora de uma lista', () => {
    expect(normalizeOrigin('ifood')).toBe('IFOOD');
    expect(normalizeOrigin('weper')).toBe('WEPER');
    expect(normalizeOrigin('food99')).toBe('FOOD99');
    expect(normalizeOrigin('outro')).toBe('ALL');
    expect(unwrapOrderList({ orders: [{ id: 1 }] })).toEqual([]);
    expect(unwrapOrderList(null)).toEqual([]);
  });

  it('consulta a lista com a origem pedida', async () => {
    axios.get.mockResolvedValue({ data: [] });
    await expect(listConnectOrders('ifood')).resolves.toEqual([]);
    expect(axios.get).toHaveBeenCalledWith('/api/connect/orders', { params: { origin: 'IFOOD' } });
  });

  it('mostra o selo simulado e o confirmar só quando a ação existe', () => {
    expect(showSimulatedBadge({ simulated: true })).toBe(true);
    expect(showSimulatedBadge({ simulated: false })).toBe(false);
    expect(showSimulatedBadge({ simulated: 'true' })).toBe(false);
    expect(orderHasAction({ availableActions: ['confirm'] }, 'confirm')).toBe(true);
    expect(orderHasAction({ availableActions: ['ready'] }, 'confirm')).toBe(false);
    expect(orderHasAction({}, 'confirm')).toBe(false);
    expect(isIfoodOrder({ orderSource: 'IFOOD', salesChannel: 'delivery' })).toBe(true);
    expect(isIfoodOrder({ origin: 'WEPER', salesChannel: 'balcao' })).toBe(false);
  });

  it('não trata a ação como sincronizada antes de SYNCED', () => {
    expect(actionOutcome(undefined)).toBe('unknown');
    expect(actionOutcome({})).toBe('unknown');
    expect(actionOutcome({ externalSyncStatus: 'PENDING' })).toBe('pending');
    expect(actionOutcome({ externalSyncStatus: 'AWAITING_CONFIRMATION' })).toBe('pending');
    expect(actionOutcome({ externalSyncStatus: 'FAILED' })).toBe('failed');
    expect(actionOutcome({ externalSyncStatus: 'SYNCED' })).toBe('synced');
    expect(syncFeedback({ externalSyncStatus: 'PENDING' }).label).toBe('Pendente de sincronização');
    expect(syncFeedback({ externalSyncStatus: 'SYNCED' }).label).toBe('Sincronizado');
    expect(syncFeedback({}).label).not.toBe('Sincronizado');
  });

  it('esconde o simulador fora do modo MOCK habilitado', () => {
    expect(showIfoodSimulator({ enabled: true, mode: 'MOCK' })).toBe(true);
    expect(showIfoodSimulator({ enabled: true, mode: 'PRODUCTION' })).toBe(false);
    expect(showIfoodSimulator({ enabled: false, mode: 'MOCK' })).toBe(false);
    expect(showIfoodSimulator({ enabled: true, mode: 'mock' })).toBe(false);
    expect(showIfoodSimulator(null)).toBe(false);
  });

  it('envia Idempotency-Key novo em cada ação', async () => {
    axios.post.mockResolvedValue({ data: { externalSyncStatus: 'SYNCED' } });
    await postIfoodOrderAction(5, 'confirm');
    await postIfoodOrderAction(5, 'startPreparation');
    const first = axios.post.mock.calls[0][2].headers['Idempotency-Key'];
    const second = axios.post.mock.calls[1][2].headers['Idempotency-Key'];
    expect(axios.post.mock.calls[0][0]).toBe('/api/connect/ifood/orders/5/confirm');
    expect(axios.post.mock.calls[1][0]).toBe('/api/connect/ifood/orders/5/start-preparation');
    expect(first).toEqual(expect.any(String));
    expect(first.length).toBeGreaterThan(8);
    expect(second).not.toBe(first);
  });

  it('monta o pedido fictício e separa loja de admin', async () => {
    expect(buildSimulatorPayload({
      fulfillment: 'PLATFORM',
      useFixture: true,
      paymentType: 'ONLINE',
      scenario: 'DUPLICATE_EVENT',
    })).toMatchObject({
      items: [],
      orderType: 'DELIVERY',
      deliveredBy: 'IFOOD',
      scenario: 'DUPLICATE_EVENT',
    });
    expect(buildSimulatorPayload({ fulfillment: 'MERCHANT', useFixture: true })).toMatchObject({
      orderType: 'DELIVERY',
      deliveredBy: 'MERCHANT',
    });
    expect(buildSimulatorPayload({ fulfillment: 'PICKUP', useFixture: true })).toMatchObject({
      orderType: 'TAKEOUT',
      deliveredBy: 'MERCHANT',
    });

    axios.post.mockResolvedValue({ data: { ok: true } });
    await createSimulatedIfoodOrder({ admin: false, payload: { items: [] } });
    expect(axios.post).toHaveBeenCalledWith('/api/connect/ifood/simulator/orders', { items: [] });
    await expect(createSimulatedIfoodOrder({ admin: true, payload: { items: [] } })).rejects.toThrow('Selecione o estabelecimento.');
    await createSimulatedIfoodOrder({ admin: true, storeId: 9, payload: { items: [] } });
    expect(axios.post).toHaveBeenLastCalledWith('/api/admin/connect/ifood/simulator/orders', {
      items: [],
      storeId: 9,
    });
  });
});
