import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import LoyaltyHistoryTab from './LoyaltyHistoryTab';
import { getLoyaltyCustomerHistory, getLoyaltyCustomers } from '../../../services/loyaltyService';

jest.mock('../../../services/loyaltyService', () => ({
  getLoyaltyCustomers: jest.fn(),
  getLoyaltyCustomerHistory: jest.fn(),
  revokeLoyaltyReward: jest.fn(),
}));

const page = (content) => ({
  data: { content, totalElements: content.length, totalPages: 1, number: 0, size: 20 },
});

describe('LoyaltyHistoryTab — ordenação por selos', () => {
  beforeEach(() => {
    getLoyaltyCustomers.mockResolvedValue(page([
      { customerId: 2, name: 'Lucas', phone: '11999990000', availableStamps: 3, requiredStamps: 10, eligibleOrders: 3, rewardsEarned: 0, rewardsUsed: 0, lastOrderAt: null, lastMovementAt: null, status: 'NEAR' },
      { customerId: 1, name: 'Ana', phone: '11988880000', availableStamps: 1, requiredStamps: 10, eligibleOrders: 1, rewardsEarned: 0, rewardsUsed: 0, lastOrderAt: null, lastMovementAt: null, status: 'ACTIVE' },
    ]));
    getLoyaltyCustomerHistory.mockResolvedValue({ data: { rewards: [], transactions: [] } });
  });

  it('carrega com ordenação padrão Mais selos e permite trocar', async () => {
    render(<LoyaltyHistoryTab />);

    await waitFor(() => expect(getLoyaltyCustomers).toHaveBeenCalled());
    expect(getLoyaltyCustomers).toHaveBeenCalledWith(expect.objectContaining({
      sort: 'STAMPS_DESC', filter: '', search: '', page: 0, size: 20,
    }));

    expect(await screen.findByText('Lucas')).toBeInTheDocument();
    expect(screen.getByLabelText('Ordenar por')).toHaveTextContent('Mais selos');

    fireEvent.mouseDown(screen.getByLabelText('Ordenar por'));
    fireEvent.click(within(screen.getByRole('listbox')).getByText('Última movimentação'));

    await waitFor(() => expect(getLoyaltyCustomers).toHaveBeenCalledWith(expect.objectContaining({
      sort: 'RECENT',
    })));
  });

  it('mantém situação ao mudar a ordenação', async () => {
    render(<LoyaltyHistoryTab />);
    await screen.findByText('Lucas');

    fireEvent.mouseDown(screen.getByLabelText('Situação'));
    fireEvent.click(within(screen.getByRole('listbox')).getByText('Perto do brinde'));

    await waitFor(() => expect(getLoyaltyCustomers).toHaveBeenCalledWith(expect.objectContaining({
      filter: 'NEAR',
      sort: 'STAMPS_DESC',
    })));

    fireEvent.mouseDown(screen.getByLabelText('Ordenar por'));
    fireEvent.click(within(screen.getByRole('listbox')).getByText('Menos selos'));

    await waitFor(() => expect(getLoyaltyCustomers).toHaveBeenCalledWith(expect.objectContaining({
      filter: 'NEAR',
      sort: 'STAMPS_ASC',
    })));
  });
});
