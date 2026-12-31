import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import WhatsAppPanel, { renderSample, unknownVariables } from './WhatsAppPanel';
import { activationLink } from './WhatsAppModuleOffer';
import * as service from '../../../services/whatsappService';

jest.mock('../../../services/whatsappService', () => ({
  getWhatsAppOverview: jest.fn(),
  getWhatsAppConnection: jest.fn(),
  connectWhatsApp: jest.fn(),
  refreshWhatsApp: jest.fn(),
  testWhatsAppConnection: jest.fn(),
  disconnectWhatsApp: jest.fn(),
  getWhatsAppNotifications: jest.fn(),
  updateWhatsAppNotification: jest.fn(),
  getWhatsAppAutomations: jest.fn(),
  updateWhatsAppPolicy: jest.fn(),
  updateWhatsAppAutomation: jest.fn(),
  getWhatsAppContacts: jest.fn(),
  getWhatsAppTemplates: jest.fn(),
  saveWhatsAppTemplate: jest.fn(),
  restoreWhatsAppTemplate: jest.fn(),
  testWhatsAppTemplate: jest.fn(),
  getWhatsAppMessages: jest.fn(),
  cancelWhatsAppMessage: jest.fn(),
}));

const overview = {
  connection: 'CONNECTED', contacts: 12, authorized: 4, sent: 3, delivered: 2, failed: 1,
  recoveredCustomers: 2, recoveredOrders: 3, attributedRevenue: 120.5, attributionDays: 7,
  upcoming: [], series: [{ day: '2026-12-01', sent: 0, failed: 0 }], dryRun: false,
};

const automations = {
  suspended: false, minIntervalHours: 72, dailyLimit: 1, weeklyLimit: 2, respectBusinessHours: true,
  allowedWeekdays: '1,2,3,4,5,6,7', trackingButtonEnabled: true,
  items: [
    { code: 'INACTIVE_7', enabled: false, inactivityDays: 7, sendTime: '11:00' },
    { code: 'WEEKLY_REORDER', enabled: false, leadMinutes: 45 },
  ],
  preview: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  service.getWhatsAppConnection.mockResolvedValue({ data: { status: 'NOT_CONNECTED', integrationEnabled: true } });
  service.getWhatsAppOverview.mockResolvedValue({ data: overview });
  service.getWhatsAppAutomations.mockResolvedValue({ data: automations });
  service.updateWhatsAppPolicy.mockResolvedValue({});
  service.updateWhatsAppAutomation.mockResolvedValue({});
  service.getWhatsAppTemplates.mockResolvedValue({
    data: [{ code: 'INACTIVE_7', kind: 'PROMOTIONAL', body: 'Olá, {cliente}! {link_delivery} Responda SAIR.' }],
  });
  service.saveWhatsAppTemplate.mockResolvedValue({});
  service.getWhatsAppMessages.mockResolvedValue({
    data: {
      total: 1,
      items: [{ id: 1, customerName: 'Ana', phone: '5511****7777', kind: 'PROMOTIONAL', automationCode: 'INACTIVE_14', status: 'SUPPRESSED', cancelReason: 'STORE_CLOSED', scheduledAt: '2026-12-08T14:00:00Z' }],
    },
  });
  service.getWhatsAppContacts.mockResolvedValue({
    data: { total: 1, items: [{ id: 9, name: 'Bruno', phone: '5511****1234', promoStatus: 'GRANTED', completedOrders: 3, totalSpent: 90, averageTicket: 30, daysWithoutPurchase: 8, lastPurchaseAt: '2026-11-30T21:00:00Z' }] },
  });
});

test('renderiza a prévia com dados fictícios e acusa variável inexistente', () => {
  expect(renderSample('Oi {cliente}, ticket {ticket_medio}')).toBe('Oi Ana, ticket R$ 42,00');
  expect(renderSample('{desconto}')).toBe('{desconto}');
  expect(unknownVariables('Oi {cliente} {desconto}')).toEqual(['desconto']);
});

test('visão geral mostra clientes recuperados e receita atribuída sem dados fictícios', async () => {
  render(<WhatsAppPanel />);
  expect(await screen.findByText('Clientes recuperados')).toBeInTheDocument();
  expect(screen.getByText('Receita atribuída')).toBeInTheDocument();
  expect(screen.getByText(/120,50/)).toBeInTheDocument();
  expect(screen.getByText('Ainda não há envios neste período.')).toBeInTheDocument();
});

test('período personalizado consulta o intervalo escolhido', async () => {
  render(<WhatsAppPanel />);
  await screen.findByText('Clientes recuperados');
  fireEvent.mouseDown(screen.getByLabelText('Período'));
  fireEvent.click(await screen.findByText('Período personalizado'));
  await waitFor(() => expect(service.getWhatsAppOverview).toHaveBeenLastCalledWith(
    expect.objectContaining({ from: expect.any(String), to: expect.any(String) }),
  ));
});

test('gatilhos permitem antecedência personalizada, dias de inatividade e limites', async () => {
  render(<WhatsAppPanel />);
  fireEvent.click(await screen.findByRole('tab', { name: 'Gatilhos de vendas' }));
  const lead = await screen.findByLabelText('Minutos antes');
  expect(lead).toHaveValue(45);
  const days = screen.getByLabelText('Dias sem comprar');
  fireEvent.change(days, { target: { value: '10' } });
  fireEvent.blur(days);
  await waitFor(() => expect(service.updateWhatsAppAutomation).toHaveBeenCalledWith('INACTIVE_7', { inactivityDays: 10 }));
  const interval = screen.getByLabelText('Intervalo mínimo');
  fireEvent.change(interval, { target: { value: '96' } });
  fireEvent.blur(interval);
  await waitFor(() => expect(service.updateWhatsAppPolicy).toHaveBeenCalledWith({ minIntervalHours: 96 }));
  fireEvent.click(screen.getByRole('button', { name: 'Dom' }));
  await waitFor(() => expect(service.updateWhatsAppPolicy).toHaveBeenCalledWith({ allowedWeekdays: '1,2,3,4,5,6' }));
});

test('modelo promocional sem SAIR ou com variável inexistente não pode ser salvo', async () => {
  render(<WhatsAppPanel />);
  fireEvent.click(await screen.findByRole('tab', { name: 'Modelos' }));
  const editor = await screen.findByLabelText('Texto da mensagem');
  fireEvent.change(editor, { target: { value: 'Olá {cliente} {desconto} Responda SAIR' } });
  expect(screen.getByText(/Variável que não existe/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  fireEvent.change(editor, { target: { value: 'Olá {cliente}' } });
  expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  fireEvent.change(editor, { target: { value: 'Olá {cliente}. Para sair, responda SAIR.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() => expect(service.saveWhatsAppTemplate).toHaveBeenCalledWith('INACTIVE_7', 'Olá {cliente}. Para sair, responda SAIR.'));
});

test('variável entra na posição do cursor', async () => {
  render(<WhatsAppPanel />);
  fireEvent.click(await screen.findByRole('tab', { name: 'Modelos' }));
  const editor = await screen.findByLabelText('Texto da mensagem');
  fireEvent.change(editor, { target: { value: 'Oi ! SAIR' } });
  editor.setSelectionRange(3, 3);
  fireEvent.click(screen.getByRole('button', { name: '{cliente}' }));
  expect(editor).toHaveValue('Oi {cliente}! SAIR');
});

test('histórico mostra cliente, gatilho e motivo em português', async () => {
  render(<WhatsAppPanel />);
  fireEvent.click(await screen.findByRole('tab', { name: 'Histórico' }));
  expect(await screen.findByText('Ana')).toBeInTheDocument();
  expect(screen.getByText(/Sem comprar há 14 dias/)).toBeInTheDocument();
  expect(screen.getByText('Não enviada')).toBeInTheDocument();
  expect(screen.getByText(/Loja fechada/)).toBeInTheDocument();
});

test('contatos mostram total gasto, ticket médio e dias sem comprar', async () => {
  render(<WhatsAppPanel />);
  fireEvent.click(await screen.findByRole('tab', { name: 'Contatos' }));
  expect(await screen.findByText('Bruno')).toBeInTheDocument();
  expect(screen.getByText(/90,00/)).toBeInTheDocument();
  expect(screen.getByText(/8 dias/)).toBeInTheDocument();
});

test('sem o módulo liberado, mostra a apresentação com preço e contato da Weper', async () => {
  service.getWhatsAppConnection.mockResolvedValue({ data: { status: 'NOT_CONNECTED', integrationEnabled: false } });
  render(<WhatsAppPanel />);
  expect(await screen.findByText('Venda mais pelo WhatsApp da sua loja')).toBeInTheDocument();
  expect(screen.getByText(/R\$ 19,90/)).toBeInTheDocument();
  expect(screen.getByText(/A Weper não cobra pela integração/)).toBeInTheDocument();
  expect(screen.queryByRole('tab', { name: 'Conexão' })).not.toBeInTheDocument();
  const cta = screen.getByRole('link', { name: /Quero habilitar pelo WhatsApp/ });
  expect(cta).toHaveAttribute('href', activationLink());
  expect(cta.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
  expect(service.getWhatsAppOverview).not.toHaveBeenCalled();
});

const autoReplyTemplate = { code: 'AUTO_REPLY', kind: 'TRANSACTIONAL', body: 'Olá, {cliente}! Peça aqui: {link_delivery}' };

function withAutoReply(enabled = false) {
  service.getWhatsAppNotifications.mockResolvedValue({ data: [{ eventCode: 'AUTO_REPLY', enabled }, { eventCode: 'ORDER_CONFIRMED', enabled: false }] });
  service.getWhatsAppTemplates.mockResolvedValue({
    data: [{ code: 'INACTIVE_7', kind: 'PROMOTIONAL', body: 'Volte! {link_delivery} SAIR' }, autoReplyTemplate],
  });
}

test('resposta automática começa desligada, liga pelo painel e abre o texto para editar', async () => {
  withAutoReply();
  service.updateWhatsAppNotification.mockResolvedValue({});
  render(<WhatsAppPanel />);
  fireEvent.click(await screen.findByRole('tab', { name: 'Resposta automática' }));
  const toggle = await screen.findByRole('checkbox', { name: 'Responder com o link do delivery' });
  expect(toggle).not.toBeChecked();
  expect(screen.getByText(/Olá, Ana! Peça aqui: http/)).toBeInTheDocument();
  fireEvent.click(toggle);
  await waitFor(() => expect(service.updateWhatsAppNotification).toHaveBeenCalledWith('AUTO_REPLY', true));
  expect(toggle).toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Editar texto' }));
  expect(await screen.findByLabelText('Texto da mensagem')).toHaveValue(autoReplyTemplate.body);
  expect(screen.queryByRole('button', { name: '{pedido}' })).not.toBeInTheDocument();
});

test('falha ao ligar a resposta automática volta o botão e avisa', async () => {
  withAutoReply();
  service.updateWhatsAppNotification.mockRejectedValue(new Error('rede'));
  render(<WhatsAppPanel />);
  fireEvent.click(await screen.findByRole('tab', { name: 'Resposta automática' }));
  const toggle = await screen.findByRole('checkbox', { name: 'Responder com o link do delivery' });
  fireEvent.click(toggle);
  expect(await screen.findByText('Não foi possível salvar.')).toBeInTheDocument();
  expect(toggle).not.toBeChecked();
});

test('avisos de pedido não listam a resposta automática', async () => {
  withAutoReply(true);
  render(<WhatsAppPanel />);
  fireEvent.click(await screen.findByRole('tab', { name: 'Notificações de pedidos' }));
  expect(await screen.findByText('Pedido confirmado')).toBeInTheDocument();
  expect(screen.queryByText('AUTO_REPLY')).not.toBeInTheDocument();
});

test('lembrete de pedido liga separado, avisa que depende da resposta e abre o próprio texto', async () => {
  const body = 'Oi, {cliente}! {beneficios} {link_delivery} SAIR';
  service.getWhatsAppNotifications.mockResolvedValue({ data: [{ eventCode: 'AUTO_REPLY', enabled: false }, { eventCode: 'ORDER_REMINDER', enabled: false }] });
  service.getWhatsAppTemplates.mockResolvedValue({ data: [autoReplyTemplate, { code: 'ORDER_REMINDER', kind: 'PROMOTIONAL', body }] });
  service.updateWhatsAppNotification.mockResolvedValue({});
  render(<WhatsAppPanel />);
  fireEvent.click(await screen.findByRole('tab', { name: 'Resposta automática' }));
  const block = await screen.findByRole('region', { name: 'Lembrar quem não fez o pedido' });
  expect(within(block).getByText(/ganhe descontos e selos exclusivos/)).toBeInTheDocument();
  fireEvent.click(within(block).getByRole('checkbox'));
  await waitFor(() => expect(service.updateWhatsAppNotification).toHaveBeenCalledWith('ORDER_REMINDER', true));
  expect(within(block).getByText(/Ligue também a opção de cima/)).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Responder com o link do delivery' })).not.toBeChecked();
  fireEvent.click(within(block).getByRole('button', { name: 'Editar texto' }));
  expect(await screen.findByLabelText('Texto da mensagem')).toHaveValue(body);
  expect(screen.getByRole('button', { name: '{beneficios}' })).toBeInTheDocument();
});
