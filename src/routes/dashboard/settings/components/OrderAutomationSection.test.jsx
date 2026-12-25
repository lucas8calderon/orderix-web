import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { OrderAutomationSection } from './OrderAutomationSection';
import { fetchIfoodEntregaAvailability } from '../../../../services/ifoodEntrega';
import { getOrderAutomation, updateOrderAutomation } from '../../../../services/orderAutomationService';

jest.mock('../../../../services/orderAutomationService', () => {
  const actual = jest.requireActual('../../../../services/orderAutomationService');
  return { ...actual, getOrderAutomation: jest.fn(), updateOrderAutomation: jest.fn() };
});

jest.mock('../../../../services/ifoodEntrega', () => ({ fetchIfoodEntregaAvailability: jest.fn() }));

const OFF = {
  autoAcceptOrders: false,
  deliveryQrEnabled: false,
  deliveryCompletionEnabled: false,
  ifoodDriverAuto: false,
  ifoodDriverMaxCost: null,
  ifoodDriverPreparationMinutes: null,
};
const DRIVER = 'Chamar entregador iFood automaticamente';

function switchFor(name) {
  return screen.getByRole('checkbox', { name });
}

beforeEach(() => {
  updateOrderAutomation.mockClear();
  fetchIfoodEntregaAvailability.mockResolvedValue(false);
  getOrderAutomation.mockResolvedValue(OFF);
  updateOrderAutomation.mockImplementation((value) => Promise.resolve(value));
});

test('começa desligado: aceite manual e entrega pelo painel na prévia', async () => {
  render(<OrderAutomationSection />);
  await waitFor(() => expect(switchFor('Aceitar pedidos automaticamente')).not.toBeChecked());
  expect(switchFor('Atualizar entrega pelo QR Code')).not.toBeChecked();
  expect(switchFor('Permitir que o entregador conclua o pedido')).toBeDisabled();
  expect(screen.getByText('Aceite manual')).toBeInTheDocument();
  expect(screen.getByText('Em rota pelo painel')).toBeInTheDocument();
  expect(screen.getByText('Entregue manualmente')).toBeInTheDocument();
});

test('ligar o aceite salva na hora e a prévia mostra Em produção', async () => {
  render(<OrderAutomationSection />);
  await waitFor(() => expect(switchFor('Aceitar pedidos automaticamente')).toBeEnabled());
  fireEvent.click(switchFor('Aceitar pedidos automaticamente'));
  expect(updateOrderAutomation).toHaveBeenCalledWith({ ...OFF, autoAcceptOrders: true });
  expect(await screen.findByText('Alterações salvas.')).toBeInTheDocument();
  expect(screen.getByText('Em produção')).toBeInTheDocument();
});

test('desligar o QR desliga também a conclusão pelo entregador', async () => {
  getOrderAutomation.mockResolvedValue({ ...OFF, deliveryQrEnabled: true, deliveryCompletionEnabled: true });
  render(<OrderAutomationSection />);
  await waitFor(() => expect(switchFor('Permitir que o entregador conclua o pedido')).toBeChecked());
  expect(screen.getByText('Em rota via QR')).toBeInTheDocument();
  expect(screen.getByText('Entregue pelo entregador')).toBeInTheDocument();
  fireEvent.click(switchFor('Atualizar entrega pelo QR Code'));
  expect(updateOrderAutomation).toHaveBeenCalledWith(OFF);
  await screen.findByText('Alterações salvas.');
  expect(switchFor('Permitir que o entregador conclua o pedido')).not.toBeChecked();
  expect(switchFor('Permitir que o entregador conclua o pedido')).toBeDisabled();
});

test('erro ao salvar volta o switch e mostra a mensagem', async () => {
  updateOrderAutomation.mockRejectedValue({ response: { data: { message: 'Sem permissão para alterar.' } } });
  render(<OrderAutomationSection />);
  await waitFor(() => expect(switchFor('Atualizar entrega pelo QR Code')).toBeEnabled());
  fireEvent.click(switchFor('Atualizar entrega pelo QR Code'));
  expect(await screen.findByText('Sem permissão para alterar.')).toBeInTheDocument();
  expect(switchFor('Atualizar entrega pelo QR Code')).not.toBeChecked();
});

test('falha ao carregar oferece tentar de novo', async () => {
  getOrderAutomation.mockRejectedValueOnce(new Error('offline'));
  render(<OrderAutomationSection />);
  expect(await screen.findByText('Não foi possível carregar a automação de pedidos.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  await waitFor(() => expect(switchFor('Aceitar pedidos automaticamente')).toBeInTheDocument());
});

test('loja sem iFood não vê a chamada automática do entregador', async () => {
  render(<OrderAutomationSection />);
  await waitFor(() => expect(switchFor('Aceitar pedidos automaticamente')).toBeEnabled());
  expect(screen.queryByText(DRIVER)).not.toBeInTheDocument();
});

test('entregador iFood depende do aceite e salva preço máximo e preparo', async () => {
  fetchIfoodEntregaAvailability.mockResolvedValue(true);
  render(<OrderAutomationSection />);
  await waitFor(() => expect(switchFor(DRIVER)).toBeDisabled());
  fireEvent.click(switchFor('Aceitar pedidos automaticamente'));
  await waitFor(() => expect(switchFor(DRIVER)).toBeEnabled());
  fireEvent.click(switchFor(DRIVER));
  await waitFor(() => expect(updateOrderAutomation).toHaveBeenLastCalledWith({ ...OFF, autoAcceptOrders: true, ifoodDriverAuto: true }));
  await screen.findByText('Alterações salvas.');

  const cost = screen.getByLabelText('Preço máximo da entrega (R$)');
  fireEvent.change(cost, { target: { value: 'abc' } });
  fireEvent.blur(cost);
  expect(updateOrderAutomation).toHaveBeenCalledTimes(2);
  expect(screen.getByText(/Informe um preço entre/)).toBeInTheDocument();

  fireEvent.change(cost, { target: { value: '18,50' } });
  fireEvent.blur(cost);
  await waitFor(() => expect(updateOrderAutomation).toHaveBeenLastCalledWith({
    ...OFF, autoAcceptOrders: true, ifoodDriverAuto: true, ifoodDriverMaxCost: 18.5,
  }));
  await screen.findByText('Alterações salvas.');

  fireEvent.click(switchFor('Aceitar pedidos automaticamente'));
  await waitFor(() => expect(switchFor(DRIVER)).not.toBeChecked());
});

test('sem pagamento online, a chamada do entregador iFood não liga e mostra o motivo', async () => {
  fetchIfoodEntregaAvailability.mockResolvedValue(true);
  getOrderAutomation.mockResolvedValue({ ...OFF, autoAcceptOrders: true });
  const message = 'Para usar o entregador iFood, ative antes o pagamento online (Pix ou cartão) nas entregas do delivery.';
  updateOrderAutomation.mockRejectedValue({ response: { data: { message } } });
  render(<OrderAutomationSection />);
  expect(await screen.findByText(/Exige pagamento online/)).toBeInTheDocument();
  await waitFor(() => expect(switchFor(DRIVER)).toBeEnabled());
  fireEvent.click(switchFor(DRIVER));
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(switchFor(DRIVER)).not.toBeChecked();
});
