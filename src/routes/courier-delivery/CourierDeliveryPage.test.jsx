import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CourierDeliveryPage, { COURIER_TEXT } from './CourierDeliveryPage';
import { completeDeliveryRun, getDeliveryRun, startDeliveryRun } from '../../services/deliveryRunApi';
import { courierGoogleMapsUrl, courierWazeUrl } from './courierDeliveryLinks';
import { isMarketingPath } from '../../services/metaPixel';
import { isCommercialPath } from '../../analytics/analyticsEvents';

jest.mock('../../services/deliveryRunApi', () => ({
  ...jest.requireActual('../../services/deliveryRunApi'),
  getDeliveryRun: jest.fn(),
  startDeliveryRun: jest.fn(),
  completeDeliveryRun: jest.fn(),
}));

const TOKEN = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNO12';

const READY = {
  state: 'READY_TO_START',
  storeName: 'Weper Burger',
  orderNumber: '1048',
  trackingStatus: 'IN_PREPARATION',
  customerName: 'João S.',
  address: {
    street: 'Rua das Flores', number: '120', neighborhood: 'Centro', city: 'Itaquaquecetuba', state: 'SP',
    navigationQuery: 'Rua das Flores, 120, Centro, Itaquaquecetuba - SP',
  },
  payment: { label: 'Pago online', paid: true, amountToCollect: 0 },
  actionsEnabled: true,
  completionEnabled: true,
  canStart: true,
  canComplete: false,
};

const IN_ROUTE = { ...READY, state: 'IN_ROUTE', trackingStatus: 'OUT_FOR_DELIVERY', canStart: false, canComplete: true };

function renderAt(token = TOKEN) {
  return render(
    <MemoryRouter initialEntries={[`/entrega/${token}`]}>
      <Routes>
        <Route path="/entrega/:token" element={<CourierDeliveryPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  getDeliveryRun.mockResolvedValue({ data: READY });
});

afterEach(() => {
  jest.useRealTimers();
});

test('etapa 1: abre sem mudar nada, mostra o pedido e confirma a saída pelo bottom sheet', async () => {
  startDeliveryRun.mockResolvedValue({ data: IN_ROUTE });
  renderAt();
  expect(await screen.findByRole('heading', { name: 'Pronto para sair?' })).toBeInTheDocument();
  expect(screen.getByText('Confirme a saída para avisar o cliente que seu pedido está a caminho.')).toBeInTheDocument();
  expect(screen.getByText('Pedido #1048')).toBeInTheDocument();
  expect(screen.getByText('Em produção')).toBeInTheDocument();
  expect(screen.getByText('João S.')).toBeInTheDocument();
  expect(screen.getByText('Pago online')).toBeInTheDocument();
  expect(screen.getByText('Tecnologia Weper • Do pedido ao resultado')).toBeInTheDocument();
  expect(startDeliveryRun).not.toHaveBeenCalled();
  expect(document.querySelector('meta[name="robots"]').getAttribute('content')).toBe('noindex, nofollow');
  expect(document.querySelector('meta[name="referrer"]').getAttribute('content')).toBe('no-referrer');

  fireEvent.click(screen.getByRole('button', { name: 'Iniciar entrega' }));
  expect(await screen.findByText('Confirma a saída do pedido?')).toBeInTheDocument();
  expect(screen.getByText('O status será atualizado automaticamente e o cliente poderá acompanhar a entrega.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Sim, estou a caminho.' }));

  expect(await screen.findByRole('heading', { name: 'Entrega em andamento' })).toBeInTheDocument();
  expect(startDeliveryRun).toHaveBeenCalledTimes(1);
  expect(startDeliveryRun.mock.calls[0][0]).toBe(TOKEN);
  expect(startDeliveryRun.mock.calls[0][1]).toEqual(expect.any(String));
  expect(screen.getByText('O cliente já foi informado que seu pedido está a caminho. Boa entrega!')).toBeInTheDocument();
});

test('etapa 2: Maps e Waze sem o token; confirmar entrega leva à tela de sucesso', async () => {
  getDeliveryRun.mockResolvedValue({ data: IN_ROUTE });
  completeDeliveryRun.mockResolvedValue({ data: { state: 'DELIVERED', storeName: 'Weper Burger' } });
  renderAt();
  expect(await screen.findByRole('heading', { name: 'Entrega em andamento' })).toBeInTheDocument();
  const maps = screen.getByRole('link', { name: /Abrir no Google Maps/ });
  const waze = screen.getByRole('link', { name: /Abrir no Waze/ });
  [maps, waze].forEach((link) => {
    expect(link.getAttribute('href')).not.toContain(TOKEN);
    expect(link.getAttribute('rel')).toContain('noreferrer');
  });

  fireEvent.click(screen.getByRole('button', { name: 'Confirmar entrega' }));
  expect(await screen.findByText('Pedido entregue?')).toBeInTheDocument();
  expect(screen.getByText('Confirme que o pedido foi entregue ao cliente. Essa ação finalizará o pedido.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Sim, pedido entregue.' }));
  expect(await screen.findByRole('heading', { name: 'Entrega concluída com sucesso!' })).toBeInTheDocument();
  expect(screen.getByText('Obrigado pelo seu trabalho. Tenha um excelente dia e boas entregas!')).toBeInTheDocument();
  expect(completeDeliveryRun).toHaveBeenCalledTimes(1);
});

test('sem a opção de conclusão, não há botão Confirmar entrega', async () => {
  getDeliveryRun.mockResolvedValue({ data: { ...IN_ROUTE, completionEnabled: false, canComplete: false } });
  renderAt();
  await screen.findByRole('heading', { name: 'Entrega em andamento' });
  expect(screen.queryByRole('button', { name: 'Confirmar entrega' })).not.toBeInTheDocument();
});

test('falha de rede mantém a tela, mostra a mensagem e repete a mesma chave', async () => {
  startDeliveryRun
    .mockRejectedValueOnce(new Error('Network Error'))
    .mockResolvedValueOnce({ data: IN_ROUTE });
  renderAt();
  fireEvent.click(await screen.findByRole('button', { name: 'Iniciar entrega' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Sim, estou a caminho.' }));
  expect((await screen.findAllByText(COURIER_TEXT.network)).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: 'Sim, estou a caminho.' }));
  await screen.findByRole('heading', { name: 'Entrega em andamento' });
  expect(startDeliveryRun.mock.calls[1][1]).toBe(startDeliveryRun.mock.calls[0][1]);
});

test('botão fica desabilitado enquanto a requisição está em andamento', async () => {
  let resolve;
  startDeliveryRun.mockReturnValue(new Promise((r) => { resolve = r; }));
  renderAt();
  fireEvent.click(await screen.findByRole('button', { name: 'Iniciar entrega' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Sim, estou a caminho.' }));
  expect(screen.getByRole('button', { name: 'Atualizando…' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
  await act(async () => { resolve({ data: IN_ROUTE }); });
  expect(startDeliveryRun).toHaveBeenCalledTimes(1);
});

test('pedido cancelado, link inválido e pedido já entregue', async () => {
  getDeliveryRun.mockResolvedValueOnce({ data: { state: 'CANCELLED', storeName: 'Weper Burger' } });
  const { unmount } = renderAt();
  expect(await screen.findByText(COURIER_TEXT.cancelled)).toBeInTheDocument();
  unmount();

  getDeliveryRun.mockRejectedValueOnce({ response: { status: 404 } });
  const second = renderAt();
  expect(await screen.findByText(COURIER_TEXT.unavailable)).toBeInTheDocument();
  second.unmount();

  getDeliveryRun.mockClear();
  const third = renderAt('curto');
  expect(await screen.findByText(COURIER_TEXT.unavailable)).toBeInTheDocument();
  expect(getDeliveryRun).not.toHaveBeenCalled();
  third.unmount();

  getDeliveryRun.mockResolvedValueOnce({ data: { state: 'DELIVERED', storeName: 'Weper Burger' } });
  renderAt();
  expect(await screen.findByRole('heading', { name: 'Pedido já entregue' })).toBeInTheDocument();
  expect(screen.queryByText('João S.')).not.toBeInTheDocument();
});

test('automação desligada no meio da entrega bloqueia a ação e recarrega o estado', async () => {
  startDeliveryRun.mockRejectedValueOnce({ response: { status: 409, data: { message: COURIER_TEXT.actionsDisabled } } });
  getDeliveryRun
    .mockResolvedValueOnce({ data: READY })
    .mockResolvedValue({ data: { ...READY, actionsEnabled: false, canStart: false } });
  renderAt();
  fireEvent.click(await screen.findByRole('button', { name: 'Iniciar entrega' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Sim, estou a caminho.' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Iniciar entrega' })).toBeDisabled());
  expect(screen.getAllByText(COURIER_TEXT.actionsDisabled).length).toBeGreaterThan(0);
  expect(getDeliveryRun).toHaveBeenCalledTimes(2);
});

test('mudança feita no painel aparece ao voltar para a página', async () => {
  renderAt();
  await screen.findByRole('heading', { name: 'Pronto para sair?' });
  getDeliveryRun.mockResolvedValue({ data: IN_ROUTE });
  await act(async () => { window.dispatchEvent(new Event('focus')); });
  expect(await screen.findByRole('heading', { name: 'Entrega em andamento' })).toBeInTheDocument();
});

test('pagamento pendente aguarda a liberação', async () => {
  getDeliveryRun.mockResolvedValue({ data: { ...READY, state: 'WAITING_PAYMENT', canStart: false, payment: { label: 'Pix', paid: false, amountToCollect: 0 } } });
  renderAt();
  expect(await screen.findByText(/aguarda a confirmação do pagamento/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Iniciar entrega' })).toBeDisabled();
});

test('links de navegação preferem coordenadas e nunca levam outro dado', () => {
  const withCoords = { latitude: -23.5, longitude: -46.3, navigationQuery: 'Rua A, 1' };
  expect(courierGoogleMapsUrl(withCoords)).toBe('https://www.google.com/maps/dir/?api=1&destination=-23.5%2C-46.3&travelmode=driving');
  expect(courierWazeUrl(withCoords)).toBe('https://www.waze.com/ul?ll=-23.5%2C-46.3&navigate=yes');
  expect(courierWazeUrl({ navigationQuery: 'Rua A, 1' })).toBe('https://www.waze.com/ul?q=Rua%20A%2C%201&navigate=yes');
  expect(courierGoogleMapsUrl({})).toBe('');
});

test('a página do entregador fica fora do pixel e do analytics', () => {
  expect(isMarketingPath(`/entrega/${TOKEN}`)).toBe(false);
  expect(isCommercialPath(`/entrega/${TOKEN}`)).toBe(false);
});
