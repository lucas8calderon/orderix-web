import { cardBrandLabel, formatDocument, marketplaceDetailLines } from './marketplaceOrderDetails';

const values = (lines) => Object.fromEntries(lines.map((line) => [line.key, line.value]));

test('painel mostra bandeira, cupom, código de coleta e CPF do pedido iFood', () => {
  const lines = values(marketplaceDetailLines({
    cardBrand: 'VISA',
    benefits: 'Desconto de R$ 5,00 no pedido, pago por iFood (R$ 3,00) e loja (R$ 2,00)',
    pickupCode: '1234',
    customerDocument: '00000000000',
    deliveryMode: 'PLATFORM',
    total: 40,
  }));
  expect(lines.cardBrand).toBe('Visa');
  expect(lines.benefits).toContain('pago por iFood');
  expect(lines.pickupCode).toBe('1234');
  expect(lines.customerDocument).toBe('000.000.000-00');
});

test('papel que vai com o entregador da plataforma não leva CPF nem endereço', () => {
  const order = {
    externalDeliveredBy: 'IFOOD',
    externalCustomerDocument: '00000000000',
    externalDeliveryAddress: 'Rua Fictícia, 10',
    externalPickupCode: '1234',
  };
  const lines = values(marketplaceDetailLines(order, { forCourierPaper: true }));
  expect(lines.customerDocument).toBeUndefined();
  expect(lines.deliveryAddress).toBeUndefined();
  expect(lines.pickupCode).toBe('1234');
});

test('entrega da loja leva troco com valor a devolver, CPF e endereço', () => {
  const lines = values(marketplaceDetailLines({
    externalDeliveredBy: 'MERCHANT',
    externalChangeFor: 100,
    totalAmount: 50,
    externalCustomerDocument: '00000000000191',
    externalDeliveryAddress: 'Rua Fictícia, 10 · Centro',
  }, { forCourierPaper: true }));
  expect(lines.changeFor).toBe('R$ 100,00 (devolver R$ 50,00)');
  expect(lines.customerDocument).toBe('00.000.000/0001-91');
  expect(lines.deliveryAddress).toBe('Rua Fictícia, 10 · Centro');
});

test('pedido 99Food mostra taxa, localizador, talheres, código de retirada e quem cancelou', () => {
  const lines = marketplaceDetailLines({
    origin: 'FOOD99',
    status: 'CANCELLED',
    cancelReason: 'Cancelado pelo cliente',
    serviceFee: 0.99,
    extraFees: 3,
    locator: '12345678',
    needCutlery: false,
    pickupCode: 'A77',
  });
  expect(values(lines)).toEqual({
    serviceFee: 'R$ 0,99',
    extraFees: 'R$ 3,00',
    pickupCode: 'A77',
    locator: '12345678',
    needCutlery: 'Não enviar',
    cancelReason: 'Cancelado pelo cliente',
  });
  expect(lines.find((line) => line.key === 'pickupCode').label).toBe('Código de retirada');
});

test('rótulos auxiliares', () => {
  expect(cardBrandLabel('MASTERCARD')).toBe('Mastercard');
  expect(cardBrandLabel('sodexo')).toBe('Sodexo');
  expect(formatDocument('123')).toBe('123');
  expect(marketplaceDetailLines(null)).toEqual([]);
});
