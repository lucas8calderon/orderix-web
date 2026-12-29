import { render, screen } from '@testing-library/react';
import axios from 'axios';
import { MasterPlans } from './MasterPlans';

beforeEach(() => {
  axios.get.mockResolvedValue({ data: [] });
});

test('mostra os três planos da oferta e o plano já contratado fora dela', () => {
  render(
    <MasterPlans
      stores={[
        { id: 1, plan: 'PLAN_01', price: 39.9 },
        { id: 2, plan: 'PLAN_05', price: 149.9 },
        { id: 3, plan: 'PLAN_05', price: 149.9 },
      ]}
    />
  );

  expect(screen.getByText('Inicial')).toBeInTheDocument();
  expect(screen.getByText('Essencial')).toBeInTheDocument();
  expect(screen.getByText('Profissional')).toBeInTheDocument();
  expect(screen.queryByText('Premium')).not.toBeInTheDocument();
  expect(screen.getByText('Até R$ 4 mil')).toBeInTheDocument();
  expect(screen.getByText('Acima de R$ 15 mil')).toBeInTheDocument();
  expect(screen.getByText('Planos já contratados')).toBeInTheDocument();
  expect(screen.getByText('Avançado')).toBeInTheDocument();
  expect(screen.queryByText('Crescimento')).not.toBeInTheDocument();
  expect(screen.queryByText('Enterprise')).not.toBeInTheDocument();
  expect(screen.queryByText('Básico')).not.toBeInTheDocument();
  expect(axios.get).toHaveBeenCalledWith('/api/admin/billing/plan-usage');
});
