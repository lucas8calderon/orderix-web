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
    render(<LoyaltyCard storeName="Loja A" program={program} stamps={1} />);
    expect(screen.getByRole('region', { name: /Loja A/ }).style.getPropertyValue('--loyalty-primary')).toBe('#FACC15');
  });

  it('é claro por padrão e segue a cor de fundo escolhida, com texto legível', () => {
    render(<LoyaltyCard storeName="Padrão" program={{ ...program, primaryColor: null }} stamps={1} />);
    expect(screen.getByRole('region', { name: /Padrão/ })).not.toHaveAttribute('style');
    render(<LoyaltyCard storeName="Escuro" program={{ ...program, cardBackgroundColor: '#111827' }} stamps={1} />);
    const dark = screen.getByRole('region', { name: /Escuro/ }).style;
    expect(dark.getPropertyValue('--loyalty-surface')).toBe('#111827');
    expect(dark.getPropertyValue('--loyalty-text')).toBe('#f5f6f8');
    render(<LoyaltyCard storeName="Creme" program={{ ...program, cardBackgroundColor: '#FFF7E6' }} stamps={1} />);
    expect(screen.getByRole('region', { name: /Creme/ }).style.getPropertyValue('--loyalty-text')).toBe('#111827');
  });
});
