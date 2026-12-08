import { deliveryChangeForError, deliveryChangeForPayload } from './deliveryChange';

const cash = (changeFor) => ({
  paymentMethod: 'CASH',
  onlinePayment: false,
  manualPix: false,
  changeFor,
});

describe('payload de troco do checkout de delivery', () => {
  it('manda o valor quando o dinheiro na entrega tem um número positivo', () => {
    expect(deliveryChangeForPayload(cash(100))).toBe(100);
    expect(deliveryChangeForPayload(cash('80.5'))).toBe(80.5);
    expect(deliveryChangeForError(cash(100), 71.97)).toBe('');
  });

  it('não manda anotação quando o campo está vazio ou zerado', () => {
    expect(deliveryChangeForPayload(cash(''))).toBeNull();
    expect(deliveryChangeForPayload(cash(0))).toBeNull();
    expect(deliveryChangeForPayload(cash('0'))).toBeNull();
    expect(deliveryChangeForPayload(cash(null))).toBeNull();
    expect(deliveryChangeForError(cash(''), 71.97)).toBe('');
    expect(deliveryChangeForError(cash(0), 71.97)).toBe('');
  });

  it('recusa valor positivo que não cobre o total', () => {
    expect(deliveryChangeForError(cash(50), 71.97)).toBe('O troco precisa ser maior que o total.');
    expect(deliveryChangeForError(cash(71.97), 71.97)).toBe('O troco precisa ser maior que o total.');
  });

  it('não manda troco em Pix, crédito, débito nem no pagamento online', () => {
    const others = [
      { paymentMethod: 'PIX', onlinePayment: false, changeFor: 100 },
      { paymentMethod: 'CREDIT', onlinePayment: false, changeFor: 100 },
      { paymentMethod: 'DEBIT', onlinePayment: false, changeFor: 100 },
      { paymentMethod: 'PIX', onlinePayment: true, changeFor: 100 },
      { paymentMethod: 'CREDIT', onlinePayment: true, changeFor: 100 },
      { paymentMethod: 'PIX', onlinePayment: false, manualPix: true, changeFor: 100 },
      { paymentMethod: 'CASH', onlinePayment: true, changeFor: 100 },
    ];
    others.forEach((checkout) => {
      expect(deliveryChangeForPayload(checkout)).toBeNull();
      expect(deliveryChangeForError(checkout, 20)).toBe('');
    });
  });
});
