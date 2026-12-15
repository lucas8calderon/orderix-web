import { unavailableProductsMessage } from './unavailableProducts';

describe('unavailableProductsMessage', () => {
  it('lista os produtos que saíram do ar', () => {
    expect(unavailableProductsMessage({
      code: 'PRODUCTS_UNAVAILABLE',
      message: 'Um ou mais produtos do seu carrinho não estão mais disponíveis. Atualize seu pedido para continuar.',
      unavailableProducts: [{ id: 1, name: 'Feijoada' }, { id: 2, name: 'Pirão' }],
    })).toBe('Um ou mais produtos do seu carrinho não estão mais disponíveis. Atualize seu pedido para continuar.'
      + ' Indisponível agora: Feijoada, Pirão.');
  });

  it('ignora outros erros', () => {
    expect(unavailableProductsMessage({ message: 'Loja fechada' })).toBeNull();
    expect(unavailableProductsMessage(undefined)).toBeNull();
  });
});
