import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DeliveryPaymentGroups, { PREPAY_NO_ONLINE_MSG } from './DeliveryPaymentGroups';
import { INFINITEPAY_ADDRESS_NOTICE } from '../infinitePayAddressNotice';

const baseCheckout = {
  paymentMethod: 'PIX',
  onlinePayment: false,
  needsChange: false,
  changeFor: '',
};

describe('DeliveryPaymentGroups', () => {
  it('esconde Pix online quando a loja não habilitou', () => {
    render(
      <DeliveryPaymentGroups
        checkout={baseCheckout}
        onChange={jest.fn()}
        onlinePixEnabled={false}
        total={20}
      />
    );
    expect(screen.queryByText('Pague online')).not.toBeInTheDocument();
    expect(screen.getByText('Pague na entrega')).toBeInTheDocument();
  });

  it('mostra Pix online e na entrega quando habilitado', async () => {
    const onChange = jest.fn();
    render(
      <DeliveryPaymentGroups
        checkout={baseCheckout}
        onChange={onChange}
        onlinePixEnabled
        total={20}
      />
    );
    expect(screen.getByText('Pague online')).toBeInTheDocument();
    expect(screen.getByText('Pague na entrega')).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Pix — aprovação rápida'));
    expect(onChange).toHaveBeenCalled();
  });

  it('esconde pagamento na entrega quando a loja exige antecipado', () => {
    render(
      <DeliveryPaymentGroups
        checkout={{ ...baseCheckout, onlinePayment: true, paymentMethod: 'PIX' }}
        onChange={jest.fn()}
        onlinePixEnabled
        acceptPayOnFulfillment={false}
        acceptPrepaid
        total={20}
      />
    );
    expect(screen.getByText('Pague online')).toBeInTheDocument();
    expect(screen.queryByText('Pague na entrega')).not.toBeInTheDocument();
  });

  it('explica quando exige antecipado e não há meio online', () => {
    render(
      <DeliveryPaymentGroups
        checkout={baseCheckout}
        onChange={jest.fn()}
        onlinePixEnabled={false}
        onlineCardEnabled={false}
        acceptPayOnFulfillment={false}
        acceptPrepaid
        total={20}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent(PREPAY_NO_ONLINE_MSG);
    expect(screen.queryByText('Pague na entrega')).not.toBeInTheDocument();
    expect(screen.queryByText('Pague online')).not.toBeInTheDocument();
  });

  it('mostra pagar na retirada e esconde o online quando a loja não aceita antecipado', () => {
    render(
      <DeliveryPaymentGroups
        checkout={baseCheckout}
        onChange={jest.fn()}
        onlinePixEnabled
        acceptPayOnFulfillment
        acceptPrepaid={false}
        fulfillment="PICKUP"
        total={20}
      />
    );
    expect(screen.getByText('Pague na retirada')).toBeInTheDocument();
    expect(screen.queryByText('Pague online')).not.toBeInTheDocument();
    expect(screen.queryByText('Pague na entrega')).not.toBeInTheDocument();
  });

  it('mostra só Cartão de crédito quando o provedor é Mercado Pago', () => {
    render(
      <DeliveryPaymentGroups
        checkout={baseCheckout}
        onChange={jest.fn()}
        onlinePixEnabled
        onlineCardEnabled
        onlinePaymentProvider="MERCADOPAGO"
        total={20}
      />
    );
    expect(screen.getByRole('radio', { name: 'Cartão de crédito' })).toBeInTheDocument();
    expect(screen.queryByText(/Mercado Pago/)).not.toBeInTheDocument();
    expect(screen.queryByText(/PagBank/)).not.toBeInTheDocument();
    expect(screen.getByText('Pix — aprovação rápida')).toBeInTheDocument();
  });

  it('mostra só Cartão de crédito quando o provedor é PagBank', () => {
    render(
      <DeliveryPaymentGroups
        checkout={baseCheckout}
        onChange={jest.fn()}
        onlineCardEnabled
        onlinePaymentProvider="PAGBANK"
        total={20}
      />
    );
    expect(screen.getByRole('radio', { name: 'Cartão de crédito' })).toBeInTheDocument();
    expect(screen.queryByText(/PagBank/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Mercado Pago/)).not.toBeInTheDocument();
    expect(screen.queryByText(INFINITEPAY_ADDRESS_NOTICE)).not.toBeInTheDocument();
  });

  it('oferece Pix manual e esconde o pagamento online', () => {
    render(
      <DeliveryPaymentGroups
        checkout={{ ...baseCheckout, manualPix: true }}
        onChange={jest.fn()}
        onlinePixEnabled
        onlineCardEnabled
        manualPixEnabled
        total={49.9}
      />
    );
    expect(screen.getByText('Pague diretamente pelo aplicativo do seu banco.')).toBeInTheDocument();
    expect(screen.getByText('Pagamento sujeito à confirmação pelo estabelecimento.')).toBeInTheDocument();
    expect(screen.queryByText('Pague online')).not.toBeInTheDocument();
    expect(screen.getByText('Pague na entrega')).toBeInTheDocument();
  });

  it('mostra o troco embaixo do dinheiro e não como forma de pagamento', () => {
    const onChange = jest.fn();
    render(
      <DeliveryPaymentGroups
        checkout={{ ...baseCheckout, paymentMethod: 'CASH', onlinePayment: false, changeFor: '' }}
        onChange={onChange}
        onlinePixEnabled
        total={71.97}
      />
    );
    expect(screen.queryByRole('radio', { name: 'Precisa de troco?' })).not.toBeInTheDocument();
    const cash = screen.getByRole('radio', { name: 'Dinheiro' });
    const input = screen.getByLabelText('Precisa de troco para quanto?');
    const pix = screen.getByRole('radio', { name: 'Pix' });
    expect(cash.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(input.compareDocumentPosition(pix) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.change(input, { target: { value: '10000' } });
    const next = onChange.mock.calls.at(-1)[0]({ paymentMethod: 'CASH', changeFor: '' });
    expect(next.changeFor).toBe(100);
  });

  it.each(['PIX', 'CREDIT', 'DEBIT'])('não pede troco em %s na entrega', (paymentMethod) => {
    render(
      <DeliveryPaymentGroups
        checkout={{ ...baseCheckout, paymentMethod, onlinePayment: false, changeFor: 100 }}
        onChange={jest.fn()}
        onlinePixEnabled
        onlineCardEnabled
        total={71.97}
      />
    );
    expect(screen.queryByLabelText('Precisa de troco para quanto?')).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Precisa de troco?' })).not.toBeInTheDocument();
  });

  it('não pede troco no pagamento online', () => {
    render(
      <DeliveryPaymentGroups
        checkout={{ ...baseCheckout, paymentMethod: 'PIX', onlinePayment: true, changeFor: 100 }}
        onChange={jest.fn()}
        onlinePixEnabled
        onlineCardEnabled
        total={71.97}
      />
    );
    expect(screen.queryByLabelText('Precisa de troco para quanto?')).not.toBeInTheDocument();
  });

  it.each(['PICKUP', 'DELIVERY'])('avisa que a InfinitePay pede endereço no pagamento online (%s)', (fulfillment) => {
    render(
      <DeliveryPaymentGroups
        checkout={baseCheckout}
        onChange={jest.fn()}
        onlinePixEnabled
        onlinePaymentProvider="INFINITEPAY"
        fulfillment={fulfillment}
        total={20}
      />
    );
    expect(screen.getByText(INFINITEPAY_ADDRESS_NOTICE)).toBeInTheDocument();
  });
});
