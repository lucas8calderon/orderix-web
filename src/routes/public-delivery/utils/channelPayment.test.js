import { defaultCheckoutPayment } from './channelPayment';

describe('defaultCheckoutPayment', () => {
  const online = { onlinePixEnabled: true, onlineCardEnabled: true, acceptPayOnDelivery: true, acceptPayOnPickup: true };

  it.each(['DELIVERY', 'PICKUP'])('abre com o Pix online quando a loja aceita pagamento online (%s)', (fulfillment) => {
    expect(defaultCheckoutPayment(online, fulfillment)).toMatchObject({ onlinePayment: true, manualPix: false, paymentMethod: 'PIX' });
  });

  it('só com cartão online, abre com o cartão', () => {
    expect(defaultCheckoutPayment({ ...online, onlinePixEnabled: false }, 'DELIVERY')).toMatchObject({ onlinePayment: true, paymentMethod: 'CREDIT' });
  });

  it('não escolhe pagamento online quando a loja não aceita pagamento antecipado no canal', () => {
    expect(defaultCheckoutPayment({ ...online, acceptPrepaidPickup: false }, 'PICKUP')).toMatchObject({ onlinePayment: false });
  });
});
