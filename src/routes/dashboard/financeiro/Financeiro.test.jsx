import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Financeiro from './Financeiro';
import { parsePercent } from './financeUi';
import { parseQuantity } from './Recipes';
import * as api from '../../../services/finance';
import { saveStoreGoal } from '../dashboard-gerencial/service/dashboardService';

jest.mock('../../../services/finance');
jest.mock('../dashboard-gerencial/service/dashboardService');

// O gráfico mede a tela, e o jsdom não tem ResizeObserver.
window.ResizeObserver = window.ResizeObserver || class { observe() {} unobserve() {} disconnect() {} };

const line = (key, label, value, extra = {}) => ({
  key, label, value, previous: 0, share: 10, change: null, source: 'CONFIRMED', children: [], ...extra,
});
const dre = {
  from: '2026-12-01', to: '2026-12-25', previousFrom: '2026-11-01', previousTo: '2026-11-25', orders: 100, averageTicket: 300,
  result: {
    input: { grossRevenue: 30000, cmv: 9000 }, netRevenue: 28500, contribution: 15500, netResult: 5500,
    cmvPercent: 31.58, contributionMargin: 54.39, netMargin: 19.3,
  },
  lines: [
    line('GROSS', 'Receita bruta', 30000),
    line('CMV', 'CMV (custo das mercadorias)', 9000, { source: 'PENDING', change: 12 }),
    line('OPERATING', 'Despesas operacionais', 10000, { children: [line('CATEGORY:6', 'Aluguel', 2000)] }),
    line('RESULT', 'Resultado líquido gerencial', 5500, { source: 'TOTAL', change: 12 }),
  ],
  quality: { percent: 80, complete: false, checks: [{ key: 'COSTS', label: 'Custos dos produtos', coverage: 50, weight: 40 }] },
  bridge: { dashboardRevenue: 29700, discounts: 300, tableService: 0, thirdPartyDelivery: 0, grossRevenue: 30000 },
  upcomingExpenses: 800, alerts: ['Seu resultado financeiro ainda está incompleto.'],
};
const settings = {
  cmvMode: 'PRODUCT', skippedSteps: [], closedMonths: [],
  steps: ['EXPENSES', 'COSTS', 'FEES', 'TAXES', 'GOAL'].map((key) => ({ key, done: key === 'GOAL', skipped: false })),
};
const entry = {
  id: 9, kind: 'EXPENSE', description: 'Aluguel da loja', categoryId: 6, category: 'Aluguel', supplierId: null, behavior: 'FIXED',
  amount: 1000, paid: 400, competenceOn: '2026-12-05', dueOn: '2026-12-05', recurrenceId: 3, status: 'PARTIAL',
};

function open(tab = '') {
  return render(<MemoryRouter initialEntries={[`/app/financeiro${tab ? `?aba=${tab}` : ''}`]}><Financeiro /></MemoryRouter>);
}

beforeEach(() => {
  jest.resetAllMocks();
  let count = 0;
  api.newKey.mockImplementation(() => { count += 1; return `chave-${count}`; });
  api.getSettings.mockResolvedValue(settings);
  api.getDre.mockResolvedValue(dre);
  api.getEvolution.mockResolvedValue([{ month: '2026-12-01', grossRevenue: 30000, costs: 24500, netResult: 5500, netMargin: 19.3 }]);
  api.getInsights.mockResolvedValue([]);
  api.getBreakEven.mockResolvedValue({
    fixedExpenses: 10000, requiredRevenue: 18181.82, requiredOrders: 455, revenue: 9000, reachedPercent: 49.5, remaining: 9181.82,
    requiredPerDay: 1311.69, suggestedGoal: 27272.73, complete: false,
  });
  api.getChannels.mockResolvedValue([]);
  api.getProducts.mockResolvedValue([{ productId: 1, name: 'Prato', quantity: 2, revenue: 50, cost: null, margin: null, marginPercent: null }]);
  api.getEntries.mockResolvedValue({ items: [entry], total: 1, amount: 1000, paid: 400, open: 600, late: 0 });
  api.getAccounts.mockResolvedValue([{ id: 1, name: 'Banco', type: 'BANK' }]);
  api.getCategories.mockResolvedValue([{ id: 6, name: 'Aluguel', group: 'Estrutura', kind: 'EXPENSE', section: 'OPERATING', custom: false }]);
  api.getSuppliers.mockResolvedValue([]);
  api.getRates.mockResolvedValue([]);
  api.getAudit.mockResolvedValue([]);
  api.getCosts.mockResolvedValue([{ productId: 1, variationId: null, name: 'Burger', price: 30, cost: null, recipe: false }]);
  api.getIngredients.mockResolvedValue([
    { id: 5, name: 'Carne', unit: 'G', packQuantity: 5000, packPrice: 200, recipes: 1 },
    { id: 6, name: 'Pão', unit: 'UN', packQuantity: 10, packPrice: 15, recipes: 0 },
  ]);
  api.getGoals.mockResolvedValue([
    { kind: 'PROFIT', target: 5000, current: 5500, met: true }, { kind: 'NET_MARGIN', target: null, current: null, met: null },
    { kind: 'CMV', target: 30, current: 38, met: false }, { kind: 'EXPENSES', target: 9000, current: 10000, met: null },
  ]);
  api.getRecap.mockResolvedValue({ month: '2026-11-01', orders: 0, grossRevenue: 0, missing: [] });
});

test('resumo avisa que o resultado é parcial e permite pular uma etapa', async () => {
  api.saveSettings.mockResolvedValue({ ...settings, skippedSteps: ['TAXES'], steps: settings.steps.map((s) => ({ ...s, skipped: s.key === 'TAXES' })) });
  open();
  expect(await screen.findByText('Descubra quanto seu estabelecimento realmente lucra.')).toBeInTheDocument();
  expect(await screen.findByText('Resultado parcial estimado.')).toBeInTheDocument();
  expect(screen.queryByText('Metas')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Pular Impostos' }));
  await waitFor(() => expect(screen.queryByText('Impostos')).not.toBeInTheDocument());
  expect(api.saveSettings).toHaveBeenCalledWith({ skippedSteps: ['TAXES'] });
}, 20000);

test('DRE abre a linha e leva aos lançamentos da categoria', async () => {
  open('dre');
  const table = (await screen.findAllByRole('table'))[0];
  expect(within(table).getByText('Pendente')).toBeInTheDocument();
  expect(within(table).queryByText('Aluguel')).not.toBeInTheDocument();
  fireEvent.click(within(table).getByRole('button', { name: 'Despesas operacionais' }));
  fireEvent.click(within(table).getByRole('button', { name: 'Aluguel' }));
  await screen.findByText('Aluguel da loja');
  expect(api.getEntries).toHaveBeenLastCalledWith(expect.objectContaining({
    by: 'COMPETENCE', categoryId: 6, from: '2026-12-01', to: '2026-12-25', kind: 'EXPENSE',
  }));
});

test('subir o custo é ruim e subir o resultado é bom', async () => {
  open('dre');
  const table = (await screen.findAllByRole('table'))[0];
  const change = (name) => within(within(table).getByText(name).closest('tr')).getByText(/▲/);
  expect(change('CMV (custo das mercadorias)')).toHaveClass('is-negative');
  expect(change('Resultado líquido gerencial')).toHaveClass('is-good');
  expect(screen.getByText('Sem custo')).toBeInTheDocument();
});

test('pagamento começa pelo saldo em aberto e repete a chave só quando não houve resposta', async () => {
  open('despesas');
  fireEvent.click(await screen.findByRole('button', { name: 'Ações de Aluguel da loja' }));
  fireEvent.click(await screen.findByText('Registrar pagamento'));
  const dialog = await screen.findByRole('dialog');
  await within(dialog).findByText('Banco');
  expect(within(dialog).getByLabelText('Valor da conta')).toHaveValue('600,00');
  const submit = within(dialog).getByRole('button', { name: 'Registrar' });

  api.settleEntry.mockRejectedValueOnce(new Error('rede'));
  fireEvent.click(submit);
  await within(dialog).findByRole('alert');
  api.settleEntry.mockRejectedValueOnce({ response: { status: 409, data: { message: 'O mês está fechado.' } } });
  fireEvent.click(submit);
  await within(dialog).findByText('O mês está fechado.');
  api.settleEntry.mockResolvedValueOnce({});
  fireEvent.click(submit);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

  const keys = api.settleEntry.mock.calls.map((call) => call[2]);
  expect(keys[1]).toBe(keys[0]);
  expect(keys[2]).not.toBe(keys[1]);
  expect(api.settleEntry.mock.calls[2][1]).toMatchObject({ accountId: 1, amount: 600, interest: null });
});

test('valor acima do saldo não pode ser enviado', async () => {
  open('despesas');
  fireEvent.click(await screen.findByRole('button', { name: 'Ações de Aluguel da loja' }));
  fireEvent.click(await screen.findByText('Registrar pagamento'));
  const dialog = await screen.findByRole('dialog');
  await within(dialog).findByText('Banco');
  fireEvent.change(within(dialog).getByLabelText('Valor da conta'), { target: { value: '700,00' } });
  expect(within(dialog).getByRole('button', { name: 'Registrar' })).toBeDisabled();
});

test('confirma de uma vez só o que já passou da data, com os valores líquidos', async () => {
  const sale = (method, expectedOn, status, received = 0) => ({
    saleOn: '2020-01-05', channel: 'COUNTER', channelLabel: 'Balcão e PDV', method, gross: 100, fees: 1, expected: 99, received, expectedOn, status,
  });
  api.getReceivables.mockResolvedValue([
    sale('PIX', '2020-01-05', 'LATE'), sale('DEBIT', '2020-01-06', 'LATE', 40),
    sale('CREDIT', '2999-01-01', 'EXPECTED'), sale('CASH', '2020-01-05', 'RECEIVED', 99),
  ]);
  api.confirmReceipts.mockResolvedValue();
  open('receber');
  fireEvent.click(await screen.findByRole('button', { name: 'Confirmar 2 de uma vez' }));
  expect(screen.queryByText(/Dinheiro$/)).not.toBeInTheDocument();
  const dialog = await screen.findByRole('dialog');
  await within(dialog).findByText('Banco');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar 2' }));
  await waitFor(() => expect(api.confirmReceipts).toHaveBeenCalledTimes(1));
  expect(api.confirmReceipts.mock.calls[0][0]).toMatchObject([
    { accountId: 1, method: 'PIX', receivedOn: '2020-01-05', amount: 99 }, { accountId: 1, method: 'DEBIT', receivedOn: '2020-01-06', amount: 59 },
  ]);
});

test('ficha técnica soma insumos com perda e rendimento antes de salvar', async () => {
  api.getRecipe.mockResolvedValue({ productId: 1, variationId: null, yieldUnits: 1, items: [] });
  api.saveRecipe.mockResolvedValue([{ productId: 1, variationId: null, name: 'Burger', price: 30, cost: 9.5, recipe: true }]);
  open('cadastros');
  fireEvent.click(await screen.findByRole('button', { name: 'Montar ficha técnica de Burger' }));
  const dialog = await screen.findByRole('dialog');
  const pick = (label, option) => {
    fireEvent.mouseDown(within(dialog).getByLabelText(label));
    fireEvent.click(screen.getByRole('option', { name: option }));
  };
  const type = (label, value) => fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });
  const submit = within(dialog).getByRole('button', { name: 'Salvar' });
  pick('Insumo 1', 'Carne');
  type('Qtd. 1', '160');
  type('Perda 1', '20');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Adicionar insumo' }));
  expect(submit).toBeDisabled();
  pick('Insumo 2', 'Pão');
  type('Qtd. 2', '1');
  expect(within(dialog).getByText(/9,50/)).toBeInTheDocument();
  fireEvent.click(submit);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(api.saveRecipe.mock.calls[0][0]).toMatchObject({
    productId: 1, variationId: null, yieldUnits: 1,
    items: [{ ingredientId: 5, quantity: 160, lossPercent: 20 }, { ingredientId: 6, quantity: 1, lossPercent: 0 }],
  });
  // Com ficha, o custo não é mais digitado.
  expect(await screen.findByRole('button', { name: 'Editar ficha técnica de Burger' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /custo de Burger/ })).not.toBeInTheDocument();
}, 20000);

test('insumo comprado em quilo é enviado em gramas', async () => {
  api.saveIngredient.mockResolvedValue([]);
  open('cadastros');
  fireEvent.click(await screen.findByRole('button', { name: 'Editar Carne' }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByLabelText('Quantidade na embalagem')).toHaveValue('5');
  fireEvent.change(within(dialog).getByLabelText('Quantidade na embalagem'), { target: { value: '2,5' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
  await waitFor(() => expect(api.saveIngredient).toHaveBeenCalledWith(5, { name: 'Carne', unit: 'G', packQuantity: 2500, packPrice: 200 }));
}, 20000);

test('metas mostram a situação e não julgam dado incompleto', async () => {
  open();
  const row = async (name) => within((await screen.findByText(name, { selector: 'li > span' })).closest('li'));
  expect((await row(/^Lucro no mês/)).getByText('Na meta')).toBeInTheDocument();
  expect((await row(/^Custo das mercadorias ·|^Custo das mercadorias$/)).getByText('Acima da meta')).toBeInTheDocument();
  expect((await row(/^Despesas operacionais/)).getByText('Dados incompletos')).toBeInTheDocument();
}, 20000);

test('retrospectiva só afirma o que a API sustentou', async () => {
  api.getRecap.mockResolvedValue({
    month: '2026-11-01', orders: 80, grossRevenue: 30000, missing: ['Custos dos produtos'], netResult: null,
    topExpense: { name: 'Salários', value: 5000 }, bestChannel: null, bestProduct: null, breakEvenReached: null, cmvPercent: null,
  });
  open();
  expect(await screen.findByText(/Maior despesa: Salários/)).toBeInTheDocument();
  expect(screen.getByText(/falta completar: custos dos produtos/)).toBeInTheDocument();
  expect(screen.queryByText(/Resultado líquido de/)).not.toBeInTheDocument();
}, 20000);

test('meta de faturamento sugerida só é gravada depois de confirmar', async () => {
  saveStoreGoal.mockResolvedValue({});
  open();
  fireEvent.change(await screen.findByLabelText('Lucro desejado no mês'), { target: { value: '5000,00' } });
  // Enquanto recalcula, o valor na tela ainda é o anterior: não pode ser salvo.
  await waitFor(() => expect(screen.getByRole('button', { name: 'Usar como meta de faturamento' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Usar como meta de faturamento' }));
  expect(saveStoreGoal).not.toHaveBeenCalled();
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Salvar meta' }));
  await waitFor(() => expect(saveStoreGoal).toHaveBeenCalledWith(27272.73));
}, 20000);

test('quantidade aceita três casas e recusa zero', () => {
  expect(parseQuantity('0,125')).toBe(0.125);
  ['', '0', '-1', '1,2345', 'abc'].forEach((value) => expect(parseQuantity(value)).toBeNull());
});

test('percentual aceita vírgula e recusa valor impossível', () => {
  expect(parsePercent('3,49')).toBe(3.49);
  expect(parsePercent('0')).toBe(0);
  ['', '101', '-1', 'abc', '1,2,3'].forEach((value) => expect(parsePercent(value)).toBeNull());
});
