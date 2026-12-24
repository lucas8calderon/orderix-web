import { render, screen } from '@testing-library/react';
import DeliveryProductCard from './DeliveryProductCard';

const card = (product) => {
  render(<DeliveryProductCard product={{ id: 1, name: 'Bombom', ...product }} onOpen={() => {}} />);
  return screen.getByRole('button', { name: 'Ver Bombom' });
};

it('com vários preços mostra só o menor', () => {
  const button = card({ value: 70, variations: [{ id: 1, name: '2 litros', price: 130 }, { id: 2, name: '1 litro', price: 70 }] });
  expect(button).toHaveTextContent('A partir de R$ 70,00');
  expect(button).not.toHaveTextContent('130');
});

it.each([
  ['sem variações', { value: 15 }, 'R$ 15,00'],
  ['variações com o mesmo preço', { value: 0, variations: [{ id: 1, name: 'A', price: 20 }, { id: 2, name: 'B', price: 20 }] }, 'R$ 20,00'],
])('com um preço só não usa "A partir de": %s', (_, product, expected) => {
  const button = card(product);
  expect(button).toHaveTextContent(expected);
  expect(button).not.toHaveTextContent('A partir de');
});
