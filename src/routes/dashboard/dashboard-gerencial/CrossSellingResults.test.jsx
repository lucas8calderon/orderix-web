import { render, screen, waitFor } from '@testing-library/react';
import { CrossSellingResults } from './CrossSellingResults';
import { getCrossSellingResults } from '../../../services/crossSelling';

jest.mock('../../../services/crossSelling', () => ({ getCrossSellingResults: jest.fn() }));

const data = {
  enabled: true, revenue: 14.8, change: null, impressions: 1, productsAdded: 1, orders: 1, sessions: 2, convertedSessions: 1,
  conversionRate: 50, averagePerOrder: 14.8, revenueShare: 33.1, storeRevenue: 44.7,
  topProducts: [{ productId: 2, name: 'Batata', quantity: 1, revenue: 14.8 }],
  sources: [{ source: 'CART', orders: 1, revenue: 14.8 }], daily: [{ day: '2026-12-25', revenue: 14.8 }],
};
const selection = { kind: 'TODAY', period: 'TODAY' };

test('mostra só a parte das recomendações, com a base de cada número', async () => {
  getCrossSellingResults.mockResolvedValue(data);
  render(<CrossSellingResults selection={selection} />);
  expect(await screen.findByText('Faturamento atribuído às recomendações')).toBeInTheDocument();
  expect(screen.getByText('50%')).toBeInTheDocument();
  expect(screen.getByText('1 de 2 compras em que o cliente viu recomendações.')).toBeInTheDocument();
  expect(screen.getByText('33,1%')).toBeInTheDocument();
  expect(screen.getByText('Batata')).toBeInTheDocument();
  expect(screen.getByText(/Não é lucro/)).toBeInTheDocument();
  expect(getCrossSellingResults).toHaveBeenCalledWith({ period: 'TODAY', from: undefined, to: undefined });
});

test('loja desligada sem vendas ou erro não mostra nada', async () => {
  getCrossSellingResults.mockResolvedValueOnce({ ...data, enabled: false, orders: 0 });
  const { container, unmount } = render(<CrossSellingResults selection={selection} />);
  await waitFor(() => expect(getCrossSellingResults).toHaveBeenCalled());
  expect(container).toBeEmptyDOMElement();
  unmount();
  getCrossSellingResults.mockRejectedValueOnce(new Error('403'));
  const failed = render(<CrossSellingResults selection={selection} />);
  await waitFor(() => expect(getCrossSellingResults).toHaveBeenCalledTimes(2));
  expect(failed.container).toBeEmptyDOMElement();
});
