import { render } from '@testing-library/react';
import MenuItemPlaceholder from './MenuItemPlaceholder';
import { categoryIconKey, DEFAULT_CATEGORY_ICON } from './categoryIcon';

test.each([
  ['Sucos 500ml', 'Suco de Acerola 500ml', 'juice'],
  ['Refrigerantes 1 Litro', 'Coca-Cola 1 Litro', 'soda'],
  ['Refrigerantes Lata', 'Guaraná Antarctica', 'soda'],
  ['Energéticos', 'Monster', 'energy'],
  ['Hambúrgueres', 'Burguer Dobro', 'burger'],
  ['Pratos do Dia', 'Bife ao Molho Madeira', 'meal'],
  ['Sobremesas', 'Bolo no Pote de Chocolate', 'dessert'],
  ['Copos de Açaí 330ml', 'Açaí Mix Top 330ml', 'acai'],
  ['Pizzas', 'Pizza de Calabresa', 'pizza'],
  ['Cervejas', 'Heineken 600ml', 'beer'],
  ['Porções', 'Batata frita', 'chicken'],
])('categoria %s → %s', (category, product, expected) => {
  expect(categoryIconKey(category, product)).toBe(expected);
});

test('categoria genérica usa o nome do produto', () => {
  expect(categoryIconKey('Combos', 'Combo CR de Cupuaçu 2 Copos 330ml')).toBe('acai');
  expect(categoryIconKey('Mais pedidos', 'Suco de laranja')).toBe('juice');
});

test('a categoria vence o nome do produto', () => {
  expect(categoryIconKey('Sobremesas', 'Bolo no Pote de Maracujá')).toBe('dessert');
  expect(categoryIconKey('Bebidas', 'Suco de uva')).toBe('soda');
});

test('sem pista nenhuma cai nos talheres', () => {
  expect(categoryIconKey('Opções Extras', 'Ovo')).toBe(DEFAULT_CATEGORY_ICON);
  expect(categoryIconKey('', '')).toBe(DEFAULT_CATEGORY_ICON);
  expect(categoryIconKey(undefined, undefined)).toBe(DEFAULT_CATEGORY_ICON);
});

test('não confunde palavras parecidas', () => {
  expect(categoryIconKey('Açaí Original', '')).toBe('acai');
  expect(categoryIconKey('', 'Creme de Cupuaçu')).toBe('acai');
});

test('o componente desenha o ícone escolhido e fica fora do leitor de tela', () => {
  // O placeholder é decorativo (aria-hidden): não há papel acessível para buscar.
  /* eslint-disable testing-library/no-container, testing-library/no-node-access */
  const { container } = render(<MenuItemPlaceholder categoryName="Sucos" productName="Suco" />);
  const box = container.querySelector('.menu-item-placeholder');
  expect(box).toHaveAttribute('data-icon', 'juice');
  expect(box).toHaveAttribute('aria-hidden', 'true');
  expect(box.querySelector('svg')).not.toBeNull();
  /* eslint-enable testing-library/no-container, testing-library/no-node-access */
});
