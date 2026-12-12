import { PDV_CATEGORY_LAYOUT_KEY, readPdvCategoryLayout } from './CategoryViewSwitch';

const storageWith = (value) => ({ getItem: (key) => (key === PDV_CATEGORY_LAYOUT_KEY ? value : null) });

test('tela baixa começa em Chips, mas a escolha do operador vence', () => {
  expect(readPdvCategoryLayout(storageWith(null), 650)).toBe('chips');
  expect(readPdvCategoryLayout(storageWith(null), 900)).toBe('cards');
  expect(readPdvCategoryLayout(storageWith('cards'), 650)).toBe('cards');
  expect(readPdvCategoryLayout(storageWith('chips'), 900)).toBe('chips');
});
