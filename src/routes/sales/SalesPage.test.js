import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import axios from 'axios';
import SalesPage from './SalesPage';
import { setConsent } from '../../analytics/analyticsConsent';
import { resetAnalyticsRuntime } from '../../analytics/analyticsService';
import { openWhatsApp } from '../home/landingAssets';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('../home/landingAssets', () => ({ openWhatsApp: jest.fn() }));
jest.mock('../home/components/ConnectDemos', () => ({ PhonesDemo: () => null, OrdersDemo: () => null }));

let destination;
function Signup() { destination = useLocation(); return <p>contratação</p>; }
const events = (name) => (window.dataLayer || []).filter((item) => item.event === name);

async function open(query = '') {
  window.history.pushState({}, '', `/vendas${query}`);
  render(<MemoryRouter initialEntries={[`/vendas${query}`]}><Routes><Route path="/vendas" element={<SalesPage />} /><Route path="/contratar" element={<Signup />} /></Routes></MemoryRouter>);
  await waitFor(() => expect(screen.getByRole('checkbox', { name: /^Weper Connect/ })).toBeInTheDocument());
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.dataLayer = [];
  resetAnalyticsRuntime();
  jest.clearAllMocks();
  axios.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith('/addons') ? [{ code: 'WEPER_CONNECT', monthlyPrice: 21.5 }] : null }));
});
afterEach(() => window.history.pushState({}, '', '/'));

test('abre com a promessa geral, preço do servidor e fora da busca', async () => {
  await open();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Venda mais, pague menos comissão');
  expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
  expect(screen.getByRole('link', { name: 'Quero aumentar minhas vendas' })).toHaveAttribute('href', '#plans');
  expect(document.querySelector('.vd-price')).toHaveTextContent(/A partir de R\$\s39,90/);
  expect(document.querySelector('video')).toBeNull();
});

test('na campanha de integrações o preço soma o módulo e o aviso de liberação aparece', async () => {
  await open('?campanha=integracoes');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('iFood, 99Food e Keeta, salão e delivery próprio');
  await waitFor(() => expect(document.querySelector('.vd-price')).toHaveTextContent(/R\$\s61,40/));
  expect(screen.getAllByText(/conforme a liberação da própria plataforma/).length).toBeGreaterThan(1);
});

test('a calculadora sugere o plano e o cadastro leva a origem até a contratação', async () => {
  setConsent('accepted');
  axios.post.mockResolvedValue({ data: { leadToken: 'tok', planCode: 'PLAN_04', created: true } });
  await open('?campanha=delivery&utm_source=instagram&utm_campaign=taxas');
  expect(screen.getByTestId('calc-net')).toHaveTextContent(/380,10/);
  fireEvent.change(screen.getByLabelText('Quanto você vende por mês nos aplicativos?'), { target: { value: '20000' } });
  expect(screen.getByTestId('calc-net')).toHaveTextContent(/770,10/);
  fireEvent.click(screen.getByRole('checkbox', { name: /^Weper Connect/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Contratar o plano Profissional' }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Nome completo'), { target: { value: 'Maria Teste' } });
  fireEvent.change(within(dialog).getByLabelText('WhatsApp'), { target: { value: '11999990000' } });
  await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Continuar a contratação' })); });
  await screen.findByText('contratação');
  expect(axios.post.mock.calls[0][1]).toMatchObject({ source: 'vendas:delivery:a', planCode: 'PLAN_04', utm_source: 'instagram', utm_campaign: 'taxas' });
  expect(Object.fromEntries(new URLSearchParams(destination.search))).toMatchObject({ plan: 'PLAN_04', lead: 'tok', connect: '1', campanha: 'delivery', utm_source: 'instagram', de: 'vendas' });
  expect(events('calculator_used')[0]).toMatchObject({ calculator_band: '15_a_50_mil', campaign_page: 'delivery' });
  expect(events('plan_selected')[0]).toMatchObject({ plan_id: 'PLAN_04', source_section: 'sales_plans' });
  expect(events('generate_lead')).toHaveLength(1);
  expect(JSON.stringify(window.dataLayer)).not.toMatch(/Maria|99999|"20000|20\.000/);
});

test('o vídeo só carrega no toque e mede início, 25, 50, 75 e 100% uma vez', async () => {
  window.HTMLMediaElement.prototype.pause = jest.fn();
  setConsent('accepted');
  await open();
  fireEvent.click(screen.getByRole('button', { name: /Assistir ao vídeo: Conheça a Weper/ }));
  const video = document.querySelector('video');
  Object.defineProperty(video, 'duration', { value: 100 });
  fireEvent.play(video);
  fireEvent.play(video);
  [30, 60, 80, 100].forEach((time) => { Object.defineProperty(video, 'currentTime', { value: time, configurable: true }); fireEvent.timeUpdate(video); });
  fireEvent.ended(video);
  expect(events('video_start')).toHaveLength(1);
  expect(events('video_progress').map((item) => item.video_percent)).toEqual([25, 50, 75]);
  expect(events('video_complete')).toHaveLength(1);
});

test('sem consentimento nada é medido, e o WhatsApp continua disponível', async () => {
  await open();
  fireEvent.change(screen.getByLabelText('Qual comissão você paga?'), { target: { value: '20' } });
  fireEvent.click(screen.getByRole('button', { name: 'Conversar com um especialista' }));
  expect(openWhatsApp).toHaveBeenCalledTimes(1);
  expect(window.dataLayer).toHaveLength(0);
});
