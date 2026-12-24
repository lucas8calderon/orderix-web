import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { GrowthPrompt } from './GrowthPrompt';
import { promptCopy } from './growthCopy';
import { useGrowthPrompt } from './useGrowthPrompt';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }));
jest.mock('../../../services/apiConfig', () => ({}));

const half = {
  id: 9, type: 'GOAL_MILESTONE', milestone: 50, month: '2026-12-01', goal: 5000, revenue: 2500, percent: 50,
  remaining: 2500, surplus: 0, averageTicket: 30, missingOrders: 84, offer: { reason: 'ATTENDANCE', monthlyPrice: 19.99 },
};
const closing = {
  ...half, id: 10, type: 'MONTH_CLOSED', milestone: 0, revenue: 4250, percent: 85, remaining: 750, missingOrders: 25,
  offer: { reason: 'GOAL_GAP', monthlyPrice: 19.99 },
};
const interactions = () => axios.post.mock.calls.filter(([url]) => url.endsWith('/interactions')).map(([, body]) => [body.action, body.promptId]);

function Where() {
  const location = useLocation();
  return <p>{`${location.pathname} ${location.state?.growthPromptId || ''}`}</p>;
}
function show(prompt, props = {}) {
  const onClose = jest.fn();
  render(
    <MemoryRouter initialEntries={['/app/dashboard']}>
      <GrowthPrompt prompt={prompt} onClose={onClose} {...props} />
      <Routes><Route path="*" element={<Where />} /></Routes>
    </MemoryRouter>,
  );
  return onClose;
}

beforeEach(() => {
  [axios.get, axios.post, axios.put].forEach((mock) => mock.mockReset().mockResolvedValue({ data: null }));
});

test('metade da meta mostra números reais e leva à página do Connect com a origem', () => {
  const onClose = show(half);
  expect(screen.getByRole('dialog', { name: 'Você chegou à metade!' })).toBeInTheDocument();
  expect(screen.getByText(/19,99\/mês/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Conhecer o Weper Connect' }));
  expect(onClose).toHaveBeenCalled();
  expect(interactions()).toEqual([['OFFER_CLICKED', 9]]);
  expect(screen.getByText('/app/whatsapp 9')).toBeInTheDocument();
});

test('sem oferta nada é vendido; 25% e 90% não abrem janela', () => {
  show({ ...half, milestone: 25, percent: 25, offer: undefined });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('status', { name: 'Seu mês começou bem!' })).toBeInTheDocument();
  expect(screen.queryByText(/Connect/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Fechar aviso' }));
  expect(interactions()).toEqual([['DISMISSED', 9]]);
});

test('fechamento é acolhedor e estima os pedidos que faltaram', () => {
  show(closing);
  expect(screen.getByRole('heading', { name: 'Você está no caminho certo. Vamos ainda mais longe?' })).toBeInTheDocument();
  expect(screen.getByText(/cerca de 25 pedidos a mais/)).toBeInTheDocument();
  expect(screen.getByText('Ticket médio')).toBeInTheDocument();
});

test('fechamento sem ticket não inventa estimativa', () => {
  show({ ...closing, percent: 0, revenue: 0, averageTicket: undefined, missingOrders: undefined, offer: undefined });
  expect(screen.queryByText(/pedidos a mais/)).not.toBeInTheDocument();
  expect(screen.queryByText('Ticket médio')).not.toBeInTheDocument();
});

test('faixas do fechamento e marcos configuráveis têm texto próprio', () => {
  const title = (percent) => promptCopy({ type: 'MONTH_CLOSED', percent }).title;
  expect([29.9, 30, 69.9, 70, 89.9, 90].map((value) => title(value).slice(0, 12))).toEqual(
    ['Vamos constr', 'Vamos aceler', 'Vamos aceler', 'Você está no', 'Você está no', 'Faltou muito'],
  );
  expect(promptCopy({ ...half, milestone: 60 }).title).toBe('Você já passou da metade!');
});

test('meta alcançada por quem tem o módulo convida a definir nova meta, sem mudar nada sozinho', () => {
  const onNewGoal = jest.fn();
  show({ ...half, milestone: 100, percent: 110, revenue: 5500, remaining: 0, surplus: 500, reachedOn: '2026-12-20', offer: undefined, tip: 'NEW_GOAL' }, { onNewGoal });
  expect(screen.getByText('20/12/2026')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Definir nova meta' }));
  expect(onNewGoal).toHaveBeenCalled();
  expect(axios.put).not.toHaveBeenCalled();
});

test('a loja pode recusar ofertas', () => {
  show(half);
  fireEvent.click(screen.getByRole('button', { name: 'Não quero receber ofertas' }));
  expect(axios.put).toHaveBeenCalledWith('/api/billing/growth/preferences', { commercialMessages: false });
});

function Probe({ enabled }) {
  const { prompt } = useGrowthPrompt(enabled);
  return <p>{prompt ? `aviso ${prompt.id}` : 'nada'}</p>;
}

test('só mostra o aviso que o servidor reservou para este aparelho', async () => {
  const { rerender, unmount } = render(<Probe enabled={false} />);
  expect(axios.post).not.toHaveBeenCalled();
  axios.post.mockImplementation((url) => Promise.resolve({ data: url.endsWith('/next') ? { id: 9 } : half }));
  rerender(<Probe enabled />);
  expect(await screen.findByText('aviso 9')).toBeInTheDocument();
  unmount();

  axios.post.mockReset();
  axios.post.mockImplementation((url) => Promise.resolve(url.endsWith('/next') ? { data: { id: 9 } } : { status: 204, data: '' }));
  render(<Probe enabled />);
  await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(2));
  expect(screen.getByText('nada')).toBeInTheDocument();
});

test('falha do serviço não derruba o painel', async () => {
  axios.post.mockRejectedValue(new Error('fora do ar'));
  render(<Probe enabled />);
  await waitFor(() => expect(axios.post).toHaveBeenCalled());
  expect(screen.getByText('nada')).toBeInTheDocument();
});
