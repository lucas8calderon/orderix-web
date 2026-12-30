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
}));
const setup = () => render(<MemoryRouter><Home /></MemoryRouter>);

const choosePlan = (tier) => fireEvent.click(screen.getAllByRole('radio').find((radio) => radio.value === tier.code));

test('a comanda e a captura de contato seguem o plano escolhido no catálogo', () => {
  setup();
  const tier = PRICING_TIERS[PRICING_TIERS.length - 1];
  choosePlan(tier);
  expect(screen.getByTestId('plan-price')).toHaveTextContent(formatPrice(tier.monthlyPrice).replace(/\s/g, ' '));
  const cta = screen.getByRole('button', { name: `Contratar o plano ${tier.name}` });
  cta.focus();
  fireEvent.click(cta);
  const dialog = screen.getByRole('dialog', { name: 'Com quem falamos sobre a contratação?' });
  expect(dialog).toHaveTextContent(`Plano ${tier.name}`);
  expect(dialog).toHaveTextContent(formatPrice(tier.monthlyPrice).replace(/\s/g, ' '));
  expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument();
  expect(within(dialog).getByLabelText('Nome completo')).toHaveFocus();

  fireEvent.click(within(dialog).getByRole('button', { name: 'Continuar a contratação' }));
  expect(within(dialog).getByLabelText('Nome completo')).toHaveAttribute('aria-invalid', 'true');
  expect(within(dialog).getByLabelText('WhatsApp')).toHaveAttribute('aria-invalid', 'true');
  expect(axios.post).not.toHaveBeenCalled();

  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(cta).toHaveFocus();
  expect(openWhatsApp).not.toHaveBeenCalled();
});

test('a abertura diz o que é a Weper, quanto custa e mostra telas reais', () => {
  setup();
  expect(screen.getByRole('heading', { level: 1, name: 'O pedido sai da mesa, chega à cozinha e fecha no caixa' })).toBeInTheDocument();
  screen.getAllByRole('link', { name: 'Ver planos e preços' }).forEach((link) => expect(link).toHaveAttribute('href', '#plans'));
  expect(screen.getByRole('link', { name: 'Testar um cardápio' })).toHaveAttribute('href', '#demo');
  expect(screen.getByText(/^A partir de/)).toHaveTextContent('A partir de R$ 39,90 por mês, sem comissão por pedido.');
  expect(screen.getByRole('img', { name: /Tela do caixa da Weper/ })).toBeInTheDocument();
  expect(document.title).toBe('Weper | Sistema para salão, delivery e cozinha');
});

test('o Weper Connect tem seção própria, com o preço que vem do servidor e atalho em Funcionalidades', async () => {
  axios.get.mockImplementation((url) => Promise.resolve({
    data: url === '/api/public/billing/addons' ? [{ code: 'WEPER_CONNECT', monthlyPrice: 21.5 }] : null,
  }));
  setup();
  const section = screen.getByRole('region', { name: 'Seu WhatsApp responde enquanto você cozinha' });
  expect(await within(section).findByText('R$ 21,50/mês')).toBeInTheDocument();
  expect(await within(section).findAllByRole('img', { name: /Exemplo de conversa no WhatsApp/ })).toHaveLength(2);
  expect(await within(section).findByRole('img', { name: /Exemplo da tela de Cozinha/ })).toBeInTheDocument();
  expect(section).not.toHaveTextContent(/7, 14 e 30 dias|promoção/);
  expect(section).toHaveTextContent('conforme a liberação da própria plataforma');
  screen.getAllByRole('link', { name: /Weper Connect/ }).forEach((link) => expect(link).toHaveAttribute('href', '#connect'));
  axios.get.mockReset();
});

test('sem a venda aberta, a seção do Weper Connect não mostra preço', () => {
  setup();
  const section = document.getElementById('connect');
  expect(section).not.toHaveTextContent('/mês');
  expect(within(section).getByRole('link', { name: 'Ver planos e preços' })).toHaveAttribute('href', '#plans');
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

test('cada link do menu leva a uma seção que existe', () => {
  setup();
  const nav = screen.getByRole('navigation', { name: 'Navegação principal' });
  const anchors = within(nav).getAllByRole('link').map((link) => link.getAttribute('href')).filter((href) => href.startsWith('#'));
  expect(anchors).toEqual(['#solucoes', '#funcionalidades', '#demo', '#plans', '#faq']);
  anchors.forEach((href) => expect(document.getElementById(href.slice(1))).toBeInTheDocument());
});

test('a home leva a todas as páginas de funcionalidade e às lojas de demonstração', () => {
  setup();
  const hrefs = within(screen.getByRole('main')).getAllByRole('link').map((link) => link.getAttribute('href'));
  FEATURE_PAGES.forEach((page) => expect(hrefs).toContain(page.path));
  ['weper-burger', 'weper-pizza', 'weper-pastel'].forEach((slug) => expect(hrefs).toContain(`/demo/${slug}`));
});

test('o delivery aparece no menu e em destaque nas funcionalidades', () => {
  setup();
  const nav = screen.getByRole('navigation', { name: 'Navegação principal' });
  expect(within(nav).getByRole('link', { name: 'Delivery' })).toHaveAttribute('href', '/delivery-sem-comissao');
  const highlight = screen.getByRole('article', { name: 'Delivery próprio, sem comissão por pedido' });
  expect(within(highlight).getByRole('link', { name: 'Conhecer o delivery' })).toHaveAttribute('href', '/delivery-sem-comissao');
});

test('o caminho do pedido troca as telas só quando a pessoa escolhe o passo', () => {
  setup();
  const flow = document.getElementById('solucoes');
  expect(within(flow).getByRole('button', { name: /O cliente pede pelo celular/ })).toHaveAttribute('aria-current', 'step');
  fireEvent.click(within(flow).getByRole('button', { name: /O pedido chega à cozinha/ }));
  expect(within(flow).getByRole('button', { name: /O pedido chega à cozinha/ })).toHaveAttribute('aria-current', 'step');
  expect(within(flow).getByRole('img', { name: /aparece na coluna Novo/ })).toBeInTheDocument();
});

test('cada área mostra uma tela real por vez', () => {
  setup();
  const management = screen.getByRole('article', { name: 'Na gestão: vendas e estoque' });
  expect(within(management).getAllByRole('img')).toHaveLength(1);
  fireEvent.click(within(management).getByRole('button', { name: 'Estoque' }));
  expect(within(management).getByRole('button', { name: 'Estoque' })).toHaveAttribute('aria-pressed', 'true');
  expect(within(management).getByRole('img', { name: /Estoque: saldo de cada produto/ })).toBeInTheDocument();
});

test('os três planos ficam visíveis, com valor e faixa, sem o código interno', () => {
  setup();
  const plans = screen.getByRole('group', { name: 'Quanto o seu estabelecimento fatura por mês?' });
  expect(within(plans).getAllByRole('radio')).toHaveLength(3);
  ['Inicial', 'Essencial', 'Profissional', 'R$ 39,90', 'R$ 69,90', 'R$ 129,90', 'Até R$ 4 mil', 'Acima de R$ 15 mil']
    .forEach((text) => expect(plans).toHaveTextContent(text));
  expect(plans).not.toHaveTextContent(/PLAN_|Mais vendido|Recomendado/);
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
      planCode: 'PLAN_04',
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
  const tier = PRICING_TIERS.find((item) => item.id === 'tier-3');
  choosePlan(tier);
  fireEvent.click(screen.getByRole('button', { name: `Contratar o plano ${tier.name}` }));
  const dialog = screen.getByRole('dialog', { name: 'Com quem falamos sobre a contratação?' });
  fireEvent.change(within(dialog).getByLabelText('Nome completo'), { target: { value: 'Lucas Calderon' } });
  fireEvent.change(within(dialog).getByLabelText('WhatsApp'), { target: { value: '11977844172' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Continuar a contratação' }));
  const location = await screen.findByTestId('location');
  expect(location).toHaveTextContent('/contratar?plan=PLAN_04&lead=06c21c5b-1544-4b93-a78c-9da9cd81e7c3&ref=E3FUVE');
  expect(window.sessionStorage.getItem('weper.partnerRef')).toBe('E3FUVE');
  await waitFor(() => expect(axios.post).toHaveBeenCalledWith(
    '/api/public/billing/leads',
    expect.objectContaining({ planCode: 'PLAN_04', name: 'Lucas Calderon' }),
    expect.any(Object),
  ));
  window.sessionStorage.clear();
});
