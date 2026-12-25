import { needsChoices, pickRecommendations } from './recommendations';

const LUNCH = '1';
const DRINKS = '2';
const products = [
  { id: 1, name: 'X-Burger', cat: LUNCH }, { id: 2, name: 'Batata', cat: LUNCH }, { id: 3, name: 'Refrigerante', cat: DRINKS },
  { id: 4, name: 'Suco', cat: DRINKS }, { id: 5, name: 'Bolo', cat: DRINKS, scheduleLeadMinutes: 2880 },
];
const shared = {
  productsById: new Map(products.map((product) => [String(product.id), product])),
  categories: new Map(products.map((product) => [String(product.id), product.cat])),
  // Ordem do servidor: alta prioridade antes.
  recommendations: {
    maxItems: 4,
    items: [{ productId: 3 }, { productId: 2, categoryIds: [1] }, { productId: 4 }, { productId: 5 }],
  },
};
const names = (args) => pickRecommendations({ ...shared, ...args }).map((product) => product.name);
const burger = [{ productId: 1, quantity: 1 }];

test('relacionados ao carrinho vêm antes dos gerais, na ordem do servidor', () => {
  expect(names({ cartItems: burger })).toEqual(['Batata', 'Refrigerante', 'Suco']);
});

test('relacionado a outra categoria não aparece', () => {
  expect(names({ cartItems: [{ productId: 3 }] })).toEqual(['Suco']);
});

test('não repete o que já está no carrinho nem o produto aberto', () => {
  expect(names({ cartItems: [...burger, { productId: 2 }], current: { id: 4 } })).toEqual(['Refrigerante']);
});

test('respeita o limite, a loja fechada e o carrinho vazio', () => {
  expect(names({ cartItems: burger, recommendations: { ...shared.recommendations, maxItems: 1 } })).toEqual(['Batata']);
  expect(names({ cartItems: burger, isBlocked: () => true })).toEqual([]);
  expect(names({ cartItems: [] })).toEqual([]);
  expect(names({ cartItems: burger, recommendations: undefined })).toEqual([]);
});

test('encomenda só acompanha encomenda com prazo igual ou maior', () => {
  const cake = { id: 9, scheduleLeadMinutes: 2880 };
  const quick = { id: 9, scheduleLeadMinutes: 60 };
  expect(names({ current: cake })).toContain('Bolo');
  expect(names({ current: quick })).not.toContain('Bolo');
});

test('produto com variação, escolha ou adicional precisa do modal', () => {
  expect(needsChoices({ id: 1, extras: [], variations: [], mandatoryGroups: [] })).toBe(false);
  expect(needsChoices({ id: 1, extras: [{ id: 1 }] })).toBe(true);
  expect(needsChoices({ id: 1, mandatoryGroups: [{ id: 1 }] })).toBe(true);
  expect(needsChoices({ id: 1, variations: [{ id: 1, name: 'P', price: 5, available: true }] })).toBe(true);
});
