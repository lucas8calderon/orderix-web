import { fireEvent, render, screen } from '@testing-library/react';
import LoyaltyCard from './LoyaltyCard';

const program = { name: 'Clube de Fidelidade', requiredStamps: 10, stampIcon: 'BURGER', primaryColor: '#FACC15' };

describe('LoyaltyCard', () => {
  it('mostra selos conquistados e bloqueados e trava o botão antes da meta', () => {
    const onClaim = jest.fn();
    render(<LoyaltyCard storeName="Minions" program={program} stamps={7} onClaim={onClaim} />);
    expect(screen.getAllByLabelText(/conquistado$/)).toHaveLength(7);
    expect(screen.getAllByLabelText(/bloqueado$/)).toHaveLength(3);
    expect(screen.getByText('7 de 10 selos conquistados')).toBeInTheDocument();
    expect(screen.getByText('70%')).toBeInTheDocument();
    const button = screen.getByRole('button', { name: /Recuperar brinde · Faltam 3 selos/ });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onClaim).not.toHaveBeenCalled();
  });

  it('libera o brinde com a meta completa', () => {
    const onClaim = jest.fn();
    render(<LoyaltyCard storeName="Minions" program={program} stamps={12} onClaim={onClaim} />);
    expect(screen.getAllByLabelText(/conquistado$/)).toHaveLength(10);
    expect(screen.getByText('Parabéns! Você desbloqueou uma recompensa!')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Recuperar brinde' }));
    expect(onClaim).toHaveBeenCalledTimes(1);
  });

  it('adapta a quantidade de selos à meta do programa', () => {
    render(<LoyaltyCard program={{ ...program, requiredStamps: 5 }} stamps={0} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByText('Seu próximo pedido pode ser o começo de uma recompensa!')).toBeInTheDocument();
  });

  it('usa a cor da campanha sem cor fixa no código', () => {
    const { container } = render(<LoyaltyCard program={program} stamps={1} />);
    const card = container.querySelector('.loyalty-card');
    expect(card.style.getPropertyValue('--loyalty-primary')).toBe('#FACC15');
    const { container: other } = render(<LoyaltyCard program={{ ...program, primaryColor: null }} stamps={1} />);
    expect(other.querySelector('.loyalty-card').getAttribute('style')).toBeNull();
  });
});
