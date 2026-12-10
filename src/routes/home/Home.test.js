import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import axios from 'axios';
import Home from './Home';
import { openWhatsApp } from './landingAssets';
import { PRICING_TIERS, formatPrice } from '../../config/pricingTiers';
import { FEATURE_PAGES } from './features/featurePages';

jest.mock('axios', () => ({
  post: jest.fn(),
  get: jest.fn(),
}));

jest.mock('./landingAssets', () => ({
  openWhatsApp: jest.fn(),
  WHATSAPP_DISPLAY: '+55 11 92457-0853',
  LANDING_IMAGES: {
    desktop: {
      src: 'desktop-pdv.webp',
      alt: 'Estação desktop Weper com monitor, teclado, mouse e impressora térmica',
      width: 1600,
      height: 1066,
    },
  },
}));
const setup = () => render(<MemoryRouter><Home /></MemoryRouter>);

test('selected price and contact context follow the central pricing configuration', () => {
  setup();
  const tier = PRICING_TIERS[PRICING_TIERS.length - 1];
  fireEvent.change(screen.getByLabelText('Qual é o faturamento mensal do seu estabelecimento?'), { target: { value: tier.id } });
  expect(document.querySelector('.wp-price-value')).toHaveTextContent(formatPrice(tier.monthlyPrice).replace(/\s/g, ' '));
  fireEvent.click(screen.getByRole('button', { name: 'Assinar esta faixa' }));
  const dialog = screen.getByRole('dialog', { name: 'Você está a um passo de começar!' });
  expect(dialog.textContent.replace(/\s/g, ' ')).toContain(tier.label.replace(/\s/g, ' '));
  expect(dialog.textContent.replace(/\s/g, ' ')).toContain(formatPrice(tier.monthlyPrice).replace(/\s/g, ' '));
  expect(within(dialog).getByRole('button', { name: 'Continuar' })).toBeDisabled();
  expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument();
  expect(dialog).not.toHaveTextContent('Autorizo');
  const planSelect = within(dialog).getByLabelText('Qual é o faturamento mensal do seu estabelecimento?');
  expect(planSelect).toHaveValue(tier.code);
  fireEvent.change(planSelect, { target: { value: PRICING_TIERS[0].code } });
  expect(dialog).toHaveTextContent('Até R$ 3 mil');
  expect(dialog).toHaveTextContent('Inicial');
  expect(within(dialog).queryByRole('radio')).not.toBeInTheDocument();
  expect(openWhatsApp).not.toHaveBeenCalled();
});

test('hero explains the system and sends pricing and demo in place', () => {
  setup();
  expect(screen.getByRole('heading', { level: 1, name: 'Seu estabelecimento precisa da Weper.' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ver a mensalidade' })).toHaveAttribute('href', '#plans');
  expect(screen.getByRole('link', { name: 'Ver o cardápio que o cliente usa' })).toHaveAttribute('href', '#demo');
  expect(screen.getByText(/Não cobra comissão por pedido/)).toBeInTheDocument();
  expect(screen.getByRole('img', { name: /Estação desktop Weper/ })).toBeInTheDocument();
  expect(document.title).toBe('Weper | Sistema para salão, delivery e cozinha');
});

test('other contact points stay on WhatsApp', () => {
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Falar com a Weper pelo WhatsApp' }));
  fireEvent.click(screen.getByRole('button', { name: 'Fale com a equipe' }));
  fireEvent.click(screen.getByRole('button', { name: 'Falar com a equipe' }));
  expect(openWhatsApp).toHaveBeenCalled();
  expect(screen.getByRole('link', { name: 'Contratar' })).toHaveAttribute('href', '#plans');
  expect(screen.queryByRole('link', { name: 'Quero começar' })).not.toBeInTheDocument();
  expect(screen.queryByText('Começar é uma conversa.')).not.toBeInTheDocument();
});

test('solution tabs support keyboard navigation and update their accessible panel', () => {
  setup();
  fireEvent.keyDown(screen.getByRole('tab', { name: 'Atendimento' }), { key: 'End' });
  expect(screen.getByRole('tab', { name: 'Gestão' })).toHaveFocus();
  expect(screen.getByRole('tabpanel', { name: 'Gestão' })).toHaveTextContent('Faturamento, pedidos e ticket médio');
  fireEvent.keyDown(screen.getByRole('tab', { name: 'Gestão' }), { key: 'ArrowRight' });
  expect(screen.getByRole('tab', { name: 'Atendimento' })).toHaveAttribute('aria-selected', 'true');
});

test('features section shows the product by module and the menu reaches it', () => {
  setup();
  expect(screen.getByRole('link', { name: 'Funcionalidades' })).toHaveAttribute('href', '#funcionalidades');
  const section = document.getElementById('funcionalidades');
  expect(within(section).getByRole('heading', { level: 2, name: /Tudo o que seu estabelecimento precisa/ })).toBeInTheDocument();
  expect(within(section).getAllByRole('heading', { level: 3 }).map(heading => heading.textContent)).toEqual([
    'Do pedido à cozinha, tudo conectado.',
    'Seu delivery. Sua marca. Seus clientes.',
    'Mais agilidade no atendimento, menos confusão na operação.',
    'Entenda seus números e controle o que sai da loja.',
    'O pedido sai da mesa direto para a cozinha.',
  ]);
  const hrefs = [...section.querySelectorAll('a')].map(link => link.getAttribute('href'));
  FEATURE_PAGES.forEach(page => expect(hrefs).toContain(page.path));
  expect(hrefs).toContain('/demo/weper-burger');
  expect(within(section).getByRole('link', { name: 'Quero meu delivery próprio' })).toHaveAttribute('href', '#plans');
});

test('features section shows one real screen per device and switches on request', () => {
  setup();
  const section = document.getElementById('funcionalidades');
  expect(within(section).getByRole('img', { name: /PDV do balcão/ })).toBeInTheDocument();
  fireEvent.click(within(section).getByRole('button', { name: 'Estoque' }));
  expect(within(section).getByRole('button', { name: 'Estoque' })).toHaveAttribute('aria-pressed', 'true');
  expect(within(section).getByRole('img', { name: /Estoque: saldo de cada produto/ })).toBeInTheDocument();
  fireEvent.click(within(section).getByRole('button', { name: /O pedido chega à cozinha/ }));
  expect(within(section).getByRole('button', { name: /O pedido chega à cozinha/ })).toHaveAttribute('aria-current', 'step');
  expect(within(section).getByRole('img', { name: /aparece na coluna Novo/ })).toBeInTheDocument();
});

test('sales channels tab and footer link to the delivery page', () => {
  setup();
  fireEvent.click(screen.getByRole('tab', { name: 'Canais de venda' }));
  expect(screen.getByRole('link', { name: 'Ver o delivery sem comissão' })).toHaveAttribute('href', '/delivery-sem-comissao');
  expect(screen.getByRole('link', { name: 'Delivery sem comissão' })).toHaveAttribute('href', '/delivery-sem-comissao');
  fireEvent.click(screen.getByRole('tab', { name: 'Atendimento' }));
  expect(screen.getByRole('link', { name: 'Ver o app do garçom' })).toHaveAttribute('href', '/app-garcom');
  fireEvent.click(screen.getByRole('tab', { name: 'Cozinha' }));
  expect(screen.getByRole('link', { name: 'Ver o painel da cozinha' })).toHaveAttribute('href', '/cozinha-kds');
  expect(screen.getByRole('link', { name: 'Controle de estoque' })).toHaveAttribute('href', '/controle-de-estoque');
});

test('public pricing table shows the amount without the internal plan code', () => {
  setup();
  fireEvent.click(screen.getByText(/Ver os quatro planos/i));
  const details = screen.getByText(/Ver os quatro planos/i).closest('details');
  const table = within(details).getByRole('table', { name: 'Mensalidade por volume processado' });
  expect(table).toHaveTextContent('Inicial');
  expect(table).toHaveTextContent('Pequenos estabelecimentos');
  expect(table).toHaveTextContent('Até R$ 3 mil');
  expect(table).toHaveTextContent('R$ 39,90');
  expect(table).toHaveTextContent('Acima de R$ 30 mil');
  expect(table).toHaveTextContent('R$ 199,90');
  expect(details).toHaveTextContent('suporte 24h');
  expect(details).toHaveTextContent('nenhuma comissão por pedido');
  expect(table).not.toHaveTextContent('R$ 249,90');
  expect(table).not.toHaveTextContent('R$ 149,90');
  expect(table).not.toHaveTextContent('Crescimento');
  expect(table).not.toHaveTextContent('Plano I');
  expect(table).not.toHaveTextContent('Plano V');
});

test('institutional navigation links to the partners page', () => {
  setup();
  const links = screen.getAllByRole('link', { name: 'Parceiros' });
  expect(links.length).toBeGreaterThan(0);
  links.forEach((link) => expect(link).toHaveAttribute('href', '/parceiros'));
});

test('Escape closes the navigation and restores focus', () => {
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }));
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.getByRole('button', { name: 'Abrir menu' })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('button', { name: 'Abrir menu' })).toHaveFocus();
});

test('captura ?ref= do link de parceiro em sessionStorage no mount', () => {
  window.sessionStorage.clear();
  render(<MemoryRouter initialEntries={['/?ref=Parc-01']}><Home /></MemoryRouter>);
  expect(window.sessionStorage.getItem('weper.partnerRef')).toBe('PARC-01');
  window.sessionStorage.clear();
});

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>;
}

test('visita com ?ref=E3FUVE chega em /contratar com esse código, sem trocar o lead', async () => {
  window.sessionStorage.clear();
  document.cookie = 'weper_partner_ref=3Z2D853K; Path=/';
  window.sessionStorage.setItem('weper.partnerRef', '3Z2D853K');
  axios.post.mockResolvedValue({
    data: {
      leadToken: '06c21c5b-1544-4b93-a78c-9da9cd81e7c3',
      planCode: 'PLAN_06',
      created: true,
    },
  });
  render(
    <MemoryRouter initialEntries={['/?ref=E3FUVE']}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/contratar" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText('Qual é o faturamento mensal do seu estabelecimento?'), { target: { value: 'tier-4' } });
  fireEvent.click(screen.getByRole('button', { name: 'Assinar esta faixa' }));
  const dialog = screen.getByRole('dialog', { name: 'Você está a um passo de começar!' });
  fireEvent.change(within(dialog).getByLabelText('Nome completo'), { target: { value: 'Lucas Calderon' } });
  fireEvent.change(within(dialog).getByLabelText('WhatsApp'), { target: { value: '11977844172' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Continuar' }));
  const location = await screen.findByTestId('location');
  expect(location).toHaveTextContent('/contratar?plan=PLAN_06&lead=06c21c5b-1544-4b93-a78c-9da9cd81e7c3&ref=E3FUVE');
  expect(window.sessionStorage.getItem('weper.partnerRef')).toBe('E3FUVE');
  await waitFor(() => expect(axios.post).toHaveBeenCalledWith(
    '/api/public/billing/leads',
    expect.objectContaining({ planCode: 'PLAN_06', name: 'Lucas Calderon' }),
    expect.any(Object),
  ));
  window.sessionStorage.clear();
});
