import { fireEvent, render, screen, within } from '@testing-library/react';
import axios from 'axios';
import { MasterClientBilling } from './MasterClientBilling';
import { MasterOverview } from './MasterOverview';

const usage = [
  {
    storeId: 7,
    storeName: 'Burger da Praça',
    plan: 'PLAN_01',
    planName: 'Inicial',
    contractedPrice: 39.9,
    maxRevenue: 2000,
    revenueBand: 'Até R$ 2.000',
    monthRevenue: 2500,
    utilizationPercent: 125,
    bandStatus: 'OVER_LIMIT',
  },
  {
    storeId: 8,
    storeName: 'Cantina Estável',
    plan: 'PLAN_05',
    planName: 'Avançado',
    contractedPrice: 149.9,
    maxRevenue: 50000,
    revenueBand: 'De R$ 20.000,01 até R$ 50.000',
    monthRevenue: 9000,
    utilizationPercent: 18,
    bandStatus: 'NORMAL',
  },
  {
    storeId: 9,
    storeName: 'Loja Homologação',
    plan: 'PLAN_01',
    planName: 'Inicial',
    contractedPrice: 39.9,
    maxRevenue: 2000,
    revenueBand: 'Até R$ 2.000',
    monthRevenue: 8000,
    utilizationPercent: 400,
    bandStatus: 'OVER_LIMIT',
  },
  {
    storeId: 10,
    storeName: 'Pizzaria do Alto',
    plan: 'PLAN_02',
    planName: 'Essencial',
    contractedPrice: 69.9,
    maxRevenue: 5000,
    revenueBand: 'De R$ 2.000,01 até R$ 5.000',
    monthRevenue: 5100,
    utilizationPercent: 102,
    bandStatus: 'OVER_LIMIT',
  },
  {
    storeId: 12,
    storeName: 'Faixa da API',
    plan: 'PLAN_01',
    planName: 'Inicial',
    contractedPrice: 39.9,
    maxRevenue: 2000,
    revenueBand: 'Até R$ 2.000',
    monthRevenue: 9000,
    utilizationPercent: 450,
    bandStatus: 'NORMAL',
  },
];

const stores = [
  { id: 7, name: 'Burger da Praça', billingTest: false, plan: 'PLAN_01', price: 39.9 },
  { id: 8, name: 'Cantina Estável', billingTest: false, plan: 'PLAN_05', price: 149.9 },
  { id: 9, name: 'Loja Homologação', billingTest: true, plan: 'PLAN_01', price: 39.9 },
  { id: 10, name: 'Pizzaria do Alto', billingTest: false, plan: 'PLAN_02', price: 69.9 },
  { id: 11, name: 'Sem assinatura', billingTest: false },
  { id: 12, name: 'Faixa da API', billingTest: false, plan: 'PLAN_01', price: 39.9 },
];

function billingTable() {
  return screen.getByRole('table', { name: 'Clientes, plano e faturamento do mês' });
}

function dataRows() {
  return within(billingTable()).getAllByRole('row').slice(1);
}

function rowByName(name) {
  const cell = within(billingTable()).getByText(name);
  return cell.closest('tr');
}

beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

beforeEach(() => {
  axios.get.mockResolvedValue({ data: usage });
});

test('lista plano, teto e faturamento do mês e coloca o Inicial acima da faixa primeiro', async () => {
  render(<MasterClientBilling stores={stores} />);

  expect(await screen.findByText(/2 estabelecimentos faturaram acima do teto do plano neste mês\. 1 está no Inicial \(R\$\s*39,90\) e passou de R\$\s*2\.000,00\./)).toBeInTheDocument();
  expect(axios.get).toHaveBeenCalledWith('/api/admin/billing/plan-usage');

  const names = dataRows().map((row) => within(row).getByText(/Burger da Praça|Pizzaria do Alto|Cantina Estável|Faixa da API|Sem assinatura|Loja Homologação/).textContent);
  expect(names).toEqual([
    'Burger da Praça',
    'Pizzaria do Alto',
    'Cantina Estável',
    'Faixa da API',
    'Sem assinatura',
    'Loja Homologação',
  ]);

  const burger = rowByName('Burger da Praça');
  expect(within(burger).getByText('Inicial')).toBeInTheDocument();
  expect(within(burger).getByText(/R\$\s*39,90 \/ mês/)).toBeInTheDocument();
  expect(within(burger).getByText('Até R$ 2.000')).toBeInTheDocument();
  expect(within(burger).getByText(/R\$\s*2\.500,00/)).toBeInTheDocument();
  expect(within(burger).getByText('125% do teto')).toBeInTheDocument();
  expect(within(burger).getByText('Acima')).toBeInTheDocument();

  const apiBand = rowByName('Faixa da API');
  expect(within(apiBand).getByText('Dentro')).toBeInTheDocument();
  expect(within(apiBand).queryByText('Acima')).not.toBeInTheDocument();

  const missing = rowByName('Sem assinatura');
  expect(within(missing).getByText('Sem plano')).toBeInTheDocument();
  expect(within(missing).getByText('Sem indicador')).toBeInTheDocument();
  expect(within(missing).queryByText(/R\$\s*0,00/)).not.toBeInTheDocument();

  const homologation = rowByName('Loja Homologação');
  expect(within(homologation).getAllByText('Teste').length).toBeGreaterThan(0);
  expect(within(homologation).queryByText('Acima')).not.toBeInTheDocument();
  expect(within(homologation).queryByText(/% do teto/)).not.toBeInTheDocument();
  expect(within(homologation).getByText(/R\$\s*8\.000,00/)).toBeInTheDocument();
});

test('o filtro de acima da faixa ignora homologação e o Inicial acima isola o plano de R$ 39,90', async () => {
  render(<MasterClientBilling stores={stores} />);
  await screen.findByText(/passou de R\$\s*2\.000,00/);

  fireEvent.click(screen.getByRole('button', { name: 'Acima da faixa (2)' }));
  expect(dataRows().map((row) => within(row).getByText(/Burger da Praça|Pizzaria do Alto/).textContent)).toEqual([
    'Burger da Praça',
    'Pizzaria do Alto',
  ]);
  expect(within(billingTable()).queryByText('Loja Homologação')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Inicial acima (1)' }));
  expect(dataRows()).toHaveLength(1);
  expect(within(billingTable()).getByText('Burger da Praça')).toBeInTheDocument();
  expect(within(billingTable()).queryByText('Pizzaria do Alto')).not.toBeInTheDocument();
});

test('quando a faixa não carrega, a lista continua sem inventar faturamento', async () => {
  axios.get.mockRejectedValueOnce(new Error('falhou'));
  render(<MasterClientBilling stores={[{ id: 1, name: 'Açougue', billingTest: false, plan: 'PLAN_01', price: 39.9 }]} />);

  expect(await screen.findByText(/Não foi possível carregar o faturamento do mês/)).toBeInTheDocument();
  const row = rowByName('Açougue');
  expect(within(row).getByText('Sem indicador')).toBeInTheDocument();
  expect(within(row).queryByText('Acima')).not.toBeInTheDocument();
  expect(screen.queryByText(/faturou acima do teto/)).not.toBeInTheDocument();
});

test('a visão geral do master mostra a seção ao abrir o painel', async () => {
  axios.get.mockResolvedValue({
    data: [{
      storeId: 7,
      storeName: 'Burger da Praça',
      plan: 'PLAN_01',
      planName: 'Inicial',
      contractedPrice: 39.9,
      maxRevenue: 2000,
      revenueBand: 'Até R$ 2.000',
      monthRevenue: 2500,
      utilizationPercent: 125,
      bandStatus: 'OVER_LIMIT',
    }],
  });

  render(
    <MasterOverview
      summary={{ totalStores: 1, activeStores: 1, blockedOrOverdueStores: 0, monthlyRecurringRevenue: 39.9 }}
      stores={[{ id: 7, name: 'Burger da Praça', billingTest: false, plan: 'PLAN_01', price: 39.9, subscriptionStatus: 'ACTIVE', createdAt: '2026-03-01' }]}
      onViewAllStores={() => {}}
    />
  );

  expect(await screen.findByRole('heading', { name: 'Clientes e faturamento do mês' })).toBeInTheDocument();
  expect(await screen.findByText(/1 estabelecimento faturou acima do teto do plano neste mês/)).toBeInTheDocument();
});
