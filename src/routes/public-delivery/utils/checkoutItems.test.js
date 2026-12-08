import { deliveryChangeForPayload } from './deliveryChange';
import { orderItemPayload, prepareCartForCheckout } from './checkoutItems';

const selection = {
  productId: 724,
  mandatoryGroupId: 28,
  selectedItemId: 437,
  name: 'Obrigado, não Quero recheio',
  price: 0,
  priceMode: 'SUM',
};

const cartItem = {
  productId: 724,
  variationId: null,
  name: 'DOG BACON',
  unitPrice: 23.9,
  quantity: 1,
  observation: '',
  extras: [],
  mandatorySelections: [selection],
};

const catalog = {
  categories: [
    {
      products: [
        {
          id: 724,
          name: 'DOG BACON',
          value: 23.9,
          mandatoryGroups: [
            {
              id: 28,
              name: 'Recheio',
              minSelections: 1,
              maxSelections: 1,
              items: [{ id: 437, name: 'Obrigado, não Quero recheio', price: 0 }],
            },
          ],
        },
      ],
    },
  ],
};

const cashPickup = {
  paymentMethod: 'CASH',
  onlinePayment: false,
  manualPix: false,
  fulfillment: 'PICKUP',
  changeFor: 100,
};

describe('checkout com troco e escolhas obrigatórias', () => {
  it('manda o troco na retirada e na entrega sem alterar as escolhas', () => {
    const delivery = { ...cashPickup, fulfillment: 'DELIVERY' };
    expect(deliveryChangeForPayload(cashPickup)).toBe(100);
    expect(deliveryChangeForPayload(delivery)).toBe(100);

    const items = orderItemPayload([cartItem]);
    expect(items).toEqual(orderItemPayload([cartItem]));
    expect(items[0].mandatorySelections).toEqual([
      { productId: 724, mandatoryGroupId: 28, selectedItemId: 437 },
    ]);
    expect(items[0]).not.toHaveProperty('changeFor');
    expect(items[0]).not.toHaveProperty('unitPrice');
  });

  it('tira do payload o grupo que não é mais deste produto e mantém a escolha válida', () => {
    const stale = {
      ...cartItem,
      mandatorySelections: [
        selection,
        { productId: 724, mandatoryGroupId: 99, selectedItemId: 500, name: 'Antigo', price: 0 },
      ],
    };
    const prepared = prepareCartForCheckout([stale], catalog);
    expect(prepared.ok).toBe(true);
    expect(prepared.changed).toBe(true);
    expect(orderItemPayload(prepared.items)[0].mandatorySelections).toEqual([
      { productId: 724, mandatoryGroupId: 28, selectedItemId: 437 },
    ]);
  });

  it('bloqueia quando a escolha obrigatória que estava no carrinho não pertence mais ao produto', () => {
    const stale = {
      ...cartItem,
      mandatorySelections: [
        { productId: 724, mandatoryGroupId: 99, selectedItemId: 500, name: 'Antigo', price: 0 },
      ],
    };
    const prepared = prepareCartForCheckout([stale], catalog);
    expect(prepared.ok).toBe(false);
    expect(prepared.name).toBe('DOG BACON');
  });

  it('atualiza o preço base gravado no carrinho antes de confirmar', () => {
    const oldPrice = { ...cartItem, unitPrice: 23.99 };
    const prepared = prepareCartForCheckout([oldPrice], catalog);
    expect(prepared.ok).toBe(true);
    expect(prepared.changed).toBe(true);
    expect(prepared.items[0].unitPrice).toBe(23.9);
    expect(prepared.items[0].mandatorySelections).toEqual([selection]);
  });
});
