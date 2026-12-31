import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import { setOperation } from '../../../desktop/operationGuard';
import { RenewalReminder } from './RenewalReminder';
import { CONFIRM_MS, REFRESH_MS, useRenewalReminder } from './useRenewalReminder';
import { bannerCopy, popupCopy, remainingPercent, urgency } from './renewalCopy';

jest.mock('axios');
jest.mock('../../../services/apiConfig', () => ({ API_BASE_URL: '' }));

const ROOT = '/api/billing/subscription/reminder';
const view = (over = {}) => ({
  enabled: true, stage: 'UPCOMING', daysRemaining: 3, windowDays: 5, dueDate: '2027-01-02', deadline: '2027-01-02',
  amount: 69.9, payable: true, processing: false, popupDue: true, paidUntil: '2027-01-02', ...over,
});
const paid = { enabled: true, stage: 'NONE', popupDue: false, paidUntil: '2027-02-02' };

let server;
const posts = (path) => axios.post.mock.calls.filter(([url]) => url === `${ROOT}${path}`);
const actions = () => posts('/actions').map(([, body]) => body.action);

beforeEach(() => {
  jest.clearAllMocks();
  window.sessionStorage.clear();
  window.history.replaceState({}, '', '/');
  server = { view: view(), shown: true, invoice: { id: 9, status: 'OPEN', pix: { qrCode: 'pix-copia-e-cola' } }, renewal: { invoiceId: 9 } };
  axios.get.mockImplementation(async (url) => {
    if (url === ROOT) {
      if (server.view instanceof Error) throw server.view;
      return { data: server.view };
    }
    if (url === '/api/billing/subscription/invoices') return { data: { invoices: [server.invoice] } };
    return { data: null };
  });
  axios.delete.mockResolvedValue({});
  axios.post.mockImplementation(async (url) => {
    if (url === `${ROOT}/shown`) return { data: { shown: server.shown } };
    if (url === `${ROOT}/renewal`) {
      if (server.renewal instanceof Error) throw server.renewal;
      return { data: server.renewal };
    }
    if (url.endsWith('/pix')) return { data: server.invoice };
    return { data: null };
  });
});

afterEach(() => {
  act(() => setOperation('teste', null));
  jest.useRealTimers();
});

function Panel({ enabled = true, section = 'dashboard', hold = false, addon = null }) {
  const reminder = useRenewalReminder({ enabled, section, hold });
  return (
    <>
      <output>{String(reminder.settled && !reminder.popupBusy)}</output>
      <RenewalReminder reminder={reminder} section={section} addon={addon} />
    </>
  );
}
const open = (props) => render(<MemoryRouter><Panel {...props} /></MemoryRouter>);
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });

test.each([
  [5, 100, 'calm', 'Sua renovação está chegando!', 'Renovar minha assinatura'],
  [4, 80, 'calm', 'Mantenha sua operação conectada!', 'Renovar minha assinatura'],
  [3, 60, 'notice', 'Faltam apenas 3 dias!', 'Renovar agora'],
  [2, 40, 'high', 'Sua renovação está próxima!', 'Renovar agora'],
  [1, 20, 'critical', 'Sua assinatura vence amanhã!', 'Renovar agora'],
])('D-%i: barra, cor e texto', (days, percent, tone, title, action) => {
  const current = view({ daysRemaining: days });
  expect(remainingPercent(current)).toBe(percent);
  expect(urgency(current)).toBe(tone);
  expect(popupCopy(current)).toMatchObject({ title, action });
});

test('vencimento e tolerância usam a janela do servidor', () => {
  const today = view({ stage: 'DUE_TODAY', daysRemaining: 0 });
  expect(remainingPercent(today)).toBe(0);
  expect(urgency(today)).toBe('critical');
  expect(popupCopy(today)).toMatchObject({ title: 'Sua assinatura vence hoje!', action: 'Pagar assinatura' });
  const grace = view({ stage: 'GRACE', daysRemaining: 1, windowDays: 4 });
  expect(remainingPercent(grace)).toBe(25);
  expect(popupCopy(grace).detail).toContain('suspenso em 1 dia.');
  const last = view({ stage: 'GRACE_LAST_DAY', daysRemaining: 0, windowDays: 4 });
  expect(popupCopy(last)).toMatchObject({ title: 'Seu acesso poderá ser suspenso hoje!', action: 'Regularizar agora' });
  expect(remainingPercent({ daysRemaining: 9, windowDays: 5 })).toBe(100);
  expect(remainingPercent({ daysRemaining: -2, windowDays: 5 })).toBe(0);
});

test('mostra os dados da assinatura e vira faixa ao adiar', async () => {
  open();
  expect(await screen.findByRole('dialog')).toHaveTextContent('Faltam apenas 3 dias!');
  expect(screen.getByText('02/01/2027')).toBeInTheDocument();
  expect(screen.getByText(/69,90/)).toBeInTheDocument();
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Faltam 3 dias');
  expect(screen.queryByText(/Weper Connect/)).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Renovação da assinatura')).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Lembrar mais tarde'));
  expect(await screen.findByText('Faltam apenas 3 dias para sua renovação.')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(actions()).toEqual(['LATER']);
  expect(posts('/shown')).toHaveLength(1);
  expect(screen.getByText('false')).toBeInTheDocument();
});

test('fechar no X conta como fechado', async () => {
  open();
  await screen.findByRole('dialog');
  fireEvent.click(screen.getByLabelText('Fechar'));
  await waitFor(() => expect(actions()).toEqual(['CLOSED']));
});

test('outra aba já mostrou: só a faixa', async () => {
  server.shown = false;
  open();
  expect(await screen.findByLabelText('Renovação da assinatura')).toBeInTheDocument();
  await waitFor(() => expect(posts('/shown')).toHaveLength(1));
  await flush();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(posts('/shown')).toHaveLength(1);
});

test('fora da frequência não reserva pop-up e libera o aviso de crescimento', async () => {
  server.view = view({ popupDue: false });
  open();
  await screen.findByLabelText('Renovação da assinatura');
  expect(posts('/shown')).toHaveLength(0);
  expect(screen.getByText('true')).toBeInTheDocument();
});

test.each(['atendimento', 'encomendas', 'cozinha', 'garcom'])('em %s não aparece nada', async (section) => {
  open({ section });
  await waitFor(() => expect(axios.get).toHaveBeenCalled());
  await flush();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Renovação da assinatura')).not.toBeInTheDocument();
  expect(posts('/shown')).toHaveLength(0);
});

test('espera a operação em andamento terminar', async () => {
  setOperation('teste', 'payment');
  open();
  await screen.findByLabelText('Renovação da assinatura');
  await flush();
  expect(posts('/shown')).toHaveLength(0);
  act(() => setOperation('teste', null));
  expect(await screen.findByRole('dialog')).toBeInTheDocument();
});

test('quem não administra a loja não consulta nem vê', async () => {
  open({ enabled: false });
  await flush();
  expect(axios.get).not.toHaveBeenCalled();
  expect(screen.queryByLabelText('Renovação da assinatura')).not.toBeInTheDocument();
});

test('falha de comunicação não mostra nada e não trava o painel', async () => {
  server.view = new Error('sem rede');
  open();
  expect(await screen.findByText('true')).toBeInTheDocument();
  expect(screen.queryByLabelText('Renovação da assinatura')).not.toBeInTheDocument();
});

test('renovar abre o Pix da mensalidade e a confirmação mostra a nova data', async () => {
  open();
  await screen.findByRole('dialog');
  server.invoice = { id: 9, status: 'PAID' };
  server.view = paid;
  fireEvent.click(screen.getByText('Renovar agora'));
  expect(await screen.findByText('Tudo certo! Sua assinatura foi renovada.')).toBeInTheDocument();
  expect(await screen.findByText(/garantido até 02\/02\/2027/)).toBeInTheDocument();
  expect(actions()).toEqual(['RENEW_POPUP']);
  expect(posts('/renewal')).toHaveLength(1);
  expect(axios.post).toHaveBeenCalledWith('/api/billing/subscription/invoices/9/pix');
  fireEvent.click(screen.getByText('Continuar utilizando a Weper'));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.queryByLabelText('Renovação da assinatura')).not.toBeInTheDocument();
});

test('Pix pago com a janela fechada: a faixa some quando o servidor confirma', async () => {
  jest.useFakeTimers();
  server.view = view({ popupDue: false });
  open();
  await flush();
  fireEvent.click(screen.getByText('Renovar agora'));
  await flush();
  fireEvent.click(screen.getByText('Fechar'));
  await flush();
  server.view = paid;
  await act(async () => { jest.advanceTimersByTime(CONFIRM_MS); });
  await flush();
  expect(screen.getByLabelText('Assinatura renovada')).toHaveTextContent('02/02/2027');
  expect(screen.queryByLabelText('Renovação da assinatura')).not.toBeInTheDocument();
});

test('sem pagamento em aberto a consulta é espaçada', async () => {
  jest.useFakeTimers();
  server.view = view({ popupDue: false });
  open();
  await flush();
  const calls = () => axios.get.mock.calls.filter(([url]) => url === ROOT).length;
  expect(calls()).toBe(1);
  await act(async () => { jest.advanceTimersByTime(REFRESH_MS - 1); });
  expect(calls()).toBe(1);
  await act(async () => { jest.advanceTimersByTime(1); });
  expect(calls()).toBe(2);
});

test('cobrança recusada pelo servidor explica e não abre o Pix', async () => {
  server.view = view({ popupDue: false });
  server.renewal = Object.assign(new Error('409'), {
    response: { data: { message: 'Estamos confirmando seu pagamento. Não é preciso pagar de novo.' } },
  });
  open();
  fireEvent.click(await screen.findByText('Renovar agora'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Não é preciso pagar de novo');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('em processamento e cartão automático não pedem pagamento', () => {
  expect(bannerCopy(view({ processing: true, payable: false }))).toMatchObject({ action: null });
  expect(bannerCopy(view({ stage: 'GRACE', daysRemaining: 6, windowDays: 8, payable: false })))
    .toMatchObject({ action: 'Ver assinatura', text: expect.stringContaining('suspenso em 6 dias.') });
});

test('a oferta do Weper Connect só aparece depois de escolher renovar', async () => {
  const addon = { offerAvailable: true, contract: null, renewal: { available: true, total: 89.89, addonAmount: 19.99 } };
  server.view = view({ popupDue: false });
  open({ addon });
  fireEvent.click(await screen.findByText('Renovar agora'));
  expect(await screen.findByText('Pronto para vender ainda mais?')).toBeInTheDocument();
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  fireEvent.click(screen.getByText('Continuar somente com minha assinatura'));
  expect(await screen.findByText('Renovar assinatura')).toBeInTheDocument();
});

test('quem já tem o Weper Connect vai direto ao Pix', async () => {
  const addon = { offerAvailable: true, contract: { status: 'ACTIVE' }, renewal: { available: true, total: 89.89, addonAmount: 19.99 } };
  server.view = view({ popupDue: false });
  open({ addon });
  fireEvent.click(await screen.findByText('Renovar agora'));
  expect(await screen.findByText('Renovar assinatura')).toBeInTheDocument();
  expect(screen.queryByText('Pronto para vender ainda mais?')).not.toBeInTheDocument();
});

test('a data simulada do endereço acompanha as consultas e pode ser limpa', async () => {
  window.history.replaceState({}, '', '/?renovacao-em=2027-01-02T10:00');
  const first = open();
  await screen.findByRole('dialog');
  expect(axios.get).toHaveBeenCalledWith(ROOT, { params: { simulatedAt: '2027-01-02T10:00' } });
  first.unmount();
  window.history.replaceState({}, '', '/?renovacao-em=limpar');
  open();
  await waitFor(() => expect(axios.delete).toHaveBeenCalledWith(`${ROOT}/simulation`));
  await waitFor(() => expect(axios.get).toHaveBeenLastCalledWith(ROOT, {}));
});
