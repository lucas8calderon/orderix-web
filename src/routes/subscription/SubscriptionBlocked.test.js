import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import axios from 'axios';
import { saveSession, clearSession, getToken } from '../../services/session';
import { WHATSAPP_NUMBER } from '../home/landingAssets';
import { PAY_RETURN_KEY } from './subscriptionBlockedModel';
import SubscriptionBlocked from './SubscriptionBlocked';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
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

function mockReads({ me, center, failBilling = false }) {
  axios.get.mockImplementation((url) => {
    if (url === '/api/auth/me') return Promise.resolve({ data: me });
    if (failBilling) return Promise.reject({ response: { status: 503, data: {} } });
    if (url === '/api/billing/subscription/center') return Promise.resolve({ data: center });
    if (url === '/api/billing/subscription/invoices') return Promise.resolve({ data: { invoices: [] } });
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
    center: {
      price: 39.9,
      payableInvoiceId: 9,
      attention: 'SUSPENDED',
      installments: [{
        id: 'invoice-9',
        invoiceId: 9,
        competenceLabel: 'Novembro 2026',
        amount: 29.9,
        status: 'OVERDUE',
        needsAttention: true,
      }],
    },
  });
  axios.post.mockResolvedValue({ data: { id: 9, status: 'OPEN', pix: { qrCode: '000201', expiresAt: '2026-11-23T00:00:00' } } });

  renderPage();

  expect(screen.getByRole('heading', { name: 'Sua assinatura está suspensa' })).toBeInTheDocument();
  expect(await screen.findByText('R$ 29,90')).toBeInTheDocument();
  expect(screen.getByText('Novembro 2026')).toBeInTheDocument();
  expect(screen.queryByText('R$ 39,90')).not.toBeInTheDocument();

  expect(screen.getByRole('link', { name: 'Consultar minha loja' })).toHaveAttribute('href', '/app/dashboard');
  expect(screen.getByRole('link', { name: 'Concluir pedidos em andamento' })).toHaveAttribute('href', '/app/atendimento');

  fireEvent.click(screen.getByRole('button', { name: 'Regularizar assinatura' }));
  expect(sessionStorage.getItem(PAY_RETURN_KEY)).toBe('1');
  expect(await screen.findByRole('heading', { name: 'Regularizar mensalidade' })).toBeInTheDocument();
  expect(axios.post).toHaveBeenCalledWith('/api/billing/subscription/invoices/9/pix');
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
  expect(screen.getByRole('link', { name: 'Regularizar assinatura' })).toHaveAttribute(
    'href',
    '/app/configuracoes/empresa#mensalidades',
  );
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
    center: {
      price: 39.9,
      payableInvoiceId: null,
      attention: 'SUSPENDED',
      cardNotice: 'A cobrança no cartão está em processamento. Aguarde a confirmação do gateway.',
      installments: [],
    },
  });

  renderPage();

  expect(await screen.findByText(/ainda está em confirmação/i)).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: /confirmado/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Painel' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Regularizar assinatura' })).not.toBeInTheDocument();
  expect(await screen.findByText(/cobrança no cartão está em processamento/i)).toBeInTheDocument();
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

  expect(await screen.findByRole('heading', { name: 'Pagamento confirmado!' })).toBeInTheDocument();
  expect(screen.getByText(/voltar a utilizar todos os recursos da Weper/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Continuar utilizando a Weper' }));
  expect(await screen.findByRole('heading', { name: 'Painel' })).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem('weper.user')).subscriptionActive).toBe(true);
});

test('assinatura pendente mostra a mensalidade e o Pix de liberação', async () => {
  saveSession('token', {
    role: 'STORE_ADMIN',
    storeId: 10,
    subscriptionActive: false,
    subscriptionStatus: 'PENDING',
  });
  mockReads({
    me: { subscriptionActive: false, subscriptionStatus: 'PENDING', role: 'STORE_ADMIN' },
    center: {
      price: 39.9,
      payableInvoiceId: 9,
      attention: 'SUSPENDED',
      installments: [{
        id: 'invoice-9',
        invoiceId: 9,
        competenceLabel: 'Novembro 2026',
        amount: 39.9,
        status: 'OVERDUE',
        needsAttention: true,
      }],
    },
  });
  axios.post.mockResolvedValue({ data: { id: 9, status: 'OPEN', pix: { qrCode: '000201', expiresAt: '2026-11-23T00:00:00' } } });

  renderPage();

  expect(screen.getByRole('heading', { name: 'Sua assinatura está suspensa' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Consultar minha loja' })).toBeInTheDocument();
  expect(await screen.findByText('R$ 39,90')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Regularizar assinatura' }));
  expect(await screen.findByRole('heading', { name: 'Regularizar mensalidade' })).toBeInTheDocument();
  expect(axios.get).toHaveBeenCalledWith('/api/billing/subscription/center');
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
  expect(screen.queryByRole('button', { name: 'Regularizar assinatura' })).not.toBeInTheDocument();
  await waitFor(() => expect(axios.get).toHaveBeenCalledWith('/api/auth/me'));
  expect(axios.get).not.toHaveBeenCalledWith('/api/billing/subscription/center');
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
