import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ManualPixCheckout, {
  manualPixCustomerConfirmed,
  manualPixReceiptWhatsAppUrl,
  pixAmountToCopy,
} from './ManualPixCheckout';
import { reportManualPixPayment } from '../../../services/deliveryPaymentService';

jest.mock('../../../services/deliveryPaymentService', () => ({
  reportManualPixPayment: jest.fn(),
}));

const payment = {
  keyType: 'RANDOM',
  keyTypeLabel: 'Chave aleatória',
  pixKey: 'e89c1c4c-8648-4089-901d-fd9ec1f3d1e2',
  beneficiaryName: 'Loja do Centro',
  amount: 49.9,
  financialStatus: 'PENDING',
};

describe('ManualPixCheckout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(navigator, {
      clipboard: { writeText: jest.fn().mockResolvedValue(undefined) },
    });
  });

  it('copia a chave e não marca o pedido como pago ao avisar o estabelecimento', async () => {
    reportManualPixPayment.mockResolvedValue({
      data: { ...payment, financialStatus: 'PENDING_CONFIRMATION' },
    });
    const onReported = jest.fn();
    render(
      <ManualPixCheckout
        embedded
        orderCode="1042"
        payment={payment}
        slug="loja"
        orderId={10}
        publicToken="token"
        onReported={onReported}
      />
    );

    expect(screen.getByText('Realize seu pagamento')).toBeInTheDocument();
    expect(screen.getByText('Pedido #1042')).toBeInTheDocument();
    expect(screen.getByText('R$ 49,90')).toBeInTheDocument();
    expect(screen.getByDisplayValue(payment.pixKey)).toHaveAttribute('readonly');
    expect(pixAmountToCopy(49.9)).toBe('49,90');

    fireEvent.click(screen.getByRole('button', { name: 'Copiar chave Pix' }));
    expect(await screen.findByText('Chave Pix copiada com sucesso!')).toBeInTheDocument();
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(payment.pixKey);

    fireEvent.click(screen.getByRole('button', { name: 'Já realizei o pagamento' }));
    await waitFor(() => {
      expect(reportManualPixPayment).toHaveBeenCalledWith('loja', 10, 'token');
      expect(onReported).toHaveBeenCalledWith(expect.objectContaining({ financialStatus: 'PENDING_CONFIRMATION' }));
    });
    expect(screen.getByRole('button', { name: 'Aguardando conferência' })).toBeDisabled();
  });

  it('abre o WhatsApp da loja com o número e o valor do pedido', () => {
    render(
      <ManualPixCheckout
        embedded
        orderCode="1042"
        payment={payment}
        storePhone="11988887777"
      />
    );
    const link = screen.getByRole('link', { name: 'Enviar comprovante WhatsApp' });
    const href = manualPixReceiptWhatsAppUrl('11988887777', '1042', 49.9);
    expect(link).toHaveAttribute('href', href);
    expect(link).toHaveAttribute('target', '_blank');
    expect(decodeURIComponent(href)).toContain('olá, realizei o pedido 1042 de valor');
    expect(decodeURIComponent(href)).toContain('49,90');
  });

  it('não oferece o WhatsApp quando a loja não tem telefone', () => {
    render(
      <ManualPixCheckout
        embedded
        orderCode="1042"
        payment={payment}
      />
    );
    expect(screen.queryByRole('link', { name: 'Enviar comprovante WhatsApp' })).not.toBeInTheDocument();
  });

  it('mostra pagamento confirmado quando o pedido entra em produção', () => {
    render(
      <ManualPixCheckout
        embedded
        orderCode="1042"
        payment={{ ...payment, financialStatus: 'PENDING_CONFIRMATION' }}
        trackingStatus="IN_PREPARATION"
        storePhone="11988887777"
      />
    );
    expect(screen.getByRole('button', { name: 'Pagamento confirmado' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Aguardando conferência' })).not.toBeInTheDocument();
    expect(manualPixCustomerConfirmed('PENDING_CONFIRMATION', 'WAITING_PAYMENT')).toBe(false);
    expect(manualPixCustomerConfirmed('APPROVED', 'WAITING_PAYMENT')).toBe(true);
  });
});
