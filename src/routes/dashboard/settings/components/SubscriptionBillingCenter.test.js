import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import { getCurrentUser } from '../../../../services/authService';
import { SubscriptionBillingCenter } from './SubscriptionBillingCenter';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('../../../../services/apiConfig', () => ({}));
jest.mock('../../../../services/authService', () => ({ getCurrentUser: jest.fn() }));
jest.mock('../../../../services/session', () => ({
  getToken: () => 'token',
  saveSession: jest.fn(),
}));

const pixCenter = {
  planLabel: 'Plano 5',
  price: 149.9,
  billingMethod: 'PIX',
  billingMethodLabel: 'Pix',
  automaticRenewal: false,
  renewalCanceled: false,
  nextChargeDate: '2026-11-10',
  nextChargeLabel: 'Próximo vencimento',
  situation: 'Em atraso',
  attention: 'OVERDUE',
  cardNotice: null,
  payableInvoiceId: 9,
  installments: [
    { id: 'invoice-8', invoiceId: 8, competenceLabel: 'Outubro 2026', dueDate: '2026-10-10', amount: 149.9, status: 'PAID', statusLabel: 'Paga', paymentMethod: 'Pix', paidAt: '2026-10-09T10:00:00', receipt: 'pay-10' },
    { id: 'invoice-9', invoiceId: 9, competenceLabel: 'Novembro 2026', dueDate: '2026-11-10', amount: 149.9, status: 'OVERDUE', statusLabel: 'Atrasada (8 dias)', paymentMethod: 'Pix', needsAttention: true },
    { id: 'invoice-10', invoiceId: 10, competenceLabel: 'Dezembro 2026', dueDate: '2026-12-10', amount: 149.9, status: 'PENDING', statusLabel: 'Pendente', paymentMethod: 'Pix' },
    { id: 'invoice-7', invoiceId: 7, competenceLabel: 'Setembro 2026', dueDate: '2026-09-10', amount: 99.9, status: 'PAID', statusLabel: 'Paga', paymentMethod: 'Pix' },
  ],
};

beforeEach(() => {
  axios.get.mockReset();
  axios.post.mockReset();
  getCurrentUser.mockReturnValue({ role: 'STORE_ADMIN' });
});

test('mostra o plano contratado, o atraso e só três mensalidades', async () => {
  axios.get.mockResolvedValue({ data: pixCenter });
  render(<SubscriptionBillingCenter />);

  expect(await screen.findByText('Plano 5')).toBeInTheDocument();
  expect(screen.getAllByText(/149,90/).length).toBeGreaterThan(0);
  expect(screen.getByText('Pix')).toBeInTheDocument();
  expect(screen.getByText('Manual')).toBeInTheDocument();
  expect(screen.getByText('10/11/2026')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Assinatura em atraso' })).toBeInTheDocument();
  expect(screen.getByText('Novembro 2026')).toBeInTheDocument();
  expect(screen.getByText('Atrasada (8 dias)')).toBeInTheDocument();
  expect(screen.queryByText('Setembro 2026')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Ver histórico completo' }));
  expect(screen.getByText('Setembro 2026')).toBeInTheDocument();
});

test('assinatura ativa de cartão não mostra aviso nem Pix', async () => {
  axios.get.mockResolvedValue({
    data: {
      ...pixCenter,
      billingMethod: 'CREDIT_CARD',
      billingMethodLabel: 'Cartão de crédito',
      automaticRenewal: true,
      nextChargeLabel: 'Próxima cobrança',
      nextChargeDate: '2026-12-10',
      situation: 'Ativa',
      attention: 'NONE',
      payableInvoiceId: null,
      installments: [pixCenter.installments[0]],
    },
  });

  render(<SubscriptionBillingCenter />);

  expect(await screen.findByText('Cartão de crédito')).toBeInTheDocument();
  expect(screen.getByText('Automática')).toBeInTheDocument();
  expect(screen.getByText('Ativa')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: /atraso|suspensa|desativada/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Pagar agora' })).not.toBeInTheDocument();
});

test('pagar agora abre o modal e reaproveita o Pix sem enviar valor', async () => {
  axios.get.mockImplementation((url) => {
    if (url === '/api/billing/subscription/center') return Promise.resolve({ data: pixCenter });
    return Promise.resolve({ data: { invoices: [{ id: 9, status: 'OPEN', pix: { qrCode: '000201PIX', expiresAt: '2026-12-18T23:00:00' } }] } });
  });
  axios.post.mockResolvedValue({
    data: { id: 9, status: 'OPEN', amount: 149.9, pix: { qrCode: '000201PIX', qrCodeBase64: 'iVBORw0KGgo=', expiresAt: '2026-12-18T23:00:00' } },
  });

  render(<SubscriptionBillingCenter />);
  fireEvent.click(await screen.findByRole('button', { name: 'Pagar agora' }));

  expect(await screen.findByRole('heading', { name: 'Regularizar mensalidade' })).toBeInTheDocument();
  expect(await screen.findByText('Aguardando pagamento...')).toBeInTheDocument();
  expect(axios.post).toHaveBeenCalledWith('/api/billing/subscription/invoices/9/pix');
  expect(axios.post.mock.calls[0]).toHaveLength(1);

  fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Regularizar mensalidade' })).not.toBeInTheDocument());
  expect(axios.post).toHaveBeenCalledTimes(1);
});

test('cartão recusado explica a limitação e não gera Pix', async () => {
  axios.get.mockResolvedValue({
    data: {
      ...pixCenter,
      billingMethod: 'CREDIT_CARD',
      billingMethodLabel: 'Cartão de crédito',
      automaticRenewal: true,
      attention: 'OVERDUE',
      payableInvoiceId: null,
      cardNotice: 'O Pix não é oferecido enquanto esse risco existir.',
      installments: [{
        id: 'charge-4',
        competenceLabel: 'Novembro 2026',
        dueDate: '2026-11-10',
        amount: 149.9,
        status: 'REFUSED',
        statusLabel: 'Recusada',
        needsAttention: true,
        paymentMethod: 'Cartão de crédito',
      }],
    },
  });

  render(<SubscriptionBillingCenter />);
  expect(await screen.findByText(/Pix não é oferecido/i)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Pagar agora' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Novembro 2026/ }));
  expect(await screen.findByRole('heading', { name: 'Novembro 2026' })).toBeInTheDocument();
});

test('renovação cancelada mostra a data e não oferece reativação', async () => {
  axios.get.mockResolvedValue({
    data: {
      ...pixCenter,
      automaticRenewal: false,
      renewalCanceled: true,
      renewalResumeSupported: false,
      attention: 'RENEWAL_CANCELED',
      nextChargeLabel: 'Acesso até',
      nextChargeDate: '2026-12-10',
      situation: 'Renovação encerrada',
      payableInvoiceId: null,
      installments: [],
    },
  });

  render(<SubscriptionBillingCenter />);
  expect(await screen.findByRole('heading', { name: 'Renovação automática desativada' })).toBeInTheDocument();
  expect(screen.getByText(/até 10\/12\/2026/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /reativar/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Gerenciar' })).not.toBeInTheDocument();
});

const endedPix = {
  ...pixCenter,
  price: 69.9,
  renewalCanceled: true,
  renewalResumeSupported: true,
  attention: 'RENEWAL_CANCELED',
  nextChargeLabel: 'Acesso até',
  nextChargeDate: '2027-01-01',
  payableInvoiceId: null,
  installments: [],
};

test('reativa a renovação só depois da confirmação e atualiza a tela', async () => {
  let center = endedPix;
  axios.get.mockImplementation(async (url) => ({ data: url.includes('/addons') ? [] : center }));
  axios.post.mockImplementation(async () => {
    center = { ...endedPix, renewalCanceled: false, renewalResumeSupported: false, attention: 'NONE' };
    return {};
  });
  render(<SubscriptionBillingCenter />);

  fireEvent.click(await screen.findByRole('button', { name: 'Reativar renovação' }));
  const dialog = await screen.findByRole('dialog');
  expect(dialog).toHaveTextContent(/Nada é cobrado agora/);
  expect(dialog).toHaveTextContent(/01\/01\/2027, no valor de R\$\s69,90/);
  expect(axios.post).not.toHaveBeenCalled();

  fireEvent.click(within(dialog).getByRole('button', { name: 'Reativar renovação' }));
  expect(await screen.findByText(/Renovação reativada/)).toBeInTheDocument();
  expect(axios.post).toHaveBeenCalledTimes(1);
  expect(axios.post).toHaveBeenCalledWith('/api/billing/subscription/resume');
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Renovação automática desativada' })).not.toBeInTheDocument());
  expect(await screen.findByRole('button', { name: 'Gerenciar' })).toBeInTheDocument();
});

test('mostra o motivo quando a reativação é recusada', async () => {
  axios.get.mockImplementation(async (url) => ({ data: url.includes('/addons') ? [] : endedPix }));
  axios.post.mockRejectedValue({ response: { data: { message: 'Não é possível reativar a renovação por aqui.' } } });
  render(<SubscriptionBillingCenter />);
  fireEvent.click(await screen.findByRole('button', { name: 'Reativar renovação' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Reativar renovação' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Não é possível reativar');
});
