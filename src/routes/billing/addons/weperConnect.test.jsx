import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import { AddonSection } from './AddonSection';
import { RenewalOfferDialog } from './RenewalOfferDialog';
import { WhatsAppConversationPreview } from './ConnectPhones';
import { WeperConnectOffer } from './WeperConnectOffer';
import { cancelScheduledText, rememberRenewalOffer, shouldOfferOnRenewal } from './weperConnectModel';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('../../../services/apiConfig', () => ({}));

const offer = {
  code: 'WEPER_CONNECT',
  name: 'Weper Connect',
  monthlyPrice: 19.99,
  allowed: false,
  enforced: true,
  offerAvailable: true,
  contract: null,
  courtesy: null,
  quote: { available: true, amount: 16.77, cycleStart: '2026-12-20', cycleEnd: '2027-01-20', cycleDays: 31, remainingDays: 26 },
  renewal: { available: true, date: '2027-01-20', planAmount: 69.9, addonAmount: 19.99, total: 89.89 },
  nextCharge: {
    date: '2027-01-20',
    automatic: false,
    items: [{ type: 'SUBSCRIPTION', label: 'Assinatura principal', amount: 69.9 }],
    total: 69.9,
  },
};

const active = {
  ...offer,
  allowed: true,
  offerAvailable: false,
  quote: { available: false },
  renewal: { available: false },
  contract: {
    status: 'ACTIVE',
    statusLabel: 'Ativo',
    monthlyPrice: 19.99,
    contractedAt: '2026-12-25T10:00:00',
    periodEnd: '2027-01-20',
    autoRenew: true,
    canCancelRenewal: true,
    canReactivate: false,
  },
  nextCharge: {
    ...offer.nextCharge,
    items: [...offer.nextCharge.items, { type: 'ADDON', label: 'Weper Connect', amount: 19.99 }],
    total: 89.89,
  },
};

beforeEach(() => {
  axios.get.mockReset();
  axios.post.mockReset();
  window.sessionStorage.clear();
});

test('oferta mostra o valor de hoje do servidor e nunca o total da assinatura', () => {
  const { container } = render(<WeperConnectOffer addon={offer} />);
  expect(screen.getByRole('heading', { level: 1, name: 'Mais vendas. Menos trabalho. Tudo conectado.' })).toBeInTheDocument();
  const card = screen.getByRole('complementary', { name: 'Contratar o Weper Connect' });
  expect(within(card).getByText(/^R\$\s19,99$/)).toBeInTheDocument();
  expect(within(card).getByText(/^R\$\s16,77$/)).toBeInTheDocument();
  expect(within(card).getByText(/0,67 por dia/)).toBeInTheDocument();
  expect(within(card).getByText('Pague apenas pelos dias restantes da sua assinatura.')).toBeInTheDocument();
  expect(within(card).getByText('Acesso até 20/01/2027.')).toBeInTheDocument();
  expect(container).not.toHaveTextContent('89,89');
  expect(container).not.toHaveTextContent('69,90');
  expect(axios.post).not.toHaveBeenCalled();
});

test('valor integral não explica proporcionalidade', () => {
  render(<WeperConnectOffer addon={{ ...offer, quote: { ...offer.quote, amount: 19.99, remainingDays: 31 } }} />);
  expect(screen.getByRole('button', { name: /Ativar agora por R\$\s19,99/ })).toBeInTheDocument();
  expect(screen.queryByText(/dias restantes/)).not.toBeInTheDocument();
});

test('os exemplos são só demonstração: sem links nem chamadas à API', () => {
  render(<WeperConnectOffer addon={offer} />);
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(screen.getAllByRole('img', { name: /Exemplo de conversa no WhatsApp/ })).toHaveLength(4);
  expect(axios.get).not.toHaveBeenCalled();
  expect(axios.post).not.toHaveBeenCalled();
});

test('a conversa acontece sozinha, pausa e não deixa temporizador ao sair', () => {
  jest.useFakeTimers();
  window.IntersectionObserver = class {
    observe() {}
    disconnect() {}
  };
  const messages = [{ from: 'client', text: 'Oi', time: '19:32' }, { from: 'store', text: 'Olá!', time: '19:32' }];
  const next = () => act(() => { jest.runOnlyPendingTimers(); });
  try {
    const { container, rerender, unmount } = render(<WhatsAppConversationPreview conversation={{ messages }} playing />);
    const bubbles = () => container.querySelectorAll('.cx-chat__bubble').length;
    expect(bubbles()).toBe(0);
    next();
    expect(container.querySelector('.cx-chat__input b')).toHaveTextContent('Oi');
    next();
    expect(bubbles()).toBe(1);
    next();
    expect(screen.getByText('digitando...')).toBeInTheDocument();
    rerender(<WhatsAppConversationPreview conversation={{ messages }} playing={false} />);
    expect(jest.getTimerCount()).toBe(0);
    rerender(<WhatsAppConversationPreview conversation={{ messages }} playing />);
    next();
    expect(bubbles()).toBe(2);
    for (let i = 0; i < 4; i += 1) next();
    expect(bubbles()).toBe(0);
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  } finally {
    delete window.IntersectionObserver;
    jest.useRealTimers();
  }
});

test('sem animação no aparelho, a Cozinha de exemplo fica parada e completa', () => {
  const { container } = render(<WeperConnectOffer addon={offer} />);
  expect(screen.getByRole('img', { name: /tela de Cozinha/ })).toBeInTheDocument();
  expect(container.querySelectorAll('.cx-order')).toHaveLength(6);
  const pause = screen.getAllByRole('button', { name: 'Pausar demonstração' });
  fireEvent.click(pause[0]);
  expect(screen.getAllByRole('button', { name: 'Continuar demonstração' })).toHaveLength(2);
});

test('chamada final e barra do celular usam a mesma contratação do card', async () => {
  axios.post.mockResolvedValue({ data: offer });
  render(<WeperConnectOffer addon={offer} onChange={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Quero ativar o Weper Connect' }));
  await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
  expect(axios.post).toHaveBeenLastCalledWith(
    '/api/billing/addons/WEPER_CONNECT/contract',
    { mode: 'NOW', accepted: true, expectedAmount: 16.77 },
  );
});

test('incluir na renovação confirma ao servidor o total, sem exibi-lo na página', async () => {
  const scheduled = {
    ...offer, quote: { available: false }, renewal: { ...offer.renewal, available: false }, contract: { status: 'PENDING_PAYMENT' },
  };
  axios.post.mockResolvedValue({ data: scheduled });
  const onChange = jest.fn();
  const { rerender } = render(<WeperConnectOffer addon={offer} onChange={onChange} />);
  fireEvent.click(screen.getByRole('button', { name: 'Incluir só na próxima renovação' }));
  await waitFor(() => expect(onChange).toHaveBeenCalledWith(scheduled));
  expect(axios.post).toHaveBeenCalledWith(
    '/api/billing/addons/WEPER_CONNECT/contract',
    { mode: 'RENEWAL', accepted: true, expectedAmount: 89.89 },
  );
  rerender(<WeperConnectOffer addon={scheduled} onChange={onChange} />);
  expect(screen.getByText(/entra na sua próxima renovação, em 20\/01\/2027/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Ativar agora|Incluir só/ })).not.toBeInTheDocument();
});

test('sem os valores do servidor, avisa e permite consultar de novo', () => {
  const refresh = jest.fn();
  window.addEventListener('weper:addon-changed', refresh);
  render(<WeperConnectOffer addon={{ ...offer, quote: null, renewal: null }} />);
  expect(screen.getByText(/Não foi possível consultar o valor de hoje/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Ativar agora/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Consultar de novo' }));
  expect(refresh).toHaveBeenCalledTimes(1);
  window.removeEventListener('weper:addon-changed', refresh);
});

test('ativar confirma o valor exibido e abre o Pix avulso', async () => {
  const waiting = {
    ...offer,
    checkout: { id: 7, status: 'OPEN', amount: 16.77, pix: { qrCode: '000201', expiresAt: '2099-01-01T00:00:00' } },
  };
  axios.post.mockResolvedValue({ data: waiting });
  axios.get.mockResolvedValue({ data: waiting });
  const onChange = jest.fn();
  const { rerender } = render(<WeperConnectOffer addon={offer} onChange={onChange} />);
  fireEvent.click(screen.getByRole('button', { name: /Ativar agora por/ }));
  await waitFor(() => expect(onChange).toHaveBeenCalledWith(waiting));
  expect(axios.post).toHaveBeenCalledWith(
    '/api/billing/addons/WEPER_CONNECT/contract',
    { mode: 'NOW', accepted: true, expectedAmount: 16.77 },
  );
  rerender(<WeperConnectOffer addon={waiting} onChange={onChange} />);
  expect(await screen.findByText('Aguardando pagamento...')).toBeInTheDocument();
  expect(axios.get).toHaveBeenCalledWith('/api/billing/addons/WEPER_CONNECT/checkout');
  expect(axios.post).toHaveBeenCalledTimes(1);
});

test('erro na contratação mostra a mensagem do servidor e não abre pagamento', async () => {
  axios.post.mockRejectedValue({ response: { data: { message: 'O valor mudou. Confira antes de continuar.' } } });
  render(<WeperConnectOffer addon={offer} onChange={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /Ativar agora por/ }));
  expect(await screen.findByRole('alert')).toHaveTextContent('O valor mudou. Confira antes de continuar.');
  expect(screen.queryByText('Gerando pagamento...')).not.toBeInTheDocument();
});

test('abaixo do mínimo só oferece incluir na próxima renovação', () => {
  render(<WeperConnectOffer addon={{ ...offer, quote: { available: false, belowMinimum: true, unavailableReason: 'Faltam poucos dias.' } }} />);
  expect(screen.queryByRole('button', { name: /Ativar agora/ })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Incluir só na próxima renovação' })).toBeInTheDocument();
});

test('renovação começa sem o módulo e só cobra os dois depois de marcar', async () => {
  const onAccepted = jest.fn();
  const onContinue = jest.fn();
  axios.post.mockResolvedValue({ data: active });
  render(<RenewalOfferDialog open addon={offer} onClose={jest.fn()} onContinue={onContinue} onAccepted={onAccepted} />);
  expect(screen.getByRole('heading', { name: 'Pronto para vender ainda mais?' })).toBeInTheDocument();
  const toggle = screen.getByRole('checkbox', { name: 'Incluir Weper Connect na renovação' });
  const accept = screen.getByRole('button', { name: 'Renovar com Weper Connect' });
  expect(toggle).not.toBeChecked();
  expect(accept).toBeDisabled();
  expect(screen.queryByText(/89,89/)).not.toBeInTheDocument();

  fireEvent.click(toggle);
  expect(screen.getByText(/89,89/)).toBeInTheDocument();
  fireEvent.click(accept);
  await waitFor(() => expect(onAccepted).toHaveBeenCalledWith(active));
  expect(axios.post).toHaveBeenCalledWith(
    '/api/billing/addons/WEPER_CONNECT/contract',
    { mode: 'RENEWAL', accepted: true, expectedAmount: 89.89 },
  );
  expect(onContinue).not.toHaveBeenCalled();
});

test('recusar segue só com a assinatura, sem chamar a contratação', () => {
  const onContinue = jest.fn();
  render(<RenewalOfferDialog open addon={offer} onClose={jest.fn()} onContinue={onContinue} onAccepted={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Continuar somente com minha assinatura' }));
  expect(onContinue).toHaveBeenCalledTimes(1);
  expect(axios.post).not.toHaveBeenCalled();
});

test('oferta de renovação não repete na sessão nem aparece para quem já tem', () => {
  expect(shouldOfferOnRenewal(offer)).toBe(true);
  expect(shouldOfferOnRenewal(active)).toBe(false);
  expect(shouldOfferOnRenewal({ ...offer, offerAvailable: false })).toBe(false);
  expect(shouldOfferOnRenewal(null)).toBe(false);
  rememberRenewalOffer();
  expect(shouldOfferOnRenewal(offer)).toBe(false);
});

test('cancelar a renovação explica até quando vale e mantém a assinatura', async () => {
  const scheduled = {
    ...active,
    contract: {
      ...active.contract, status: 'CANCEL_AT_PERIOD_END', statusLabel: 'Cancelamento programado', autoRenew: false,
      cancellationEffectiveAt: '2027-01-20', canCancelRenewal: false, canReactivate: true,
    },
    nextCharge: offer.nextCharge,
  };
  axios.post.mockResolvedValue({ data: scheduled });
  const onChange = jest.fn();
  const { rerender } = render(<AddonSection addon={active} onChange={onChange} />);
  const next = screen.getByRole('article', { name: 'Próxima cobrança' });
  expect(within(next).getByText(/89,89/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Cancelar renovação do módulo' }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText(
    'Você continuará utilizando o Weper Connect até 20/01/2027. Após essa data, sua assinatura será renovada sem os módulos adicionais.',
  )).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar renovação do módulo' }));
  await waitFor(() => expect(onChange).toHaveBeenCalledWith(scheduled));
  expect(axios.post).toHaveBeenCalledWith('/api/billing/addons/WEPER_CONNECT/cancel-renewal');

  rerender(<AddonSection addon={scheduled} onChange={onChange} />);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByText(cancelScheduledText('2027-01-20'))).toBeInTheDocument();
  axios.post.mockResolvedValue({ data: active });
  fireEvent.click(screen.getByRole('button', { name: 'Reativar renovação' }));
  await waitFor(() => expect(axios.post).toHaveBeenCalledWith('/api/billing/addons/WEPER_CONNECT/reactivate'));
});

test('sem oferta aberta nem contrato, a central continua como era', () => {
  const { container } = render(<AddonSection addon={{ ...offer, offerAvailable: false }} onChange={jest.fn()} />);
  expect(container).toBeEmptyDOMElement();
});
