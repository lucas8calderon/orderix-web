import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import LoyaltySettingsTab from './LoyaltySettingsTab';
import { getLoyaltyProducts, updateLoyaltyProgram } from '../../../services/loyaltyService';

jest.mock('../../../services/loyaltyService', () => ({
  getLoyaltyProducts: jest.fn(),
  updateLoyaltyProducts: jest.fn(),
  updateLoyaltyProgram: jest.fn(),
}));

const program = {
  id: 1, enabled: true, name: 'Clube de Fidelidade', requiredStamps: 10, minimumOrderAmount: 40,
  minimumRedemptionAmount: 0, rewardValidityDays: 30, stampIcon: 'BURGER', storeName: 'Loja',
};

describe('LoyaltySettingsTab — valores em reais', () => {
  beforeEach(() => {
    getLoyaltyProducts.mockResolvedValue({ data: [] });
    updateLoyaltyProgram.mockImplementation((payload) => Promise.resolve({ data: { ...program, ...payload } }));
  });

  it('mostra os mínimos com máscara e envia número para a API', async () => {
    render(<LoyaltySettingsTab program={program} onSaved={jest.fn()} />);
    const earn = screen.getByLabelText('Valor mínimo para ganhar selo');
    const redeem = screen.getByLabelText('Valor mínimo para usar o brinde');
    expect(earn).toHaveValue('40,00');
    expect(redeem).toHaveValue('0,00');

    fireEvent.change(earn, { target: { value: '4550' } });
    expect(earn).toHaveValue('45,50');
    fireEvent.change(redeem, { target: { value: 'R$ 1.234,5' } });
    expect(redeem).toHaveValue('123,45');

    fireEvent.click(screen.getByRole('button', { name: 'Salvar configurações' }));
    await waitFor(() => expect(updateLoyaltyProgram).toHaveBeenCalled());
    expect(updateLoyaltyProgram.mock.calls[0][0]).toMatchObject({ minimumOrderAmount: 45.5, minimumRedemptionAmount: 123.45 });
  });

  it('campo apagado vale R$ 0,00', async () => {
    render(<LoyaltySettingsTab program={program} onSaved={jest.fn()} />);
    fireEvent.change(screen.getByLabelText('Valor mínimo para ganhar selo'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar configurações' }));
    await waitFor(() => expect(updateLoyaltyProgram).toHaveBeenCalled());
    expect(updateLoyaltyProgram.mock.calls[0][0].minimumOrderAmount).toBe(0);
  });
});
