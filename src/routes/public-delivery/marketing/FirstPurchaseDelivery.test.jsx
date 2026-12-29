import { fireEvent, render, screen } from '@testing-library/react';
import FirstPurchaseCartSection from './FirstPurchaseCartSection';
import FirstPurchaseModal from './FirstPurchaseModal';
import { trackFirstPurchaseEvent } from '../../../services/firstPurchaseService';

jest.mock('../../../services/firstPurchaseService', () => ({
  trackFirstPurchaseEvent: jest.fn(() => Promise.resolve()),
}));

const offer = {
  active: true, rewardType: 'PERCENTAGE_DISCOUNT', discountPercentage: 10, maximumDiscountAmount: 15, minimumOrderAmount: 30,
  automaticApplication: true, showModal: true, showBanner: true, productImages: [],
};
const fp = (overrides = {}) => ({ offer, active: true, potentiallyEligible: true, ...overrides });

describe('Modal de boas-vindas', () => {
  beforeEach(() => window.sessionStorage.clear());

  it('abre uma vez por sessão e registra a visualização', () => {
    const { unmount } = render(<FirstPurchaseModal slug="loja" firstPurchase={fp()} loggedIn={false} onLogin={jest.fn()} />);
    expect(screen.getByText('10% OFF')).toBeInTheDocument();
    expect(screen.getByText(/Informe seu WhatsApp para confirmar seu benefício/)).toBeInTheDocument();
    expect(trackFirstPurchaseEvent).toHaveBeenCalledWith('loja', 'VIEW');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar para o cardápio' }));
    unmount();
    render(<FirstPurchaseModal slug="loja" firstPurchase={fp()} loggedIn={false} />);
    expect(screen.queryByText('10% OFF')).not.toBeInTheDocument();
  });

  it('não abre para quem já não é elegível, nem com campanha inativa', () => {
    render(<FirstPurchaseModal slug="loja" firstPurchase={fp({ potentiallyEligible: false })} loggedIn />);
    expect(screen.queryByText('10% OFF')).not.toBeInTheDocument();
    render(<FirstPurchaseModal slug="loja2" firstPurchase={fp({ offer: { ...offer, active: false }, active: false })} loggedIn />);
    expect(screen.queryByText('10% OFF')).not.toBeInTheDocument();
  });

  it('Quero meu desconto registra interesse e leva ao login quando visitante', () => {
    const onLogin = jest.fn();
    render(<FirstPurchaseModal slug="loja3" firstPurchase={fp()} loggedIn={false} onLogin={onLogin} />);
    fireEvent.click(screen.getByRole('button', { name: 'Quero meu desconto' }));
    expect(trackFirstPurchaseEvent).toHaveBeenCalledWith('loja3', 'CTA_CLICK');
    expect(onLogin).toHaveBeenCalled();
  });
});

describe('Primeira compra no carrinho', () => {
  it('abaixo do mínimo mostra quanto falta e a barra', () => {
    render(<FirstPurchaseCartSection firstPurchase={fp()} loggedIn preview={{ outcome: 'BELOW_MINIMUM', missingAmount: 8, progressPercent: 73, eligible: true }} />);
    expect(screen.getByText('Seu desconto está quase liberado!')).toBeInTheDocument();
    expect(screen.getByText(/Adicione mais R\$\s?8,00 ao seu pedido para ganhar 10% de desconto/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '73');
  });

  it('pedido elegível mostra o desconto calculado pelo backend', () => {
    render(<FirstPurchaseCartSection firstPurchase={fp()} loggedIn preview={{ outcome: 'APPLIED', applied: true, eligible: true, discount: 4.5, deliveryDiscount: 0, savings: 4.5 }} />);
    expect(screen.getByText('Desconto de boas-vindas aplicado!')).toBeInTheDocument();
    expect(screen.getByText(/Desconto primeira compra: − R\$\s?4,50/)).toBeInTheDocument();
    expect(screen.getByText(/Você está economizando R\$\s?4,50 neste pedido!/)).toBeInTheDocument();
  });

  it('modo manual pede confirmação e avisa sobre perder a elegibilidade', () => {
    const onToggle = jest.fn();
    render(<FirstPurchaseCartSection firstPurchase={fp({ offer: { ...offer, automaticApplication: false } })} loggedIn manualApplied={false} onToggleManual={onToggle}
      preview={{ outcome: 'APPLIED', applied: true, eligible: true, discount: 4.5, savings: 4.5 }} />);
    expect(screen.getByText(/deixa de ser elegível/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar benefício de primeira compra' }));
    expect(onToggle).toHaveBeenCalledWith(true);
  });

  it('visitante vê o benefício como condicionado ao login, nunca como garantido', () => {
    render(<FirstPurchaseCartSection firstPurchase={fp()} loggedIn={false} onLogin={jest.fn()} preview={null} />);
    expect(screen.getByText(/Informe seu WhatsApp para confirmar seu benefício/)).toBeInTheDocument();
    expect(screen.queryByText(/aplicado/)).not.toBeInTheDocument();
  });

  it('cliente que perdeu a elegibilidade não vê nada', () => {
    const { container } = render(<FirstPurchaseCartSection firstPurchase={fp({ potentiallyEligible: false })} loggedIn preview={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
