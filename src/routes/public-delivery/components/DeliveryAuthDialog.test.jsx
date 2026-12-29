import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DeliveryAuthDialog from './DeliveryAuthDialog';
import { identifyDeliveryCustomer } from '../../../services/deliveryCustomerService';
import {
  clearDeliveryCustomerSession,
  deliveryDeviceProof,
  readDeliveryCustomerSession,
  saveDeliveryCustomerSession,
} from '../../../services/deliveryCustomerSession';

jest.mock('../../../services/deliveryCustomerService', () => ({ identifyDeliveryCustomer: jest.fn() }));

const ana = { token: 't', name: 'Ana', phone: '11988887777', deviceKey: 'chave' };

describe('entrada do delivery', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
  });

  it('pede só WhatsApp e nome', async () => {
    identifyDeliveryCustomer.mockResolvedValue({ data: ana });
    const onAuthenticated = jest.fn();
    render(<DeliveryAuthDialog open onClose={jest.fn()} onAuthenticated={onAuthenticated} />);

    expect(screen.getAllByRole('textbox')).toHaveLength(2);
    expect(screen.queryByLabelText(/senha/i)).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('WhatsApp'), '11988887777');
    await userEvent.type(screen.getByLabelText('Nome'), ' Ana ');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(identifyDeliveryCustomer).toHaveBeenCalledWith({ name: 'Ana', phone: '11988887777' });
    await waitFor(() => expect(onAuthenticated).toHaveBeenCalledWith(ana));
    expect(readDeliveryCustomerSession().token).toBe('t');
  });

  it('não envia sem número completo nem sem nome', async () => {
    render(<DeliveryAuthDialog open onClose={jest.fn()} />);
    await userEvent.type(screen.getByLabelText('WhatsApp'), '988887777');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('Informe seu WhatsApp com DDD.')).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('WhatsApp'));
    await userEvent.type(screen.getByLabelText('WhatsApp'), '11988887777');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('Informe seu nome.')).toBeInTheDocument();
    expect(identifyDeliveryCustomer).not.toHaveBeenCalled();
  });

  it('volta preenchido quando a sessão vence e em branco depois de Sair', () => {
    saveDeliveryCustomerSession(ana);
    clearDeliveryCustomerSession();
    const { unmount } = render(<DeliveryAuthDialog open onClose={jest.fn()} />);
    expect(screen.getByLabelText('WhatsApp')).toHaveValue('(11) 98888-7777');
    expect(screen.getByLabelText('Nome')).toHaveValue('Ana');
    unmount();

    saveDeliveryCustomerSession(ana);
    clearDeliveryCustomerSession({ forget: true });
    render(<DeliveryAuthDialog open onClose={jest.fn()} />);
    expect(screen.getByLabelText('WhatsApp')).toHaveValue('');
    expect(deliveryDeviceProof('11988887777')).toEqual({ deviceKey: 'chave' });
  });

  it('a sessão antiga, com senha, vira prova só para o mesmo número', () => {
    saveDeliveryCustomerSession({ token: 'antigo', name: 'Ana', phone: '11988887777' });
    expect(deliveryDeviceProof('11988887777')).toEqual({ previousToken: 'antigo' });
    clearDeliveryCustomerSession();
    expect(deliveryDeviceProof('11988887777')).toEqual({ previousToken: 'antigo' });
    expect(deliveryDeviceProof('11900000000')).toEqual({});
  });
});
