import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import GrowthCenter from './GrowthCenter';
import { GrowthInsights } from './GrowthInsights';
import { GrowthPrompt } from './GrowthPrompt';
import { RecapDialog } from './RecapDialog';
import { insightCopy, monthSlides, suggestionText, weekRows } from './recapCopy';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }));
jest.mock('../../../services/apiConfig', () => ({}));

const month = {
  id: 5, promptId: 40, kind: 'MONTH', lastSlide: 0, finished: false, connectAllowed: false,
  productImage: 'https://img.test/x.jpg', offer: { reason: 'ATTENDANCE', monthlyPrice: 19.99 },
  recap: {
    from: '2026-11-01', to: '2026-11-30', revenue: 1100, orders: 13, averageTicket: 84.62, change: 37.5,
    product: { id: 3, name: 'X-Bacon', quantity: 20, revenue: 400 }, bestDay: { date: '2026-11-14', orders: 2, revenue: 600 },
    peak: { fromHour: 19, toHour: 21, percent: 77 }, customers: { returning: 1, fresh: 1 },
    goal: { month: '2026-11-01', goal: 1000, revenue: 1100, percent: 110, remaining: 0 },
    achievements: [{ code: 'FIRST_STEPS', title: 'Primeiros passos', metric: 'ORDERS', amount: 10, unlockedOn: '2026-11-10' }],
  },
};
const bare = {
  ...month, offer: undefined, productImage: undefined,
  recap: { from: '2026-01-01', to: '2026-01-31', revenue: 80, orders: 1, averageTicket: 80, customers: { returning: 0, fresh: 0 } },
};
const week = {
  id: 6, promptId: 41, kind: 'WEEK', lastSlide: 0, finished: false, connectAllowed: false,
  recap: {
    from: '2026-12-07', to: '2026-12-13', revenue: 450, orders: 3, averageTicket: 150, change: -10,
    product: { name: 'X-Salada', quantity: 3, revenue: 75 }, bestDay: { date: '2026-12-08', orders: 1, revenue: 300 },
    goal: { month: '2026-12-01', goal: 1000, revenue: 500, percent: 50, remaining: 500, percentBefore: 5 },
    suggestion: { type: 'GOAL_GAP', amount: 500, orders: 4 },
  },
};
const center = {
  current: { month: '2026-12-01', goal: 1000, revenue: 500, orders: 4, percent: 50, remaining: 500, change: 12.5 },
  evolution: [{ month: '2026-11-01', orders: 13, revenue: 1100 }, { month: '2026-12-01', orders: 4, revenue: 500 }],
  recaps: [{ id: 5, kind: 'MONTH', from: '2026-11-01', to: '2026-11-30', revenue: 1100, orders: 13, opened: true, finished: false }],
  achievements: [
    { code: 'FIRST_STEPS', title: 'Primeiros passos', metric: 'ORDERS', threshold: 10, recurrence: 'ONCE', category: 'ORDERS', unlocked: true, unlockedOn: '2026-11-10', amount: 10, times: 1, progress: 17 },
    { code: 'HUNDRED_ORDERS', title: 'Centenário', metric: 'ORDERS', threshold: 100, recurrence: 'ONCE', category: 'ORDERS', unlocked: false, times: 0, progress: 17 },
    { code: 'DAILY_RECORD', title: 'Novo recorde', metric: 'DAILY_REVENUE', threshold: 7, recurrence: 'RECORD', category: 'RECORD', unlocked: false, times: 0 },
  ],
  insights: [{ id: 8, type: 'CHANNELS', priority: 40, seen: false, data: { action: 'CONNECT_OFFER' } }],
  connect: { allowed: false, offerAvailable: true, monthlyPrice: 19.99 },
};
let opened;
const posts = () => axios.post.mock.calls.map(([url, body]) => [url.replace('/api/billing/growth', ''), body?.action, body?.promptId ?? body?.trigger]);
const progress = () => axios.put.mock.calls.map(([, body]) => [body.slide, body.finished]);

function Where() {
  const { pathname, state } = useLocation();
  return <p>{`${pathname} ${state?.growthPromptId || state?.growthTrigger || ''}`}</p>;
}
function show(node) {
  render(<MemoryRouter initialEntries={['/app/dashboard']}>{node}<Routes><Route path="*" element={<Where />} /></Routes></MemoryRouter>);
}

beforeEach(() => {
  opened = month;
  axios.get.mockReset().mockImplementation((url) => Promise.resolve({
    data: url.endsWith('/overview') ? center : url.endsWith('/insights') ? center.insights : url.endsWith('/goal') ? { target: 1000, current: 500 } : null,
  }));
  axios.post.mockReset().mockImplementation((url) => Promise.resolve({ data: url.endsWith('/open') ? opened : null }));
  axios.put.mockReset().mockResolvedValue({ data: null });
});

test('mês completo gera os 11 stories na ordem e mês pobre pula o que não existe', () => {
  expect(monthSlides(month).map((slide) => slide.key)).toEqual(['opening', 'revenue', 'orders', 'product', 'bestDay', 'peak',
    'customers', 'goal', 'achievements', 'offer', 'end']);
  expect(monthSlides(bare).map((slide) => slide.key)).toEqual(['opening', 'revenue', 'orders', 'end']);
  const [, revenue] = monthSlides(bare);
  expect(revenue.text).toBeNull();
});

test('queda é dita sem fingir crescimento, e janeiro compara com dezembro', () => {
  const text = (change) => monthSlides({ ...bare, recap: { ...bare.recap, change } })[1].text;
  expect(text(-25)).toMatch(/^Foram 25% a menos que dezembro/);
  expect(text(10)).toBe('Você faturou 10% a mais que dezembro.');
  expect(text(0)).toBe('O mesmo faturamento de dezembro.');
});

test('meta não alcançada mostra quanto faltou; quem tem o módulo vê resultados, não oferta', () => {
  const slides = monthSlides({
    ...month, offer: undefined, connectAllowed: true,
    recap: { ...month.recap, goal: { ...month.recap.goal, percent: 55, remaining: 900 }, connect: { messages: 42, marketplaces: [{ origin: 'IFOOD', orders: 3, revenue: 90 }] } },
  });
  const find = (key) => slides.find((slide) => slide.key === key);
  expect(find('goal').title).toMatch(/Um novo mês, novas oportunidades/);
  expect(find('goal').celebrate).toBe(false);
  expect(find('connect').rows.map(([label]) => label)).toEqual(['WhatsApp', 'iFood']);
  expect(find('offer')).toBeUndefined();
});

test('navega por botão, teclado e gesto, guarda a posição e conclui no fim', async () => {
  const onClose = jest.fn();
  show(<RecapDialog id={5} onClose={onClose} />);
  const stories = await screen.findByRole('group', { name: 'novembro de 2026' });
  expect(screen.getByRole('heading', { name: /Olha só/ })).toHaveFocus();
  expect(screen.getByRole('button', { name: 'Voltar' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Avançar' }));
  expect(screen.getByRole('heading', { name: /esforço virou resultado/ })).toHaveFocus();
  fireEvent.keyDown(stories, { key: 'ArrowRight' });
  fireEvent.keyDown(stories, { key: 'ArrowLeft' });
  const swipe = (from, to) => {
    fireEvent.touchStart(stories, { touches: [{ clientX: from, clientY: 10 }] });
    fireEvent.touchEnd(stories, { changedTouches: [{ clientX: to, clientY: 14 }] });
  };
  swipe(300, 100);
  expect(screen.getByRole('img', { name: 'Story 3 de 11' })).toBeInTheDocument();
  swipe(100, 110); // toque curto não troca
  expect(screen.getByRole('img', { name: 'Story 3 de 11' })).toBeInTheDocument();
  expect(progress()).toEqual([[1, false], [2, false], [1, false], [2, false]]);
  for (let i = 0; i < 8; i += 1) fireEvent.keyDown(stories, { key: 'ArrowRight' });
  expect(progress().pop()).toEqual([10, true]);
  expect(screen.getByText('Weper — Do pedido ao resultado.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Compartilhar/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Rever retrospectiva' }));
  expect(screen.getByRole('heading', { name: /Olha só/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Fechar retrospectiva' }));
  expect(onClose).toHaveBeenCalled();
});

test('retoma onde parou e mede a oferta só quando ela aparece', async () => {
  opened = { ...month, lastSlide: 8 };
  const onClose = jest.fn();
  show(<RecapDialog id={5} onClose={onClose} />);
  await screen.findByRole('heading', { name: /conquista/ });
  expect(posts().map(([url]) => url)).toEqual(['/recaps/5/open']);
  fireEvent.click(screen.getByRole('button', { name: 'Avançar' }));
  expect(screen.getByText(/19,99\/mês/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Conhecer o Weper Connect' }));
  await waitFor(() => expect(posts().slice(1)).toEqual([['/interactions', 'OFFER_SHOWN', 40], ['/interactions', 'OFFER_CLICKED', 40]]));
  expect(screen.getByText('/app/whatsapp 40')).toBeInTheDocument();
});

test('foto quebrada some e falha ao abrir não trava o painel', async () => {
  opened = { ...month, lastSlide: 3 };
  const { unmount } = render(<MemoryRouter><RecapDialog id={5} onClose={() => {}} /></MemoryRouter>);
  await screen.findByText('X-Bacon');
  // Imagem decorativa, sem texto alternativo para buscar.
  /* eslint-disable testing-library/no-node-access */
  fireEvent.error(document.querySelector('.recap__photo'));
  expect(document.querySelector('.recap__photo')).toBeNull();
  /* eslint-enable testing-library/no-node-access */
  unmount();
  axios.post.mockRejectedValue(new Error('fora'));
  render(<MemoryRouter><RecapDialog id={5} onClose={() => {}} /></MemoryRouter>);
  expect(await screen.findByText(/continua salva no Meu Crescimento/)).toBeInTheDocument();
});

test('semana é compacta: seis indicadores, sugestão e nenhuma oferta', async () => {
  opened = week;
  show(<RecapDialog id={6} kind="WEEK" onClose={() => {}} />);
  expect(await screen.findByText('Semana de 07/12 a 13/12')).toBeInTheDocument();
  expect(weekRows(week.recap).map(([label]) => label)).toEqual(['Pedidos', 'Ticket médio', 'Mais vendido', 'Melhor dia', 'Meta de dezembro']);
  expect(screen.getByText('10% a menos que na semana anterior')).toBeInTheDocument();
  expect(screen.getByText('terça-feira')).toBeInTheDocument();
  expect(suggestionText(week.recap)).toMatch(/cerca de 4 pedidos/);
  expect(screen.queryByText(/Connect/)).not.toBeInTheDocument();
  await waitFor(() => expect(progress()).toEqual([[0, true]]));
});

test('convite não abre nada sozinho e conquista leva ao Meu Crescimento', async () => {
  const onClose = jest.fn();
  show(<GrowthPrompt prompt={{ id: 40, type: 'MONTH_RECAP', month: '2026-11-01', recapId: 5 }} onClose={onClose} />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(axios.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Ver retrospectiva' }));
  expect(await screen.findByRole('group', { name: 'novembro de 2026' })).toBeInTheDocument();

  show(<GrowthPrompt prompt={{ id: 42, type: 'ACHIEVEMENT', achievements: month.recap.achievements }} onClose={onClose} />);
  const dialog = screen.getByRole('dialog', { name: 'Conquista desbloqueada!' });
  expect(within(dialog).getByText('10 pedidos realizados')).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Ver minhas conquistas' }));
  expect(screen.getAllByText('/app/crescimento')).not.toHaveLength(0);
});

test('Meu Crescimento reúne meta, retrospectivas, conquistas, evolução e sugestões', async () => {
  show(<GrowthCenter />);
  expect(await screen.findByRole('heading', { name: 'Meu Crescimento' })).toBeInTheDocument();
  expect(screen.getByRole('progressbar', { name: 'Progresso da meta' })).toHaveAttribute('aria-valuenow', '50');
  expect(screen.getByText(/12,5% acima do mesmo período/)).toBeInTheDocument();
  expect(screen.getByText('1 de 3')).toBeInTheDocument();
  expect(screen.getByRole('progressbar', { name: 'Progresso de Centenário' })).toHaveAttribute('aria-valuenow', '17');
  expect(screen.queryByRole('progressbar', { name: 'Progresso de Novo recorde' })).not.toBeInTheDocument();
  expect(screen.getByRole('row', { name: /dezembro até agora/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /novembro de 2026.*Continuar/ }));
  await screen.findByRole('group', { name: 'novembro de 2026' });
  fireEvent.click(screen.getByRole('button', { name: 'Fechar retrospectiva' }));
  await waitFor(() => expect(axios.get.mock.calls.filter(([url]) => url.endsWith('/overview'))).toHaveLength(2));
});

test('sugestão marca vista uma vez, leva a origem ao Connect e pode ser dispensada', async () => {
  show(<GrowthInsights />);
  await screen.findByText('Venda em mais canais');
  await waitFor(() => expect(posts()).toHaveLength(2));
  fireEvent.click(screen.getByRole('button', { name: 'Conhecer o Weper Connect' }));
  expect(posts()).toEqual([['/insights/8/actions', 'SEEN', undefined], ['/interactions', 'OFFER_SHOWN', 'INSIGHT_CHANNELS'],
    ['/insights/8/actions', 'ACTED', undefined], ['/interactions', 'OFFER_CLICKED', 'INSIGHT_CHANNELS']]);
  expect(screen.getByText('/app/whatsapp INSIGHT_CHANNELS')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Dispensar: Venda em mais canais' }));
  expect(screen.queryByText('Venda em mais canais')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ver Meu Crescimento' })).toBeInTheDocument();
});

test('domingo é o sétimo dia, tipo desconhecido é ignorado e nada cita canal não homologado', () => {
  expect(insightCopy({ type: 'BEST_WEEKDAY', data: { weekday: 7, amount: 10 } }).text).toMatch(/^domingo/);
  expect(insightCopy({ type: 'FUTURO', data: {} })).toBeNull();
  const texts = JSON.stringify([monthSlides(month), insightCopy(center.insights[0])]);
  expect(texts).not.toMatch(/99Food|Keeta/);
});

test('venda adicional entra na retrospectiva só com dados suficientes', () => {
  expect(monthSlides(month).some((slide) => slide.key === 'recommendations')).toBe(false);
  const slide = monthSlides({ ...month, recap: { ...month.recap, recommendations: { revenue: 1280, orders: 42, product: 'Batata', change: 12.5 } } })
    .find((entry) => entry.key === 'recommendations');
  expect(slide.title).toBe('Seu mês teve um sabor especial! 🎉');
  expect(slide.value).toBe(1280);
  expect(slide.rows).toEqual([['Pedidos com recomendações', '42'], ['Recomendado mais vendido', 'Batata'], ['Em relação a outubro', '+12,5%']]);
});
