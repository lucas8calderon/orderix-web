import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { MasterGrowth, triggerLabel } from './MasterGrowth';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() }));
jest.mock('../../../services/apiConfig', () => ({}));

const row = {
  trigger: 'GOAL_50', generated: 12, shown: 10, dismissed: 6, offers: 8, clicks: 4, views: 3, started: 2, paid: 1, activated: 1,
  tips: 0, mrr: 19.99, clickRate: 50, conversionRate: 12.5,
};
const overview = {
  settings: {
    enabled: false, rolloutMode: 'SELECTED', goalsEnabled: true, monthCloseEnabled: true, offersEnabled: true, renewalOfferEnabled: true,
    recoveryOfferEnabled: false, offerIntervalDays: 7, promptGapHours: 4, monthCloseDays: 10, attributionDays: 14,
    milestones: [{ percent: 50, enabled: true, offer: true }],
    recapsEnabled: true, recapFrequency: 'ALL', achievementsEnabled: true, insightsEnabled: true, maxInsights: 3,
    achievements: [{ code: 'FIRST_STEPS', title: 'Primeiros passos', metric: 'ORDERS', threshold: 10, recurrence: 'ONCE', category: 'ORDERS', enabled: true }],
  },
  engagement: { recaps: [{ kind: 'MONTH', created: 4, opened: 2, finished: 1, completionRate: 50 }], achievements: 7, insightsSeen: 9, insightsActed: 3, insightsDismissed: 1, shares: [{ format: 'FEED', exported: 6, started: 2, stores: 3 }] },
  experiments: [
    { id: 2, name: 'Convite novo', reason: 'CHANNELS', titleB: 'Título novo', textB: 'Texto novo', shareB: 50, status: 'DRAFT', results: [] },
    { id: 1, name: 'Convite curto', reason: 'ATTENDANCE', titleB: 'Atenda', textB: 'Na hora', shareB: 50, status: 'RUNNING', results: [{ variant: 'A', stores: 5, offers: 5, clicks: 1, activated: 0 }, { variant: 'B', stores: 4, offers: 0, clicks: 0, activated: 0 }] },
  ],
  eligibleStores: 3, total: { ...row, trigger: 'TOTAL' }, triggers: [row], months: [{ month: '2026-12', started: 2, activated: 1 }],
  stores: [{ storeId: 1, storeName: 'Hamburgueria Azul', plan: 'PLAN_02', choice: null, included: false, goal: 5000 }],
};

beforeEach(() => {
  axios.get.mockReset().mockResolvedValue({ data: overview });
  axios.put.mockReset().mockResolvedValue({});
  axios.post.mockReset().mockResolvedValue({});
});

test('mostra o funil, o resultado por gatilho e a receita atribuída', async () => {
  render(<MasterGrowth />);
  expect(await screen.findByText('Funil de conversão')).toBeInTheDocument();
  expect(screen.getByTitle('Oferta exibida: 8')).toBeInTheDocument();
  expect(screen.getByTitle('Módulo ativado: 1')).toBeInTheDocument();
  expect(screen.getByRole('cell', { name: '50% da meta' })).toBeInTheDocument();
  expect(screen.getAllByText(/19,99/).length).toBeGreaterThan(0);
  expect(triggerLabel('RENEWAL')).toBe('Renovação');
});

test('liga o motor e salva números como números', async () => {
  render(<MasterGrowth />);
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Motor de crescimento ligado' }));
  fireEvent.change(screen.getByLabelText('Dias entre ofertas'), { target: { value: '15' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar configuração' }));
  await waitFor(() => expect(axios.put).toHaveBeenCalledWith('/api/admin/billing/growth/settings',
    expect.objectContaining({ enabled: true, offerIntervalDays: 15, milestones: [{ percent: 50, enabled: true, offer: true }] })));
  expect(await screen.findByText('Configuração salva.')).toBeInTheDocument();
});

test('escolhe a loja participante e mostra o erro do servidor', async () => {
  render(<MasterGrowth />);
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Participação de Hamburgueria Azul/ }));
  axios.put.mockRejectedValueOnce({ response: { data: { message: 'Loja não encontrada.' } } });
  fireEvent.click(await screen.findByRole('option', { name: 'Participa' }));
  expect(await screen.findByText('Loja não encontrada.')).toBeInTheDocument();
  expect(axios.put).toHaveBeenCalledWith('/api/admin/billing/growth/stores/1', { enabled: true });
});

test('arte salva não é tratada como publicação', async () => {
  render(<MasterGrowth />);
  expect(await screen.findByText(/não confirma que a arte foi publicada/)).toBeInTheDocument();
  expect(screen.getByRole('row', { name: 'Feed 6 2 3' })).toBeInTheDocument();
});

test('teste A/B mostra o resultado, inicia, encerra e cria rascunho com o texto atual à vista', async () => {
  render(<MasterGrowth />);
  expect(await screen.findByRole('row', { name: 'A (atual) 5 5 1 20% 0' })).toBeInTheDocument();
  expect(screen.getByRole('row', { name: 'B 4 0 0 — 0' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar' }));
  await waitFor(() => expect(axios.post).toHaveBeenLastCalledWith('/api/admin/billing/growth/experiments/2/start'));
  await screen.findByText('Teste iniciado.');
  fireEvent.click(screen.getByRole('button', { name: 'Encerrar' }));
  await screen.findByText('Teste encerrado.');

  fireEvent.click(screen.getByRole('button', { name: 'Novo teste' }));
  expect(screen.getByText(/O Weper Connect responde quem chama/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Nome do teste'), { target: { value: 'Mais direto' } });
  fireEvent.change(screen.getByLabelText('Título B'), { target: { value: 'Responda na hora' } });
  fireEvent.change(screen.getByLabelText('Texto B'), { target: { value: 'Texto do teste' } });
  fireEvent.change(screen.getByLabelText('% de lojas com o B'), { target: { value: '30' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
  await waitFor(() => expect(axios.post).toHaveBeenLastCalledWith('/api/admin/billing/growth/experiments',
    { name: 'Mais direto', reason: 'ATTENDANCE', titleB: 'Responda na hora', textB: 'Texto do teste', shareB: 30 }));
  await waitFor(() => expect(screen.queryByLabelText('Título B')).not.toBeInTheDocument());
});
