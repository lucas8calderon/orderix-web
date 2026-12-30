import { useState } from 'react';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DeliveryPaymentGroups, { PREPAY_NO_ONLINE_MSG, pickOnlineForNudge } from './DeliveryPaymentGroups';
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
    expect(screen.queryByText('Pagar online')).not.toBeInTheDocument();
    expect(screen.getByText('Pagar na entrega')).toBeInTheDocument();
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
    expect(screen.getByText('Pagar online')).toBeInTheDocument();
    expect(screen.getByText('Pagar na entrega')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Pix online' }));
    expect(onChange).toHaveBeenCalled();
  });

  it('marca só o Pix online como mais utilizado', () => {
    const props = { onChange: jest.fn(), onlineCardEnabled: true, total: 20 };
    const { rerender } = render(<DeliveryPaymentGroups checkout={baseCheckout} onlinePixEnabled {...props} />);
    expect(screen.getAllByText('Mais utilizado')).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'Pix online' })).toHaveAccessibleDescription('Mais utilizado Aprovação na hora');

    rerender(<DeliveryPaymentGroups checkout={baseCheckout} onlinePixEnabled={false} {...props} />);
    expect(screen.queryByText('Mais utilizado')).not.toBeInTheDocument();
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
    expect(screen.getByText('Pagar online')).toBeInTheDocument();
    expect(screen.queryByText('Pagar na entrega')).not.toBeInTheDocument();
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
    expect(screen.queryByText('Pagar na entrega')).not.toBeInTheDocument();
    expect(screen.queryByText('Pagar online')).not.toBeInTheDocument();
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
    expect(screen.getByText('Pagar na retirada')).toBeInTheDocument();
    expect(screen.queryByText('Pagar online')).not.toBeInTheDocument();
    expect(screen.queryByText('Pagar na entrega')).not.toBeInTheDocument();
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
    expect(screen.getByRole('radio', { name: 'Cartão de crédito online' })).toBeInTheDocument();
    expect(screen.queryByText(/Mercado Pago/)).not.toBeInTheDocument();
    expect(screen.queryByText(/PagBank/)).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Pix online' })).toBeInTheDocument();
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
    expect(screen.getByRole('radio', { name: 'Cartão de crédito online' })).toBeInTheDocument();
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
    expect(screen.queryByText('Pagar online')).not.toBeInTheDocument();
    expect(screen.getByText('Pagar na entrega')).toBeInTheDocument();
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
    const input = screen.getByLabelText('Troco para quanto?');
    const pix = screen.getByRole('radio', { name: 'Pix' });
    // O troco fica logo abaixo da grade de opções presenciais.
    expect(cash.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(pix.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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
    expect(screen.queryByLabelText('Troco para quanto?')).not.toBeInTheDocument();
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
    expect(screen.queryByLabelText('Troco para quanto?')).not.toBeInTheDocument();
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

  it('todas as formas: online e presencial separados pelo OU, nada selecionado à força', () => {
    render(
      <DeliveryPaymentGroups
        checkout={{ ...baseCheckout, paymentMethod: 'CASH' }}
        onChange={jest.fn()}
        onlinePixEnabled
        onlineCardEnabled
        total={20}
      />
    );
    expect(screen.getByText('Forma de pagamento')).toBeInTheDocument();
    expect(screen.getByText('Pagamento seguro')).toBeInTheDocument();
    expect(screen.getByRole('separator', { name: 'ou' })).toBeInTheDocument();
    ['Pix online', 'Cartão de crédito online', 'Dinheiro', 'Pix', 'Crédito', 'Débito'].forEach((name) => {
      expect(screen.getByRole('radio', { name })).toBeInTheDocument();
    });
    expect(screen.getByRole('radio', { name: 'Dinheiro' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Pix online' })).not.toBeChecked();
    expect(screen.getAllByRole('radio').filter((radio) => radio.checked)).toHaveLength(1);
    expect(screen.getByRole('radiogroup', { name: 'Pagar online' })).toHaveClass('is-grid');
    expect(screen.getByRole('radiogroup', { name: 'Pagar na entrega' })).toHaveClass('is-grid');
  });

  it('sem pagamento online: some a seção, o OU e o selo de pagamento seguro', () => {
    render(<DeliveryPaymentGroups checkout={baseCheckout} onChange={jest.fn()} total={20} />);
    expect(screen.queryByText('Pagar online')).not.toBeInTheDocument();
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
    expect(screen.queryByText('Pagamento seguro')).not.toBeInTheDocument();
    expect(screen.getByText('Pagar na entrega')).toBeInTheDocument();
  });

  it.each([
    [{ onlinePixEnabled: true }, 'Pix online', 'Cartão de crédito online'],
    [{ onlineCardEnabled: true }, 'Cartão de crédito online', 'Pix online'],
  ])('só uma forma online ocupa a largura toda (%o)', (flags, shown, hidden) => {
    render(<DeliveryPaymentGroups checkout={baseCheckout} onChange={jest.fn()} total={20} {...flags} />);
    expect(screen.getByRole('radio', { name: shown })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: hidden })).not.toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Pagar online' })).toHaveClass('is-single');
  });

  it.each([
    [['CASH', 'CREDIT', 'DEBIT'], 'is-list', 'Pix'],
    [['CASH', 'PIX', 'DEBIT'], 'is-list', 'Crédito'],
    [['CASH', 'PIX', 'CREDIT'], 'is-list', 'Débito'],
    [['CASH', 'PIX'], 'is-grid', 'Crédito'],
    [['CASH'], 'is-single', 'Pix'],
  ])('reorganiza as presenciais disponíveis (%j)', (ids, layout, missing) => {
    const all = { CASH: 'Dinheiro', PIX: 'Pix', CREDIT: 'Crédito', DEBIT: 'Débito' };
    render(
      <DeliveryPaymentGroups
        checkout={baseCheckout}
        onChange={jest.fn()}
        total={20}
        onSpotOptions={ids.map((id) => ({ id, label: all[id] }))}
      />
    );
    expect(screen.getByRole('radiogroup', { name: 'Pagar na entrega' })).toHaveClass(layout);
    expect(screen.queryByRole('radio', { name: missing })).not.toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(ids.length);
  });

  it('troca os textos entre entrega e retirada', () => {
    const { rerender } = render(
      <DeliveryPaymentGroups checkout={baseCheckout} onChange={jest.fn()} total={20} fulfillment="DELIVERY" />
    );
    expect(screen.getByText('Pague quando receber seu pedido.')).toBeInTheDocument();
    expect(screen.getByText('No momento da entrega')).toBeInTheDocument();
    expect(screen.getAllByText('Na maquininha na entrega')).toHaveLength(2);
    rerender(<DeliveryPaymentGroups checkout={baseCheckout} onChange={jest.fn()} total={20} fulfillment="PICKUP" />);
    expect(screen.getByText('Pagar na retirada')).toBeInTheDocument();
    expect(screen.getByText('Pague ao retirar no balcão.')).toBeInTheDocument();
    expect(screen.getByText('No balcão')).toBeInTheDocument();
    expect(screen.getAllByText('Na maquininha ao retirar')).toHaveLength(2);
  });

  it('o card inteiro seleciona e grava os mesmos campos de antes', async () => {
    const onChange = jest.fn();
    render(
      <DeliveryPaymentGroups
        checkout={{ ...baseCheckout, paymentMethod: 'CASH', changeFor: 50 }}
        onChange={onChange}
        onlinePixEnabled
        onlineCardEnabled
        total={20}
      />
    );
    await userEvent.click(screen.getByText('Na maquininha na entrega', { selector: '[id="pay-option-DEBIT-desc"]' }));
    expect(onChange.mock.calls.at(-1)[0]({ changeFor: 50 })).toEqual({
      changeFor: '', onlinePayment: false, manualPix: false, paymentMethod: 'DEBIT',
    });
    await userEvent.click(screen.getByText('Pagamento online'));
    expect(onChange.mock.calls.at(-1)[0]({})).toEqual({
      onlinePayment: true, manualPix: false, paymentMethod: 'CREDIT', changeFor: '',
    });
    await userEvent.click(screen.getByText('Aprovação na hora'));
    expect(onChange.mock.calls.at(-1)[0]({})).toEqual({
      onlinePayment: true, manualPix: false, paymentMethod: 'PIX', changeFor: '',
    });
  });

  it('sem nenhuma forma disponível mantém o aviso e não mostra cards', () => {
    render(
      <DeliveryPaymentGroups
        checkout={baseCheckout}
        onChange={jest.fn()}
        acceptPayOnFulfillment={false}
        acceptPrepaid={false}
        total={20}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Este canal não tem uma forma de pagamento disponível.');
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });

  describe('incentivo ao pagamento online', () => {
    // Monta como no checkout: estado real do checkout e a marca "já mostrado" da sessão.
    function Harness({ initial, onState, ...props }) {
      const [checkout, setCheckout] = useState(initial);
      const [shown, setShown] = useState(false);
      onState?.(checkout, shown);
      return (
        <DeliveryPaymentGroups
          checkout={checkout}
          onChange={setCheckout}
          total={29.4}
          onlineNudgeShown={shown}
          onOnlineNudgeShown={() => setShown(true)}
          {...props}
        />
      );
    }
    const onlinePixStart = { paymentMethod: 'PIX', onlinePayment: true, manualPix: false, changeFor: '' };
    const dialog = () => screen.queryByRole('dialog', { name: 'Quer agilizar seu pedido?' });

    it.each(['Dinheiro', 'Pix', 'Crédito', 'Débito'])('mostra o pop-up no 1º clique em %s', async (name) => {
      render(<Harness initial={onlinePixStart} onlinePixEnabled onlineCardEnabled />);
      await userEvent.click(screen.getByRole('radio', { name }));
      expect(dialog()).toBeInTheDocument();
      // Ainda não trocou: a escolha fica pendente até a decisão (o checkout fica bloqueado por trás).
      expect(screen.getByRole('radio', { name: 'Pix online', hidden: true })).toBeChecked();
    });

    it('não mostra ao escolher uma forma online', async () => {
      render(<Harness initial={onlinePixStart} onlinePixEnabled onlineCardEnabled />);
      await userEvent.click(screen.getByRole('radio', { name: 'Cartão de crédito online' }));
      expect(dialog()).not.toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Cartão de crédito online' })).toBeChecked();
    });

    it('recusar mantém a forma escolhida e abre o troco no Dinheiro; não aparece de novo', async () => {
      render(<Harness initial={onlinePixStart} onlinePixEnabled onlineCardEnabled />);
      await userEvent.click(screen.getByRole('radio', { name: 'Dinheiro' }));
      await userEvent.click(within(dialog()).getByRole('button', { name: 'Pagar na entrega' }));
      await waitFor(() => expect(dialog()).not.toBeInTheDocument());
      expect(screen.getByRole('radio', { name: 'Dinheiro' })).toBeChecked();
      expect(screen.getByLabelText('Troco para quanto?')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('radio', { name: 'Débito' }));
      expect(dialog()).not.toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Débito' })).toBeChecked();
    });

    it('aceitar volta para a online que o cliente já tinha escolhido', async () => {
      render(
        <Harness
          initial={{ ...onlinePixStart, paymentMethod: 'CREDIT' }}
          onlinePixEnabled
          onlineCardEnabled
        />
      );
      await userEvent.click(screen.getByRole('radio', { name: 'Débito' }));
      await userEvent.click(within(dialog()).getByRole('button', { name: 'Pagar online' }));
      await waitFor(() => expect(dialog()).not.toBeInTheDocument());
      expect(screen.getByRole('radio', { name: 'Cartão de crédito online' })).toBeChecked();
      // Aceitou e depois voltou ao presencial: não repete.
      await userEvent.click(screen.getByRole('radio', { name: 'Dinheiro' }));
      expect(dialog()).not.toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Dinheiro' })).toBeChecked();
    });

    it.each([
      [{ onlineCardEnabled: true }, 'Cartão de crédito online'],
      [{ onlinePixEnabled: true }, 'Pix online'],
    ])('loja com uma só online (%o): aceitar seleciona ela', async (flags, expected) => {
      render(<Harness initial={{ ...baseCheckout, paymentMethod: 'CASH' }} {...flags} />);
      await userEvent.click(screen.getByRole('radio', { name: 'Débito' }));
      await userEvent.click(within(dialog()).getByRole('button', { name: 'Pagar online' }));
      await waitFor(() => expect(dialog()).not.toBeInTheDocument());
      expect(screen.getByRole('radio', { name: expected })).toBeChecked();
    });

    it('fechar (Esc) mantém a forma anterior, não cobra nada e não volta a aparecer', async () => {
      render(<Harness initial={onlinePixStart} onlinePixEnabled onlineCardEnabled />);
      await userEvent.click(screen.getByRole('radio', { name: 'Crédito' }));
      fireEvent.keyDown(dialog(), { key: 'Escape' });
      await waitFor(() => expect(dialog()).not.toBeInTheDocument());
      expect(screen.getByRole('radio', { name: 'Pix online' })).toBeChecked();
      await userEvent.click(screen.getByRole('radio', { name: 'Crédito' }));
      expect(dialog()).not.toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Crédito' })).toBeChecked();
    });

    it('clique duplo no botão aplica uma vez só', async () => {
      const states = [];
      render(<Harness initial={onlinePixStart} onlinePixEnabled onState={(c) => states.push(c)} />);
      await userEvent.click(screen.getByRole('radio', { name: 'Dinheiro' }));
      const keep = within(dialog()).getByRole('button', { name: 'Pagar na entrega' });
      fireEvent.click(keep);
      fireEvent.click(keep);
      await waitFor(() => expect(dialog()).not.toBeInTheDocument());
      const cashStates = states.filter((c, idx) => c.paymentMethod === 'CASH' && states[idx - 1]?.paymentMethod !== 'CASH');
      expect(cashStates).toHaveLength(1);
    });

    it('na retirada adapta os textos', async () => {
      render(<Harness initial={onlinePixStart} onlinePixEnabled fulfillment="PICKUP" />);
      await userEvent.click(screen.getByRole('radio', { name: 'Pix' }));
      expect(within(dialog()).getByText(/retira seu pedido sem precisar pagar no balcão/)).toBeInTheDocument();
      expect(within(dialog()).getByRole('button', { name: 'Pagar na retirada' })).toBeInTheDocument();
    });

    it.each([
      ['sem online', {}],
      ['Pix manual', { manualPixEnabled: true, onlinePixEnabled: true }],
      ['loja não aceita antecipado', { onlinePixEnabled: true, acceptPrepaid: false }],
    ])('não mostra quando não há online disponível (%s)', async (_label, flags) => {
      render(<Harness initial={{ ...baseCheckout, paymentMethod: 'PIX' }} {...flags} />);
      await userEvent.click(screen.getByRole('radio', { name: 'Dinheiro' }));
      expect(dialog()).not.toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Dinheiro' })).toBeChecked();
    });

    it('nova sessão de checkout (marca zerada) mostra de novo', async () => {
      const { unmount } = render(<Harness initial={onlinePixStart} onlinePixEnabled />);
      await userEvent.click(screen.getByRole('radio', { name: 'Dinheiro' }));
      await userEvent.click(within(dialog()).getByRole('button', { name: 'Pagar na entrega' }));
      unmount();
      render(<Harness initial={onlinePixStart} onlinePixEnabled />);
      await userEvent.click(screen.getByRole('radio', { name: 'Dinheiro' }));
      expect(dialog()).toBeInTheDocument();
    });

    it('escolhe a online pela prioridade e nunca uma desligada', () => {
      expect(pickOnlineForNudge({ previous: 'CARD_ONLINE', onlinePixEnabled: true, onlineCardEnabled: true })).toBe('CARD_ONLINE');
      expect(pickOnlineForNudge({ previous: 'CARD_ONLINE', onlinePixEnabled: true, onlineCardEnabled: false })).toBe('PIX_ONLINE');
      expect(pickOnlineForNudge({ previous: null, onlinePixEnabled: true, onlineCardEnabled: true })).toBe('PIX_ONLINE');
      expect(pickOnlineForNudge({ previous: null, onlinePixEnabled: false, onlineCardEnabled: true })).toBe('CARD_ONLINE');
      expect(pickOnlineForNudge({ previous: 'PIX_ONLINE', onlinePixEnabled: false, onlineCardEnabled: false })).toBeNull();
    });
  });
});
