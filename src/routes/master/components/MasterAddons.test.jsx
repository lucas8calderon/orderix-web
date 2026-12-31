import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import { MasterAddons } from './MasterAddons';
import { EMPTY_FILTERS, filterStores, parseMoney } from './addonAdmin';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }));
jest.mock('../../../services/apiConfig', () => ({}));

const root = '/api/admin/billing/addons/WEPER_CONNECT';
const stores = [
  {
    storeId: 1, storeName: 'Hamburgueria Azul', plan: 'PLAN_02', summary: 'WITH_ADDON', status: 'ACTIVE', statusLabel: 'Ativo',
    origin: 'RENEWAL', monthlyPrice: 19.99, contractedAt: '2026-12-10T10:00:00', periodEnd: '2027-01-10', autoRenew: true,
    courtesy: false, enforced: true, allowed: true,
  },
  {
    storeId: 2, storeName: 'Pizzaria Verde', plan: 'PLAN_01', summary: 'SUBSCRIPTION_ONLY', status: null,
    autoRenew: false, courtesy: false, enforced: false, allowed: true,
  },
];
const overview = {
  settings: {
    code: 'WEPER_CONNECT', name: 'Weper Connect', monthlyPrice: 19.99, salesEnabled: false, enforcementMode: 'OFF',
    enforcementStartsOn: null, suspendPolling: false, suspendPollingAfterDays: 3,
  },
  metrics: {
    storesWithAddon: 1, active: 1, pending: 0, mrr: 19.99, received: 36.76, prorated: 16.77, adoptionPercent: 50,
    cancelScheduled: 0, expired: 0, courtesies: 0, months: [{ month: '2026-12', received: 36.76, activations: 1 }],
  },
  stores,
  attention: [{
    id: 5, storeId: 1, storeName: 'Hamburgueria Azul', type: 'PRORATION_REVIEW', amount: 16.77,
    detail: 'Pago depois da troca de ciclo.', createdAt: '2026-12-20T10:00:00', reviewInvoiceId: 33,
  }],
};

beforeEach(() => {
  axios.get.mockReset();
  axios.post.mockReset();
  axios.put.mockReset();
  axios.get.mockImplementation((url) => Promise.resolve({ data: url === root ? overview : { events: [], payments: [] } }));
});

test('mostra indicadores, filtra lojas e decide a pendência', async () => {
  render(<MasterAddons />);
  expect(await screen.findByText('Receita mensal recorrente')).toBeInTheDocument();
  expect(screen.getByText('50%')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Estabelecimento'), { target: { value: 'verde' } });
  expect(screen.queryByRole('button', { name: 'Gerenciar Hamburgueria Azul' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Gerenciar Pizzaria Verde' })).toBeInTheDocument();

  axios.post.mockResolvedValue({ data: { ...overview, attention: [] } });
  fireEvent.click(screen.getByRole('button', { name: 'Ativar módulo' }));
  await waitFor(() => expect(axios.post).toHaveBeenCalledWith(`${root}/reviews/33`, { activate: true }));
  expect(await screen.findByText('Módulo ativado com o pagamento.')).toBeInTheDocument();
});

test('abrir a venda pede confirmação antes de salvar', async () => {
  axios.put.mockResolvedValue({ data: overview });
  render(<MasterAddons />);
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Oferta aberta para contratação' }));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar configuração' }));
  expect(axios.put).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole('button', { name: 'Confirmar' }));
  await waitFor(() => expect(axios.put).toHaveBeenCalledWith(
    `${root}/settings`,
    expect.objectContaining({ monthlyPrice: 19.99, salesEnabled: true, enforcementMode: 'OFF', clearEnforcementStart: true }),
  ));
});

test('cortesia exige motivo e vai para a loja escolhida', async () => {
  axios.post.mockResolvedValue({ data: overview });
  render(<MasterAddons />);
  fireEvent.click(await screen.findByRole('button', { name: 'Gerenciar Pizzaria Verde' }));
  const dialog = await screen.findByRole('dialog');
  const grant = within(dialog).getByRole('button', { name: 'Conceder' });
  expect(grant).toBeDisabled();
  fireEvent.change(within(dialog).getByLabelText('Motivo da cortesia'), { target: { value: 'Cliente antigo' } });
  fireEvent.click(grant);
  await waitFor(() => expect(axios.post).toHaveBeenCalledWith(
    `${root}/stores/2/courtesy`, { endsOn: null, reason: 'Cliente antigo' },
  ));
});

test('filtros por período, renovação e tipo', () => {
  const ids = (filters) => filterStores(stores, { ...EMPTY_FILTERS, ...filters }).map((row) => row.storeId);
  expect(ids({})).toEqual([1, 2]);
  expect(ids({ renewal: 'false' })).toEqual([]);
  expect(ids({ renewal: 'true', origin: 'RENEWAL' })).toEqual([1]);
  expect(ids({ contractedFrom: '2026-12-10', contractedTo: '2026-12-10' })).toEqual([1]);
  expect(ids({ endsFrom: '2027-01-11' })).toEqual([]);
});

test('preço aceita vírgula e recusa texto', () => {
  expect(parseMoney('1.019,99')).toBe(1019.99);
  expect(parseMoney('19.99')).toBe(19.99);
  expect(parseMoney('')).toBeNull();
  expect(parseMoney('abc')).toBeNaN();
});
