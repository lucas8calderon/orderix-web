import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import axios from 'axios';
import { saveSession, clearSession, getToken } from '../../services/session';
import { WHATSAPP_NUMBER } from '../home/landingAssets';
import { PAY_RETURN_KEY } from './subscriptionBlockedModel';
import SubscriptionBlocked from './SubscriptionBlocked';

jest.mock('axios', () => ({ get: jest.fn() }));
jest.mock('../../services/apiConfig', () => ({}));

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/subscription-blocked']}>
      <Routes>
        <Route path="/subscription-blocked" element={<SubscriptionBlocked />} />
        <Route path="/login" element={<h1>Entrar</h1>} />
        <Route path="/app/dashboard" element={<h1>Painel</h1>} />
        <Route path="/app/configuracoes/empresa" element={<h1>Mensalidades</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

function mockReads({ me, subscription, invoices, failBilling = false }) {
  axios.get.mockImplementation((url) => {
    if (url === '/api/auth/me') return Promise.resolve({ data: me });
    if (failBilling) return Promise.reject({ response: { status: 503, data: {} } });
    if (url === '/api/billing/subscription') return Promise.resolve({ data: subscription });
    if (url === '/api/billing/subscription/invoices') return Promise.resolve({ data: invoices });
    return Promise.reject(new Error(`unexpected ${url}`));
  });
}

afterEach(() => {
  clearSession();
  sessionStorage.clear();
});

test('assinatura suspensa mostra a cobrança real e as ações permitidas ao administrador', async () => {
  saveSession('token', {
    role: 'STORE_ADMIN',
    storeId: 10,
    subscriptionActive: false,
    subscriptionStatus: 'BLOCKED',
  });
  mockReads({
    me: { subscriptionActive: false, subscriptionStatus: 'BLOCKED', role: 'STORE_ADMIN' },
    subscription: {
      plan: 'PLAN_01',
      price: 39.9,
      status: 'BLOCKED',
      billingType: 'PIX',
      expiresAt: '2026-11-22',
    },
    invoices: {
      billingMethod: 'PIX',
      gateway: 'MERCADO_PAGO',
      invoices: [{ id: 9, status: 'OPEN', amount: 29.9, dueDate: '2026-11-22' }],
    },
  });

  renderPage();

  expect(screen.getByRole('heading', { name: 'Sua assinatura está temporariamente suspensa' })).toBeInTheDocument();
  expect(screen.getByText(/histórico de vendas continuam preservados/i)).toBeInTheDocument();
  expect(screen.getByText('Do pedido ao resultado')).toBeInTheDocument();
  expect(await screen.findByText('R$ 29,90')).toBeInTheDocument();
  expect(screen.getByText('22/11/2026')).toBeInTheDocument();
  expect(screen.getByText(/Plano 1/)).toBeInTheDocument();
  expect(screen.getByText('Pagamento pendente · Pix')).toBeInTheDocument();
  expect(screen.queryByText('R$ 39,90')).not.toBeInTheDocument();

  expect(screen.getByRole('link', { name: /Regularizar mensalidade/ })).toHaveAttribute(
    'href',
    '/app/configuracoes/empresa#mensalidades',
  );
  expect(screen.getByRole('link', { name: 'Consultar minha loja' })).toHaveAttribute('href', '/app/dashboard');
  expect(screen.getByRole('link', { name: 'Concluir pedidos em andamento' })).toHaveAttribute('href', '/app/atendimento');

  fireEvent.click(screen.getByRole('link', { name: /Regularizar mensalidade/ }));
  expect(sessionStorage.getItem(PAY_RETURN_KEY)).toBe('1');
});

test('falha ao carregar a cobrança não esconde as ações', async () => {
  saveSession('token', {
    role: 'STORE_ADMIN',
    storeId: 10,
    subscriptionActive: false,
    subscriptionStatus: 'BLOCKED',
  });
  mockReads({
    me: { subscriptionActive: false, subscriptionStatus: 'BLOCKED', role: 'STORE_ADMIN' },
    failBilling: true,
  });

  renderPage();

  expect(await screen.findByText(/não foi possível carregar os dados da mensalidade/i)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Regularizar mensalidade/ })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Consultar minha loja' })).toBeInTheDocument();
});

test('pagamento ainda não confirmado pelo backend não libera o painel', async () => {
  saveSession('token', {
    role: 'STORE_ADMIN',
    storeId: 10,
    subscriptionActive: false,
    subscriptionStatus: 'BLOCKED',
  });
  sessionStorage.setItem(PAY_RETURN_KEY, '1');
  mockReads({
    me: { subscriptionActive: false, subscriptionStatus: 'BLOCKED', role: 'STORE_ADMIN' },
    subscription: { plan: 'PLAN_01', price: 39.9, status: 'BLOCKED', billingType: 'CREDIT_CARD' },
    invoices: { billingMethod: 'CREDIT_CARD', gateway: 'ASAAS', invoices: [] },
  });

  renderPage();

  expect(await screen.findByText(/ainda está em confirmação/i)).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: /reativada/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Painel' })).not.toBeInTheDocument();
  expect(await screen.findByText('Pagamento pendente · Cartão')).toBeInTheDocument();
});

test('reativação confirmada pelo backend atualiza a sessão e abre o painel', async () => {
  saveSession('token', {
    role: 'STORE_ADMIN',
    storeId: 10,
    subscriptionActive: false,
    subscriptionStatus: 'BLOCKED',
  });
  mockReads({
    me: { subscriptionActive: true, subscriptionStatus: 'ACTIVE', role: 'STORE_ADMIN', storeId: 10 },
  });

  renderPage();

  expect(await screen.findByRole('heading', { name: 'Sua assinatura foi reativada!' })).toBeInTheDocument();
  expect(screen.getByText(/ótimas vendas/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ir para o painel' }));
  expect(await screen.findByRole('heading', { name: 'Painel' })).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem('weper.user')).subscriptionActive).toBe(true);
});

test('assinatura pendente não oferece rotas operacionais', async () => {
  saveSession('token', {
    role: 'STORE_ADMIN',
    storeId: 10,
    subscriptionActive: false,
    subscriptionStatus: 'PENDING',
  });
  mockReads({
    me: { subscriptionActive: false, subscriptionStatus: 'PENDING', role: 'STORE_ADMIN' },
  });

  renderPage();

  expect(screen.getByRole('heading', { name: 'Assinatura indisponível' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Consultar minha loja' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Regularizar mensalidade/ })).not.toBeInTheDocument();
  await waitFor(() => expect(axios.get).toHaveBeenCalledWith('/api/auth/me'));
  expect(axios.get).not.toHaveBeenCalledWith('/api/billing/subscription');
});

test('cozinha conclui pedidos em andamento e não regulariza', async () => {
  saveSession('token', {
    role: 'KITCHEN',
    storeId: 10,
    subscriptionActive: false,
    subscriptionStatus: 'BLOCKED',
  });
  mockReads({
    me: { subscriptionActive: false, subscriptionStatus: 'BLOCKED', role: 'KITCHEN' },
  });

  renderPage();

  expect(screen.getByRole('link', { name: 'Consultar e concluir pedidos em andamento' })).toHaveAttribute('href', '/app/cozinha');
  expect(screen.getByText(/administrador da loja/i)).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Regularizar mensalidade/ })).not.toBeInTheDocument();
  await waitFor(() => expect(axios.get).toHaveBeenCalledWith('/api/auth/me'));
  expect(axios.get).not.toHaveBeenCalledWith('/api/billing/subscription/invoices');
});

test('suporte abre o WhatsApp oficial e sair encerra a sessão', async () => {
  saveSession('token', {
    role: 'STORE_ADMIN',
    storeId: 10,
    subscriptionActive: false,
    subscriptionStatus: 'BLOCKED',
  });
  mockReads({
    me: { subscriptionActive: false, subscriptionStatus: 'BLOCKED', role: 'STORE_ADMIN' },
    failBilling: true,
  });

  renderPage();

  const support = screen.getByRole('link', { name: /Falar com o suporte/ });
  const url = new URL(support.getAttribute('href'));
  expect(url.hostname).toBe('wa.me');
  expect(url.pathname).toBe(`/${WHATSAPP_NUMBER}`);
  expect(url.searchParams.get('text')).toMatch(/regularizar minha assinatura da Weper/);
  expect(support).toHaveAttribute('target', '_blank');

  expect(await screen.findByText(/não foi possível carregar os dados da mensalidade/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Sair da conta/ }));
  expect(getToken()).toBeNull();
  expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
});
