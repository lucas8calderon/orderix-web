import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import LoyaltyRewardExperience, { COUNTDOWN_SECONDS, expectationMessage } from './LoyaltyRewardExperience';
import { landingRotation } from './LoyaltyRoulette';
import { claimDeliveryLoyaltyReward, getDeliveryLoyaltyEligibleProducts, newClaimKey } from '../../../services/loyaltyService';

jest.mock('../../../services/loyaltyService', () => ({
  getDeliveryLoyaltyEligibleProducts: jest.fn(),
  claimDeliveryLoyaltyReward: jest.fn(),
  newClaimKey: jest.fn(() => 'claim-key-0001'),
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
    getDeliveryLoyaltyEligibleProducts.mockResolvedValue({ data: products });
    let n = 0;
    newClaimKey.mockImplementation(() => { n += 1; return n === 1 ? 'claim-key-0001' : `claim-key-000${n}`; });
  });

  it('mensagens de expectativa por fase', () => {
    expect(expectationMessage(10)).toBe('Preparando seu presente...');
    expect(expectationMessage(6)).toBe('Seu brinde está chegando!');
    expect(expectationMessage(2)).toBe('Quase lá...');
  });

  it('produto indisponível não pode ser escolhido e o botão exige escolha', async () => {
    mockMotion(false);
    renderXp();
    expect(await screen.findByRole('radio', { name: /Porção de batata frita/ })).toBeEnabled();
    expect(screen.getByRole('radio', { name: /Refrigerante/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Revelar meu brinde/ })).toBeDisabled();
  });

  it('registra o brinde no backend antes e revela só após a contagem de 10 segundos', async () => {
    mockMotion(false);
    jest.useFakeTimers();
    claimDeliveryLoyaltyReward.mockResolvedValue({ data: reward });
    renderXp();
    fireEvent.click(await screen.findByRole('radio', { name: /Porção de batata frita/ }));
    fireEvent.click(screen.getByRole('button', { name: /Revelar meu brinde/ }));
    await waitFor(() => expect(claimDeliveryLoyaltyReward).toHaveBeenCalledWith('minions', { productId: 100, claimKey: 'claim-key-0001' }));
    expect(screen.getByText(String(COUNTDOWN_SECONDS))).toBeInTheDocument();
    expect(screen.queryByText('Recompensa desbloqueada')).not.toBeInTheDocument();
    for (let i = 0; i < COUNTDOWN_SECONDS; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await act(async () => { jest.advanceTimersByTime(1000); });
    }
    expect(await screen.findByText('Recompensa desbloqueada')).toBeInTheDocument();
    expect(screen.getByText('100% GRÁTIS')).toBeInTheDocument();
    expect(screen.getByText('Brinde salvo na sua conta')).toBeInTheDocument();
    jest.useRealTimers();
  });

  it('pular animação mostra o resultado oficial', async () => {
    mockMotion(false);
    claimDeliveryLoyaltyReward.mockResolvedValue({ data: reward });
    renderXp();
    fireEvent.click(await screen.findByRole('radio', { name: /Porção de batata frita/ }));
    fireEvent.click(screen.getByRole('button', { name: /Revelar meu brinde/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Pular animação' }));
    expect(await screen.findByText('Recompensa desbloqueada')).toBeInTheDocument();
  });

  it('com movimento reduzido vai direto ao resultado, sem contagem', async () => {
    mockMotion(true);
    claimDeliveryLoyaltyReward.mockResolvedValue({ data: reward });
    renderXp();
    fireEvent.click(await screen.findByRole('radio', { name: /Porção de batata frita/ }));
    fireEvent.click(screen.getByRole('button', { name: /Revelar meu brinde/ }));
    expect(await screen.findByText('Recompensa desbloqueada')).toBeInTheDocument();
    expect(screen.queryByText('Pular animação')).not.toBeInTheDocument();
  });

  it('queda de rede reaproveita a mesma chave: tentar de novo não gera outro brinde', async () => {
    mockMotion(true);
    claimDeliveryLoyaltyReward
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce({ data: reward });
    renderXp();
    fireEvent.click(await screen.findByRole('radio', { name: /Porção de batata frita/ }));
    fireEvent.click(screen.getByRole('button', { name: /Revelar meu brinde/ }));
    expect(await screen.findByText(/Não foi possível registrar seu brinde/)).toBeInTheDocument();
    await screen.findByRole('button', { name: /Revelar meu brinde/ });
    fireEvent.click(screen.getByRole('button', { name: /Revelar meu brinde/ }));
    await waitFor(() => expect(claimDeliveryLoyaltyReward).toHaveBeenCalledTimes(2));
    const keys = claimDeliveryLoyaltyReward.mock.calls.map((call) => call[1].claimKey);
    expect(new Set(keys).size).toBe(1);
  });

  it('erro do backend (ex.: selos insuficientes) volta para a escolha sem revelar nada', async () => {
    mockMotion(false);
    claimDeliveryLoyaltyReward.mockRejectedValue({ response: { data: { message: 'Você ainda não tem selos suficientes para recuperar um brinde.' } } });
    renderXp();
    fireEvent.click(await screen.findByRole('radio', { name: /Porção de batata frita/ }));
    fireEvent.click(screen.getByRole('button', { name: /Revelar meu brinde/ }));
    expect(await screen.findByText(/selos suficientes/)).toBeInTheDocument();
    expect(screen.queryByText('Recompensa desbloqueada')).not.toBeInTheDocument();
  });

  describe('modo roleta', () => {
    const drawProgram = { name: 'Clube de Fidelidade', rewardMode: 'RANDOM_DRAW' };
    const spinButton = async () => {
      const button = await screen.findByRole('button', { name: /Girar a roleta/ });
      await waitFor(() => expect(button).toBeEnabled());
      return button;
    };

    it('abre a roleta direto, sem tela de escolha, só com produtos disponíveis', async () => {
      mockMotion(false);
      renderXp({ program: drawProgram });
      expect(await spinButton()).toBeEnabled();
      expect(screen.queryByRole('radio')).not.toBeInTheDocument();
      expect(screen.getByRole('img', { name: 'Roleta com 1 brinde' })).toBeInTheDocument();
    });

    it('o sorteio é do backend: envia sem produto e mostra o brinde sorteado', async () => {
      mockMotion(true);
      claimDeliveryLoyaltyReward.mockResolvedValue({ data: reward });
      renderXp({ program: drawProgram });
      fireEvent.click(await spinButton());
      await waitFor(() => expect(claimDeliveryLoyaltyReward).toHaveBeenCalledWith('minions', { productId: null, claimKey: 'claim-key-0001' }));
      expect(await screen.findByText('Recompensa desbloqueada')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Porção de batata frita' })).toBeInTheDocument();
    });

    it('com animação, gira com contagem e permite pular', async () => {
      mockMotion(false);
      claimDeliveryLoyaltyReward.mockResolvedValue({ data: reward });
      renderXp({ program: drawProgram });
      fireEvent.click(await spinButton());
      fireEvent.click(await screen.findByRole('button', { name: 'Pular animação' }));
      expect(await screen.findByText('Recompensa desbloqueada')).toBeInTheDocument();
    });

    it('a roleta para no centro da fatia sorteada, debaixo do ponteiro', () => {
      expect(landingRotation(0, 4, 6) % 360).toBe(315);
      expect(landingRotation(2, 4, 6) % 360).toBe(135);
      expect(landingRotation(0, 1, 6)).toBe(6 * 360 + 180);
    });
  });
});
