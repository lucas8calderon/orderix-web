import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import ScheduledOrders, { agendaRange } from './ScheduledOrders';
import { matchesScheduleFilter, upcomingLast } from './ScheduleFilter';
import { getScheduledOrders } from '../../../services/orderSchedule';

jest.mock('../../../services/orderSchedule', () => ({
  ...jest.requireActual('../../../services/orderSchedule'),
  getScheduledOrders: jest.fn(),
}));

const base = {
  scheduleTimeZone: 'America/Sao_Paulo', orderSource: 'DELIVERY', status: 'ACTIVE', kitchenStatus: 'NEW',
  products: [{ name: 'Bolo personalizado', quantity: 1, value: 120 }], totalAmount: 120, paymentMethod: 'PIX',
};
const orders = [
  { ...base, id: 1, displayCode: '1042', customerName: 'Maria Silva', deliveryFulfillment: 'PICKUP', onlinePayment: true, scheduledFor: '2026-12-26T17:00:00' },
  { ...base, id: 2, displayCode: '1043', customerName: 'João', deliveryFulfillment: 'DELIVERY', kitchenStatus: 'READY', scheduledFor: '2026-12-28T13:00:00' },
  { ...base, id: 3, displayCode: '1044', customerName: 'Ana', deliveryFulfillment: 'PICKUP', status: 'CANCELLED', scheduledFor: '2026-12-26T18:00:00' },
];
const summary = { today: 1, tomorrow: 0, upcoming: 2, month: 2, totalAmount: 240, pendingAmount: 120 };

describe('Agenda de encomendas', () => {
  beforeEach(() => {
    getScheduledOrders.mockReset();
    getScheduledOrders.mockResolvedValue({ timezone: 'America/Sao_Paulo', today: '2026-12-26', summary, orders });
  });

  it('mostra indicadores, pedidos e pagamento', async () => {
    render(<ScheduledOrders />);
    expect(await screen.findByText('#1042 · Maria Silva')).toBeInTheDocument();
    expect(screen.getByText('14:00')).toBeInTheDocument();
    expect(screen.getByText('Pago online')).toBeInTheDocument();
    expect(screen.getByText('A receber na entrega')).toBeInTheDocument();
    expect(screen.queryByText(/Ana/)).not.toBeInTheDocument();
    expect(within(screen.getByText('Falta receber').parentElement).getByText(/120,00/)).toBeInTheDocument();
  });

  it('busca por cliente ou número e filtra a modalidade', async () => {
    render(<ScheduledOrders />);
    await screen.findByText('#1042 · Maria Silva');
    fireEvent.change(screen.getByLabelText('Cliente ou número do pedido'), { target: { value: 'joao' } });
    expect(screen.queryByText('#1042 · Maria Silva')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Cliente ou número do pedido'), { target: { value: '#1042' } });
    expect(screen.getByText('#1042 · Maria Silva')).toBeInTheDocument();
  });

  it('abre o dia a partir do mês', async () => {
    render(<ScheduledOrders />);
    await screen.findByText('#1042 · Maria Silva');
    fireEvent.click(screen.getByRole('tab', { name: 'Mês' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Sábado, 26 de dezembro de 2026: 1 encomenda' }));
    await waitFor(() => expect(getScheduledOrders).toHaveBeenLastCalledWith('2026-12-26', '2026-12-26'));
  });

  it('calcula o intervalo de cada visualização', () => {
    expect(agendaRange('week', '2026-12-26', '2026-12-26')).toEqual({ from: '2026-12-20', to: '2026-12-26' });
    expect(agendaRange('month', '2026-12-26', '2026-12-26')).toEqual({ from: '2026-11-29', to: '2027-01-02' });
  });

  it('separa a fila imediata das encomendas de outro dia', () => {
    const now = Date.parse('2026-12-26T12:00:00Z');
    const list = [orders[1], { id: 9 }, orders[0]];
    expect(upcomingLast(list, now).map((order) => order.id)).toEqual([9, 1, 2]);
    expect(list.filter((order) => matchesScheduleFilter(order, 'TODAY', now)).map((order) => order.id)).toEqual([1]);
    expect(list.filter((order) => matchesScheduleFilter(order, 'IMMEDIATE', now)).map((order) => order.id)).toEqual([9]);
    const immediate = [{ id: 1 }, { id: 2 }];
    expect(upcomingLast(immediate, now)).toBe(immediate);
  });
});
