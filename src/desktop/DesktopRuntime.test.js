import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import { DesktopRuntime } from './DesktopRuntime';
import { saveSession, clearSession } from '../services/session';

jest.mock('axios');
jest.mock('../services/apiConfig', () => ({ API_BASE_URL: 'https://api.test' }));
jest.mock('../services/storeSyncSocket', () => ({
  isStoreSyncConnected: () => false,
  onStoreSyncConnection: () => () => {},
  startAdaptivePoll: () => () => {},
}));
jest.mock('../services/deliveryService', () => ({ getDeliverySettings: jest.fn(), readDeliveryEstimateRange: jest.fn() }));

const order = { id: 91, status: 'ACTIVE', createdAt: new Date().toISOString(), totalAmount: 30, products: [{ name: 'Smash', quantity: 1 }] };

function installBridge() {
  const notifyOrder = jest.fn(async () => true);
  window.weperDesktop = {
    apiVersion: 1,
    isDesktop: true,
    app: { info: async () => ({ windowRole: 'main', deviceId: 'pc-1', deviceLabel: 'Caixa' }) },
    settings: { get: async () => ({ app: { soundAlerts: false, nativeNotifications: true }, printing: null }) },
    session: { update: async () => true },
    connection: { update: async () => true },
    notify: { order: notifyOrder },
    print: { check: async () => false, enqueue: async () => ({ accepted: true }), remember: async () => 0 },
    on: () => () => {},
  };
  return notifyOrder;
}

afterEach(() => {
  delete window.weperDesktop;
  delete global.fetch;
  clearSession();
});

test('ao voltar a internet, avisa do pedido que chegou durante a queda', async () => {
  const notifyOrder = installBridge();
  saveSession('t', { storeId: 7, role: 'STORE_ADMIN', subscriptionActive: true });
  axios.get.mockResolvedValue({ data: [] });
  render(<MemoryRouter initialEntries={['/app/cozinha']}><DesktopRuntime /></MemoryRouter>);
  await waitFor(() => expect(axios.get).toHaveBeenCalledWith('/kitchen/orders'));
  await act(async () => {});

  act(() => { window.dispatchEvent(new Event('offline')); });
  expect(await screen.findByRole('alertdialog', { name: 'Sem internet' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Tentar agora' })).toHaveFocus();

  axios.get.mockResolvedValue({ data: [order] });
  global.fetch = jest.fn(async () => ({}));
  act(() => { window.dispatchEvent(new Event('online')); });

  await waitFor(() => expect(notifyOrder).toHaveBeenCalledWith(expect.objectContaining({ orderId: '91' })));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
});
