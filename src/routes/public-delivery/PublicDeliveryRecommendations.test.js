import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PublicDelivery from './PublicDelivery';
import { createDeliveryOrder, getDeliveryCatalog } from '../../services/deliveryService';
import { readCart } from '../../services/deliveryCart';
import { sendRecommendationEvents } from '../../services/crossSelling';

jest.mock('../../services/deliveryService', () => ({ getDeliveryCatalog: jest.fn(), createDeliveryOrder: jest.fn() }));
jest.mock('../../services/deliveryCustomerService', () => ({ listDeliveryCustomerAddresses: jest.fn().mockResolvedValue({ data: [] }) }));
jest.mock('../../services/viaCepService', () => ({ CEP_NOT_FOUND: 'CEP_NOT_FOUND', lookupCep: jest.fn() }));
jest.mock('../../services/whatsappService', () => ({ getStoreWhatsAppChannel: jest.fn() }));
jest.mock('../../services/deliveryNeighborhoodService', () => ({ listPublicNeighborhoods: jest.fn() }));
jest.mock('../../services/crossSelling', () => ({
  ...jest.requireActual('../../services/crossSelling'), sendRecommendationEvents: jest.fn(),
}));

const catalog = {
  storeName: 'Weper Burger',
  open: true,
  acceptingOrders: true,
  fulfillmentModes: ['PICKUP'],
  acceptPaymentOnDelivery: true,
  phone: '11988887777',
  schedule: [],
  deliveryFee: 0,
  categories: [
    { id: 1, name: 'Lanches', products: [{ id: 10, name: 'X-Burger', value: 29.9, isAvailable: true, extras: [{ id: 5, name: 'Bacon', price: 4 }] }] },
    {
      id: 2,
      name: 'Acompanhamentos',
      products: [
        { id: 20, name: 'Batata', value: 14.8, isAvailable: true, extras: [] },
        {
          id: 21, name: 'Milk-shake', value: 18, isAvailable: true, extras: [],
          mandatoryGroups: [{ id: 7, name: 'Sabor', minSelections: 1, maxSelections: 1, priceMode: 'SUM', items: [{ id: 70, name: 'Morango', price: 0 }, { id: 71, name: 'Ovomaltine', price: 3 }] }],
        },
      ],
    },
  ],
  recommendations: { showInCart: true, showInProduct: true, maxItems: 6, items: [{ productId: 20, categoryIds: [1] }, { productId: 21 }] },
};

let observers;
beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  require('../../services/whatsappService').getStoreWhatsAppChannel.mockResolvedValue({ data: {} });
  require('../../services/deliveryNeighborhoodService').listPublicNeighborhoods.mockResolvedValue({ data: [] });
  require('../../services/deliveryCustomerService').listDeliveryCustomerAddresses.mockResolvedValue({ data: [] });
  sendRecommendationEvents.mockReset();
  window.HTMLElement.prototype.scrollTo = jest.fn();
  observers = [];
  window.IntersectionObserver = class {
    constructor(callback) { this.callback = callback; this.targets = []; observers.push(this); }
    observe(target) { this.targets.push(target); }
    unobserve() {}
    disconnect() { this.targets = []; }
  };
});

function open(data = catalog) {
  getDeliveryCatalog.mockResolvedValue({ data });
  return render(
    <MemoryRouter initialEntries={['/delivery/weper']}>
      <Routes><Route path="/delivery/:slug" element={<PublicDelivery />} /></Routes>
    </MemoryRouter>
  );
}

const items = () => readCart('weper').items.map((item) => [item.name, item.quantity, item.recommendationSource]);
const dialog = () => screen.findByRole('dialog');

async function burgerInCart() {
  await userEvent.click(await screen.findByRole('button', { name: /adicionar x-burger/i }));
  await userEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));
  await userEvent.click(await screen.findByRole('button', { name: /ver meu pedido/i }));
  return screen.findByRole('region', { name: 'Peça também 😋' });
}

test('sem recomendações no cardápio, nada muda', async () => {
  open({ ...catalog, recommendations: undefined });
  await userEvent.click(await screen.findByRole('button', { name: /adicionar x-burger/i }));
  expect(screen.queryByText('Combina com')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));
  await userEvent.click(await screen.findByRole('button', { name: /ver meu pedido/i }));
  expect(await screen.findByRole('button', { name: /finalizar pedido/i })).toBeInTheDocument();
  expect(screen.queryByText('Peça também 😋')).not.toBeInTheDocument();
});

test('no carrinho, produto simples entra direto com a origem e some da lista', async () => {
  open();
  const section = await burgerInCart();
  await userEvent.click(within(section).getByRole('button', { name: 'Adicionar Batata' }));
  expect(items()).toEqual([['X-Burger', 1, undefined], ['Batata', 1, 'CART']]);
  expect(screen.queryByRole('button', { name: 'Adicionar Batata' })).not.toBeInTheDocument();
  expect(within(await dialog()).getAllByText(/44,70/).length).toBeGreaterThan(0);
});

test('no carrinho, produto com escolha obrigatória abre o modal e só entra depois de confirmar', async () => {
  open();
  const section = await burgerInCart();
  await userEvent.click(within(section).getByRole('button', { name: 'Adicionar Milk-shake' }));
  const add = await screen.findByRole('button', { name: /adicionar ao carrinho/i });
  expect(add).toBeDisabled();
  expect(items()).toHaveLength(1);
  await userEvent.click(screen.getByLabelText(/ovomaltine/i));
  await userEvent.click(add);
  expect(items()[1]).toEqual(['Milk-shake', 1, 'CART']);
});

test('recomendado dentro do produto não perde a personalização em andamento', async () => {
  open();
  await userEvent.click(await screen.findByRole('button', { name: /adicionar x-burger/i }));
  await userEvent.click(screen.getByLabelText(/bacon/i));
  await userEvent.type(screen.getByLabelText('Observações'), 'sem cebola');
  await userEvent.click(screen.getByRole('button', { name: 'Aumentar quantidade' }));
  // Simples: entra sem sair da tela.
  await userEvent.click(screen.getByRole('button', { name: 'Adicionar Batata' }));
  expect(items()).toEqual([['Batata', 1, 'PRODUCT_DETAILS']]);
  expect(screen.getByLabelText('Observações')).toHaveValue('sem cebola');
  // Com escolhas: abre por cima e, ao concluir, o lanche volta como estava.
  await userEvent.click(screen.getByRole('button', { name: 'Adicionar Milk-shake' }));
  expect(screen.getByLabelText('Observações')).toHaveValue('');
  await userEvent.click(screen.getByLabelText(/morango/i));
  await userEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));
  expect(screen.getByLabelText('Observações')).toHaveValue('sem cebola');
  expect(screen.getByLabelText(/bacon/i)).toBeChecked();
  await userEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));
  expect(items()).toEqual([['Batata', 1, 'PRODUCT_DETAILS'], ['Milk-shake', 1, 'PRODUCT_DETAILS'], ['X-Burger', 2, undefined]]);
});

test('voltar do recomendado devolve o produto anterior', async () => {
  open();
  await userEvent.click(await screen.findByRole('button', { name: /adicionar x-burger/i }));
  await userEvent.type(screen.getByLabelText('Observações'), 'bem passado');
  await userEvent.click(screen.getByRole('button', { name: 'Adicionar Milk-shake' }));
  await userEvent.click(screen.getByRole('button', { name: 'Voltar' }));
  expect(screen.getByLabelText('Observações')).toHaveValue('bem passado');
  expect(items()).toEqual([]);
});

test('o mesmo produto pelo cardápio e pela recomendação guarda cada quantidade', async () => {
  open();
  const section = await burgerInCart();
  await userEvent.click(within(section).getByRole('button', { name: 'Adicionar Batata' }));
  await userEvent.click(screen.getByRole('button', { name: /continuar comprando/i }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await userEvent.click(screen.getByRole('button', { name: /adicionar batata/i }));
  await userEvent.click(await screen.findByRole('button', { name: /adicionar ao carrinho/i }));
  expect(items()).toEqual([['X-Burger', 1, undefined], ['Batata', 1, 'CART'], ['Batata', 1, undefined]]);
});

test('conta uma exibição por produto e a inclusão com a mesma compra', async () => {
  jest.useFakeTimers();
  try {
    const user = userEvent.setup ? userEvent.setup({ advanceTimers: jest.advanceTimersByTime }) : userEvent;
    open();
    await user.click(await screen.findByRole('button', { name: /adicionar x-burger/i }));
    const card = screen.getByRole('button', { name: 'Adicionar Batata' }).closest('li');
    const observer = observers.find((entry) => entry.targets.includes(card));
    act(() => { observer.callback([{ isIntersecting: true, target: card }]); observer.callback([{ isIntersecting: true, target: card }]); });
    await user.click(screen.getByRole('button', { name: 'Adicionar Batata' }));
    act(() => { jest.advanceTimersByTime(2000); });
    expect(sendRecommendationEvents).toHaveBeenCalledTimes(1);
    const [slug, session, events] = sendRecommendationEvents.mock.calls[0];
    expect(slug).toBe('weper');
    expect(session).toMatch(/^[A-Za-z0-9-]{8,40}$/);
    expect(events).toEqual([
      { type: 'IMPRESSION', source: 'PRODUCT_DETAILS', productId: 20 },
      { id: expect.stringMatching(/^[A-Za-z0-9-]{8,40}$/), type: 'ADD_TO_CART', source: 'PRODUCT_DETAILS', productId: 20, quantity: 1 },
    ]);
  } finally {
    jest.useRealTimers();
  }
});
