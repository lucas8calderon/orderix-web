import { render, screen, within } from '@testing-library/react';
import DeliveryFeaturedRow from './DeliveryFeaturedRow';
import DeliveryCartPanel from './DeliveryCartPanel';
import { collectFeaturedProducts } from '../utils/catalogHighlights';
import { cartTotals } from '../../../services/deliveryCart';

const product = (id, featuredRank, extra = {}) => ({ id, name: `Produto ${id}`, value: 10, featuredRank, isAvailable: true, ...extra });

it('Mais procurado segue a ordem da API, pula o esgotado e dá medalha aos três primeiros', () => {
  const products = collectFeaturedProducts({
    categories: [
      { products: [product(1, 5), product(2, 2), product(3), product(4, 1, { sellable: false })] },
      { products: [product(5, 3), product(6, 4)] },
    ],
  });
  expect(products.map((item) => item.id)).toEqual([2, 5, 6, 1]);

  render(<DeliveryFeaturedRow products={products} onOpen={jest.fn()} />);
  expect(screen.getByRole('heading', { name: 'Mais procurado' })).toBeInTheDocument();
  expect(within(screen.getAllByRole('button')[0]).getByText('Produto 2')).toBeInTheDocument();
  expect(screen.getByLabelText('3º lugar')).toBeInTheDocument();
  expect(screen.queryByLabelText('4º lugar')).not.toBeInTheDocument();
});

it('sem produto marcado a seção não aparece', () => {
  expect(collectFeaturedProducts({ categories: [{ products: [product(1)] }] })).toEqual([]);
});

const totals = (price, fulfillment = 'DELIVERY') => cartTotals(
  { items: [{ productId: 1, unitPrice: price, quantity: 1 }] },
  { deliveryFee: 6, fulfillment, freeDeliveryFrom: 50 }
);

it('frete grátis zera a taxa no valor exato e só na entrega', () => {
  expect(totals(49.99)).toEqual(expect.objectContaining({ deliveryFee: 6, total: 55.99 }));
  expect(totals(50)).toEqual(expect.objectContaining({ deliveryFee: 0, total: 50 }));
  expect(totals(80, 'PICKUP').freeShipping).toBeNull();
  expect(cartTotals({ items: [] }, { deliveryFee: 6 }).freeShipping).toBeNull();
});

it('o carrinho mostra quanto falta e depois o frete grátis', () => {
  const items = [{ productId: 1, name: 'X', unitPrice: 40, quantity: 1 }];
  const { rerender } = render(<DeliveryCartPanel items={items} totals={totals(40)} />);
  expect(screen.getByRole('status')).toHaveTextContent(/Faltam R\$\s?10,00 em produtos para o frete grátis/);
  rerender(<DeliveryCartPanel items={items} totals={totals(50)} deliveryFeeText="Calculada no endereço" />);
  expect(screen.getByText('Você ganhou frete grátis!')).toBeInTheDocument();
  expect(screen.getByText('Grátis')).toBeInTheDocument();
});
