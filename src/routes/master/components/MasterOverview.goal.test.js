import { render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { MasterOverview, MRR_GOAL, formatGoalPercent, mrrGoalProgress } from './MasterOverview';

beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

beforeEach(() => {
  axios.get.mockResolvedValue({ data: [] });
});

test('mostra quanto do MRR já alcançou a meta de 4500', async () => {
  render(
    <MasterOverview
      summary={{
        totalStores: 20,
        activeStores: 3,
        blockedOrOverdueStores: 0,
        monthlyRecurringRevenue: 119.7,
      }}
      stores={[
        { id: 1, name: 'Mega Dogão da VJ', billingTest: false, subscriptionStatus: 'ACTIVE', createdAt: '2026-01-01' },
        { id: 2, name: 'Loja teste', billingTest: true, subscriptionStatus: 'ACTIVE', createdAt: '2026-01-02' },
      ]}
      onViewAllStores={() => {}}
    />
  );

  await waitFor(() => {
    expect(screen.queryByRole('progressbar', { name: 'Carregando faturamento do mês' })).not.toBeInTheDocument();
  });
  expect(screen.getByText('2,7%')).toBeInTheDocument();
  expect(screen.getByText(/Faltam R\$\s*4\.380,30 para a meta/)).toBeInTheDocument();
  expect(screen.getByText(/R\$\s*1\.005,30 para o Bronze · 1 cliente/)).toBeInTheDocument();
  expect(screen.getByText('Largada')).toBeInTheDocument();
  expect(screen.getByRole('progressbar', { name: '2,7% da meta de faturamento mensal' })).toHaveAttribute('aria-valuenow', '3');
});

test('a barra para em 100 quando o faturamento passa da meta', () => {
  const over = mrrGoalProgress(5000);
  expect(MRR_GOAL).toBe(4500);
  expect(over.bar).toBe(100);
  expect(over.reached).toBe(true);
  expect(formatGoalPercent(over.percent)).toBe('111%');
  expect(formatGoalPercent(0)).toBe('0%');
});
