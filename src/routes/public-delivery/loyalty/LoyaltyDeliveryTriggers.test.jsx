import { fireEvent, render, screen } from '@testing-library/react';
import LoyaltyMenuBanner from './LoyaltyMenuBanner';
import LoyaltyCartSection from './LoyaltyCartSection';

const program = { enabled: true, name: 'Clube de Fidelidade', requiredStamps: 10, minimumOrderAmount: 0, minimumRedemptionAmount: 30 };
const reward = { id: 9, status: 'AVAILABLE', usable: true, productName: 'Porção de batata frita', originalPrice: 12, daysToExpire: 3 };

describe('Banner do cardápio', () => {
  it('programa desativado sem brinde não mostra banner de aquisição', () => {
    const { container } = render(<LoyaltyMenuBanner program={{ ...program, enabled: false }} progress={{ availableStamps: 4, rewards: [] }} loggedIn />);
    expect(container).toBeEmptyDOMElement();
  });

  it('desativado mas com brinde conquistado ainda avisa o cliente', () => {
    render(<LoyaltyMenuBanner program={{ ...program, enabled: false }} progress={{ availableStamps: 0, requiredStamps: 10, rewards: [reward] }} loggedIn onOpenCard={jest.fn()} />);
    expect(screen.getByText('Você tem um brinde esperando por você!')).toBeInTheDocument();
  });

  it('visitante vê convite discreto e abre o login existente', () => {
    const onLogin = jest.fn();
    render(<LoyaltyMenuBanner program={program} loggedIn={false} onLogin={onLogin} />);
    fireEvent.click(screen.getByRole('button', { name: /Compre, acumule selos e ganhe recompensas/ }));
    expect(onLogin).toHaveBeenCalled();
  });

  it('cliente perto da meta', () => {
    render(<LoyaltyMenuBanner program={program} progress={{ availableStamps: 8, requiredStamps: 10, rewards: [] }} loggedIn onOpenCard={jest.fn()} />);
    expect(screen.getByText('Você está perto de ganhar um brinde!')).toBeInTheDocument();
    expect(screen.getByText('8 de 10 selos conquistados')).toBeInTheDocument();
  });
});

describe('Brinde no carrinho', () => {
  it('oferece o brinde disponível e adiciona sem mexer nos itens pagos', () => {
    const onSelect = jest.fn();
    render(<LoyaltyCartSection program={program} progress={{ availableStamps: 2, rewards: [reward] }} paidSubtotal={40} loggedIn onSelect={onSelect} />);
    expect(screen.getByText('Você tem um brinde disponível!')).toBeInTheDocument();
    expect(screen.getByText('Seu brinde expira em 3 dias.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar brinde' }));
    expect(onSelect).toHaveBeenCalledWith(9);
  });

  it('brinde adicionado aparece como R$ 0,00, com remoção e aviso de mínimo', () => {
    const onSelect = jest.fn();
    render(<LoyaltyCartSection program={program} progress={{ availableStamps: 2, rewards: [reward] }} paidSubtotal={20} selectedRewardId={9} loggedIn onSelect={onSelect} />);
    expect(screen.getByText('Brinde de fidelidade')).toBeInTheDocument();
    expect(screen.getByText('R$ 0,00')).toBeInTheDocument();
    expect(screen.getByText(/Adicione mais R\$\s?10,00 em produtos para usar o brinde/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remover' }));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('último selo destaca o desbloqueio', () => {
    render(<LoyaltyCartSection program={program} progress={{ availableStamps: 9, rewards: [] }} paidSubtotal={20} loggedIn onSelect={jest.fn()} />);
    expect(screen.getByText('Finalize este pedido e desbloqueie seu próximo brinde!')).toBeInTheDocument();
  });
});
