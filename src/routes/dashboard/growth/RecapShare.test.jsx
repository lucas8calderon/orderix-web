import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { GrowthPrompt } from './GrowthPrompt';
import { offerCopy } from './growthCopy';
import { artIndicators, artTitle, defaultIndicators, drawRecapArt } from './recapArt';
import { recapSlides, recapTitle } from './recapCopy';
import { RecapDialog } from './RecapDialog';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }));
jest.mock('../../../services/apiConfig', () => ({}));

const year = {
  id: 9, promptId: 50, kind: 'YEAR', lastSlide: 0, finished: true, connectAllowed: false, shareable: true,
  recap: {
    from: '2026-01-01', to: '2026-12-31', revenue: 98000, orders: 2860, averageTicket: 34.27, change: -8,
    product: { id: 3, name: 'X-Bacon', quantity: 870, revenue: 21000 }, bestMonth: { month: '2026-12-01', orders: 400, revenue: 15000 },
    bestDay: { date: '2026-12-19', orders: 41, revenue: 1900 }, peak: { fromHour: 19, toHour: 21, percent: 42 },
    customers: { returning: 68, fresh: 310 }, goals: { reached: 2, months: 3 }, records: 5,
    achievements: [{ code: 'GOAL_REACHED', title: 'Meta alcançada', metric: 'GOAL_PERCENT', amount: 110, unlockedOn: '2026-12-31' }],
  },
};
const birthday = {
  ...year, kind: 'ANNIVERSARY',
  recap: {
    from: '2026-06-15', to: '2026-12-14', revenue: 450, orders: 1, averageTicket: 450, customers: { returning: 0, fresh: 0 },
    anniversary: { unit: 'MONTHS', amount: 6, since: '2026-06-15', date: '2026-12-15' },
  },
};
const month = {
  ...year, kind: 'MONTH',
  recap: { from: '2026-11-01', to: '2026-11-30', revenue: 1100, orders: 1, averageTicket: 84, change: 12, customers: { returning: 1, fresh: 0 }, goal: { goal: 1000, revenue: 1100, percent: 110, remaining: 0 } },
};

function fakeCanvas(boxes = [], pieces = []) {
  let font = 0;
  const ctx = {
    translate: (x, y) => pieces.push({ x, y }), arc() {}, measureText: (text) => ({ width: text.length * font * 0.55 }), createLinearGradient: () => ({ addColorStop() {} }), drawImage() {},
    set font(value) { font = Number(/(\d+(?:\.\d+)?)px/.exec(value)[1]); },
    fillText: (text, x, y) => boxes.push({ text, top: y, bottom: y + font, left: x - text.length * font * 0.275, right: x + text.length * font * 0.275 }),
  };
  ['fillRect', 'beginPath', 'moveTo', 'arcTo', 'closePath', 'fill', 'stroke', 'save', 'restore', 'clip', 'rotate', 'bezierCurveTo'].forEach((name) => { ctx[name] = () => {}; });
  return { width: 0, height: 0, getContext: () => ctx };
}

let opened;
const shares = () => axios.post.mock.calls.filter(([url]) => url.endsWith('/shares')).map(([url, { action, format }]) => [url.replace('/api/billing/growth', ''), action, format]);

beforeEach(() => {
  opened = year;
  const canvas = fakeCanvas();
  HTMLCanvasElement.prototype.getContext = canvas.getContext;
  HTMLCanvasElement.prototype.toBlob = (done) => done(new Blob(['png'], { type: 'image/png' }));
  URL.createObjectURL = jest.fn(() => 'blob:arte');
  URL.revokeObjectURL = jest.fn();
  delete navigator.canShare;
  delete navigator.share;
  axios.get.mockReset().mockResolvedValue({ data: { name: 'Weper Burger', logoUrl: null, color: '#b91c1c' } });
  axios.post.mockReset().mockImplementation((url) => Promise.resolve({ data: url.endsWith('/open') ? opened : null }));
  axios.put.mockReset().mockResolvedValue({ data: null });
});

async function openShare() {
  render(<MemoryRouter><RecapDialog id={9} kind={opened.kind} onClose={() => {}} /></MemoryRouter>);
  const group = await screen.findByRole('group');
  for (let i = 0; i < 14; i += 1) fireEvent.keyDown(group, { key: 'ArrowRight' });
  fireEvent.click(screen.getByRole('button', { name: 'Compartilhar meus resultados' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar imagem' })).toBeEnabled());
}

test('o ano conta melhor mês, recordes, clientes e metas; queda não vira crescimento', () => {
  const slides = recapSlides(year);
  expect(slides.map((slide) => slide.key)).toEqual(['opening', 'revenue', 'orders', 'bestMonth', 'bestDay', 'product', 'peak', 'customers', 'goals', 'achievements', 'end']);
  const find = (key) => slides.find((slide) => slide.key === key);
  expect(find('revenue').text).toMatch(/^Foram 8% a menos que 2025\. Cada ano/);
  expect(find('bestDay').text).toBe('Você superou o próprio recorde diário 5 vezes.');
  expect(find('customers')).toMatchObject({ value: 310, text: 'E 68 clientes voltaram a comprar.' });
  expect(find('goals')).toMatchObject({ value: 2, text: 'De 3 meses com meta definida.' });
  expect(recapTitle({ kind: 'YEAR', ...year.recap })).toBe('Retrospectiva de 2026');
});

test('aniversário fala do tempo com a Weper e pula o que não existe', () => {
  const slides = recapSlides(birthday);
  expect(slides.map((slide) => slide.key)).toEqual(['opening', 'revenue', 'orders', 'end']);
  expect(slides[0].title).toBe('6 meses de parceria! 🎉');
  expect(slides[0].text).toMatch(/completou 6 meses com a Weper em 15 de dezembro/);
  expect(recapTitle({ kind: 'ANNIVERSARY', ...birthday.recap })).toBe('6 meses com a Weper');
  expect(recapTitle({ kind: 'ANNIVERSARY', anniversary: { unit: 'YEARS', amount: 1 } })).toBe('1 ano com a Weper');
});

test('convites do ano e do aniversário', () => {
  const { rerender } = render(<MemoryRouter><GrowthPrompt prompt={{ id: 1, type: 'YEAR_RECAP', month: '2026-01-01', recapId: 9 }} onClose={() => {}} /></MemoryRouter>);
  expect(screen.getByText('Sua retrospectiva de 2026 chegou')).toBeInTheDocument();
  rerender(<MemoryRouter><GrowthPrompt prompt={{ id: 2, type: 'ANNIVERSARY', month: '2026-12-15', recapId: 9, anniversary: { unit: 'DAYS', amount: 30 } }} onClose={() => {}} /></MemoryRouter>);
  expect(screen.getByText('Você completou 30 dias com a Weper!')).toBeInTheDocument();
});

test('faturamento, ticket, crescimento e metas nunca vêm marcados', () => {
  [year, birthday, month].forEach((view) => {
    const rows = artIndicators(view);
    const sensitive = rows.filter((row) => row.sensitive).map((row) => row.key);
    expect(sensitive).toContain('revenue');
    expect(sensitive).toContain('averageTicket');
    expect(defaultIndicators(rows).filter((key) => sensitive.includes(key))).toEqual([]);
    expect(defaultIndicators(rows)[0]).toBe('orders');
  });
  expect(artIndicators(month).filter((row) => row.sensitive).map((row) => row.key)).toEqual(['revenue', 'averageTicket', 'change', 'goal']);
  expect(artIndicators(year).some((row) => row.key === 'change')).toBe(false); // queda não é oferecida como crescimento
  expect(artIndicators(month)[0].text).toBe('pedido preparado com carinho');
});

test.each([['stories', 1920], ['feed', 1350], ['square', 1080]])('arte %s sai no tamanho certo, sem texto sobreposto nem cortado e sem confete por cima', (format, height) => {
  [0, 1, 4].forEach((amount) => {
    const boxes = [];
    const pieces = [];
    const canvas = fakeCanvas(boxes, pieces);
    const indicators = artIndicators(year).slice(0, amount);
    const texts = drawRecapArt(canvas, { view: year, format, indicators, storeName: 'Hamburgueria e Lanchonete Dois Irmãos do Centro', logo: { width: 600, height: 200 } });
    expect([canvas.width, canvas.height]).toEqual([1080, height]);
    expect(texts.slice(1, 3)).toEqual(artTitle(year));
    expect(texts.slice(-2)).toEqual(['Obrigado por fazer parte da nossa história!', 'Weper · Do pedido ao resultado · www.weper.com.br']);
    boxes.forEach((box, index) => {
      expect(box.bottom).toBeLessThanOrEqual(height);
      expect(box.left).toBeGreaterThanOrEqual(40);
      expect(box.right).toBeLessThanOrEqual(1040);
      const over = boxes.slice(0, index).filter((other) => other.left < box.right && other.right > box.left && other.top < box.bottom - 1 && other.bottom > box.top + 1);
      expect(over).toEqual([]);
    });
    expect(pieces.length).toBeGreaterThan(15);
    expect(pieces.filter(({ x, y }) => boxes.some((box) => x > box.left - 30 && x < box.right + 30 && y > box.top - 30 && y < box.bottom + 30))).toEqual([]);
  });
});

test('mostra a prévia com a marca da loja e salva a imagem; valores só depois de marcar', async () => {
  const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await openShare();
  const preview = () => screen.getByRole('img', { name: /Prévia da arte/ }).getAttribute('aria-label');
  expect(preview()).toMatch(/Weper Burger\. Nosso ano\. 2026\. 2\.860/);
  expect(preview()).not.toMatch(/98\.000/);
  expect(screen.getByRole('button', { name: 'Cor da loja' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByRole('button', { name: 'Compartilhar' })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('checkbox', { name: 'Faturamento' }));
  expect(preview()).toMatch(/98\.000,00/);
  expect(screen.getByRole('checkbox', { name: 'Ticket médio' })).toBeDisabled(); // já são quatro
  fireEvent.click(screen.getByRole('button', { name: 'Feed' }));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar imagem' }));
  expect(click.mock.instances[0].download).toBe('retrospectiva-weper-burger-feed.png');
  expect(shares()).toEqual([['/recaps/9/shares', 'EXPORTED', 'FEED']]);
  ['Pedidos', 'Produto mais vendido', 'Clientes que voltaram', 'Faturamento'].forEach((name) => fireEvent.click(screen.getByRole('checkbox', { name })));
  expect(screen.getByRole('button', { name: 'Salvar imagem' })).toBeDisabled();
  click.mockRestore();
});

test('compartilha pelo aparelho, e desistir não é erro', async () => {
  navigator.canShare = () => true;
  navigator.share = jest.fn().mockRejectedValueOnce(Object.assign(new Error(), { name: 'AbortError' })).mockRejectedValueOnce(new Error('bloqueado'));
  await openShare();
  fireEvent.click(screen.getByRole('button', { name: 'Compartilhar' }));
  expect(navigator.share.mock.calls[0][0].files[0].name).toBe('retrospectiva-weper-burger-stories.png');
  await waitFor(() => expect(shares()).toEqual([['/recaps/9/shares', 'SHARE_STARTED', 'STORIES']]));
  expect(screen.queryByText(/Não foi possível abrir/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Compartilhar' }));
  expect(await screen.findByText(/Não foi possível abrir o compartilhamento/)).toBeInTheDocument();
});

test('desligado no Master, o botão não aparece; falha da marca avisa', async () => {
  opened = { ...year, shareable: false };
  const { unmount } = render(<MemoryRouter><RecapDialog id={9} kind="YEAR" onClose={() => {}} /></MemoryRouter>);
  const group = await screen.findByRole('group', { name: 'Retrospectiva de 2026' });
  for (let i = 0; i < 14; i += 1) fireEvent.keyDown(group, { key: 'ArrowRight' });
  expect(screen.getByRole('button', { name: 'Voltar ao dashboard' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Compartilhar/ })).not.toBeInTheDocument();
  unmount();
  opened = { ...year, kind: 'WEEK', recap: { ...month.recap, from: '2026-12-07', to: '2026-12-13', goal: undefined } };
  axios.get.mockRejectedValue(new Error('fora'));
  render(<MemoryRouter><RecapDialog id={9} kind="WEEK" onClose={() => {}} /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: 'Compartilhar resultados' }));
  expect(await screen.findByText(/Não foi possível preparar a arte/)).toBeInTheDocument();
});

test('texto B do servidor substitui só título e texto da oferta', () => {
  const prompt = { type: 'MONTH_CLOSED', percent: 0, offer: { reason: 'CHANNELS' } };
  const a = offerCopy(prompt);
  const b = offerCopy({ ...prompt, offer: { reason: 'CHANNELS', title: 'Outro título', text: 'Outro texto' } });
  expect(b).toEqual({ ...a, title: 'Outro título', text: 'Outro texto' });
});
