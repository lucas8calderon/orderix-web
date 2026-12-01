import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import LoyaltyRewardExperience, { COUNTDOWN_SECONDS, expectationMessage } from './LoyaltyRewardExperience';
import { claimDeliveryLoyaltyReward, getDeliveryLoyaltyEligibleProducts, newClaimKey } from '../../../services/loyaltyService';

jest.mock('../../../services/loyaltyService', () => ({
  getDeliveryLoyaltyEligibleProducts: jest.fn(),
  claimDeliveryLoyaltyReward: jest.fn(),
  newClaimKey: jest.fn(),
}));

const products = [
  { productId: 100, name: 'Porção de batata frita', price: 12, available: true, image: '' },
  { productId: 101, name: 'Refrigerante', price: 6, available: false, unavailableReason: 'Sem estoque', image: '' },
];
const reward = {
  id: 9, productId: 100, productName: 'Porção de batata frita', originalPrice: 12,
  status: 'AVAILABLE', expiresAt: '2026-12-31T12:00:00',
};

function mockMotion(reduce) {
  window.matchMedia = jest.fn().mockImplementation((query) => ({
    matches: reduce && query.includes('reduce'),
    media: query,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
}

function renderXp(props = {}) {
  return render(
    <LoyaltyRewardExperience open slug="minions" storeName="Minions" program={{ name: 'Clube de Fidelidade' }} onClose={jest.fn()} {...props} />,
  );
}

describe('LoyaltyRewardExperience', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
    getDeliveryLoyaltyEligibleProducts.mockResolvedValue({ data: products });
    let n = 0;
    newClaimKey.mockImplementation(() => { n += 1; return `claim-key-000${n}`; });
  });

  afterEach(() => jest.useRealTimers());

  it('textos das etapas', () => {
    expect(COUNTDOWN_SECONDS).toBe(10);
    expect(expectationMessage(10)).toBe('Sua fidelidade merece um presente.');
    expect(expectationMessage(6)).toBe('Estamos preparando seu brinde...');
    expect(expectationMessage(2)).toBe('Quase lá...');
    expect(expectationMessage(1)).toBe('Abrindo seu presente!');
  });

  describe('cliente escolhe', () => {
    it('produto indisponível não pode ser escolhido e o botão exige escolha', async () => {
      mockMotion(false);
      renderXp();
      expect(await screen.findByRole('radio', { name: /Porção de batata frita/ })).toBeEnabled();
      expect(screen.getByRole('radio', { name: /Refrigerante/ })).toBeDisabled();
      expect(screen.getByRole('button', { name: /Revelar meu brinde/ })).toBeDisabled();
    });

    it('registra no backend antes e revela só após os 10 segundos da sequência', async () => {
      mockMotion(false);
      jest.useFakeTimers();
      claimDeliveryLoyaltyReward.mockResolvedValue({ data: reward });
      renderXp();
      fireEvent.click(await screen.findByRole('radio', { name: /Porção de batata frita/ }));
      fireEvent.click(screen.getByRole('button', { name: /Revelar meu brinde/ }));
      await waitFor(() => expect(claimDeliveryLoyaltyReward).toHaveBeenCalledWith('minions', { productId: 100, claimKey: 'claim-key-0001' }));
      expect(await screen.findByText('Sua fidelidade merece um presente.')).toBeInTheDocument();
      expect(screen.getByText('segundos')).toBeInTheDocument();
      expect(screen.queryByText('Recompensa desbloqueada')).not.toBeInTheDocument();
      await act(async () => { jest.advanceTimersByTime(1100); });
      expect(screen.getByText('Estamos preparando seu brinde...')).toBeInTheDocument();
      await act(async () => { jest.advanceTimersByTime(6100); });
      expect(screen.getByText('Quase lá...')).toBeInTheDocument();
      await act(async () => { jest.advanceTimersByTime(2000); });
      expect(screen.getByText('Abrindo seu presente!')).toBeInTheDocument();
      await act(async () => { jest.advanceTimersByTime(1100); });
      expect(screen.getByText('Recompensa desbloqueada')).toBeInTheDocument();
      expect(claimDeliveryLoyaltyReward).toHaveBeenCalledTimes(1);
    });

    it('pular animação mostra o resultado oficial sem novo resgate', async () => {
      mockMotion(false);
      claimDeliveryLoyaltyReward.mockResolvedValue({ data: reward });
      renderXp();
      fireEvent.click(await screen.findByRole('radio', { name: /Porção de batata frita/ }));
      fireEvent.click(screen.getByRole('button', { name: /Revelar meu brinde/ }));
      fireEvent.click(await screen.findByRole('button', { name: 'Pular animação' }));
      expect(await screen.findByText('Recompensa desbloqueada')).toBeInTheDocument();
      expect(screen.getByText(/Você economizou R\$\s?12,00/)).toBeInTheDocument();
      expect(screen.getByText('Brinde salvo na sua conta')).toBeInTheDocument();
      expect(claimDeliveryLoyaltyReward).toHaveBeenCalledTimes(1);
    });

    it('com movimento reduzido vai direto ao resultado', async () => {
      mockMotion(true);
      claimDeliveryLoyaltyReward.mockResolvedValue({ data: reward });
      renderXp();
      fireEvent.click(await screen.findByRole('radio', { name: /Porção de batata frita/ }));
      fireEvent.click(screen.getByRole('button', { name: /Revelar meu brinde/ }));
      expect(await screen.findByText('Recompensa desbloqueada')).toBeInTheDocument();
      expect(screen.queryByText('segundos')).not.toBeInTheDocument();
    });

    it('queda de rede reaproveita a mesma chave: tentar de novo não gera outro brinde', async () => {
      mockMotion(true);
      claimDeliveryLoyaltyReward.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce({ data: reward });
      renderXp();
      fireEvent.click(await screen.findByRole('radio', { name: /Porção de batata frita/ }));
      fireEvent.click(screen.getByRole('button', { name: /Revelar meu brinde/ }));
      expect(await screen.findByRole('alert')).toHaveTextContent(/Não foi possível registrar seu brinde/);
      fireEvent.click(screen.getByRole('button', { name: /Revelar meu brinde/ }));
      await screen.findByText('Recompensa desbloqueada');
      const keys = claimDeliveryLoyaltyReward.mock.calls.map((call) => call[1].claimKey);
      expect(keys).toEqual(['claim-key-0001', 'claim-key-0001']);
    });

    it('erro do backend não revela nada e permite tentar de novo', async () => {
      mockMotion(false);
      claimDeliveryLoyaltyReward.mockRejectedValue({ response: { data: { message: 'Você ainda não tem selos suficientes para recuperar um brinde.' } } });
      renderXp();
      fireEvent.click(await screen.findByRole('radio', { name: /Porção de batata frita/ }));
      fireEvent.click(screen.getByRole('button', { name: /Revelar meu brinde/ }));
      expect(await screen.findByRole('alert')).toHaveTextContent(/selos suficientes/);
      expect(screen.queryByText('Recompensa desbloqueada')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Revelar meu brinde/ })).toBeEnabled();
    });
  });

  describe('roleta (sorteio no backend)', () => {
    const drawProgram = { name: 'Clube de Fidelidade', rewardMode: 'RANDOM_DRAW', minimumRedemptionAmount: 20 };
    const openButton = async () => {
      const button = await screen.findByRole('button', { name: /Abrir meu presente/ });
      await waitFor(() => expect(button).toBeEnabled());
      return button;
    };

    it('abre direto no presente, sem tela de escolha', async () => {
      mockMotion(false);
      renderXp({ program: drawProgram });
      await openButton();
      expect(screen.queryByRole('radio')).not.toBeInTheDocument();
      expect(screen.getByText('Sua fidelidade merece um presente.')).toBeInTheDocument();
    });

    it('envia o resgate sem produto: o resultado é o do servidor', async () => {
      mockMotion(true);
      claimDeliveryLoyaltyReward.mockResolvedValue({ data: reward });
      renderXp({ program: drawProgram });
      fireEvent.click(await openButton());
      await waitFor(() => expect(claimDeliveryLoyaltyReward).toHaveBeenCalledWith('minions', { productId: null, claimKey: 'claim-key-0001' }));
      expect(await screen.findByRole('heading', { name: 'Porção de batata frita' })).toBeInTheDocument();
      expect(screen.getByText(/Vale em pedidos a partir de R\$\s?20,00/)).toBeInTheDocument();
    });

    it('fechar durante a animação não pede outro resgate', async () => {
      mockMotion(false);
      const onClose = jest.fn();
      claimDeliveryLoyaltyReward.mockResolvedValue({ data: reward });
      renderXp({ program: drawProgram, onClose });
      fireEvent.click(await openButton());
      await screen.findByRole('button', { name: 'Pular animação' });
      fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
      expect(onClose).toHaveBeenCalled();
      expect(claimDeliveryLoyaltyReward).toHaveBeenCalledTimes(1);
    });

    it('som desligado por padrão; a preferência fica salva', async () => {
      mockMotion(false);
      renderXp({ program: drawProgram });
      const toggle = await screen.findByRole('button', { name: 'Ligar som' });
      expect(toggle).toHaveAttribute('aria-pressed', 'false');
      fireEvent.click(toggle);
      expect(screen.getByRole('button', { name: 'Desligar som' })).toHaveAttribute('aria-pressed', 'true');
      expect(window.localStorage.getItem('weper.loyalty.sound')).toBe('on');
    });
  });
});
