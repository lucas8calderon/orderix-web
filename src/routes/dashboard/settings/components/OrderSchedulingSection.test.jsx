import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { OrderSchedulingSection } from './OrderSchedulingSection';
import { getOrderScheduling, updateOrderScheduling } from '../../../../services/orderSchedule';

jest.mock('../../../../services/orderSchedule', () => ({
  ...jest.requireActual('../../../../services/orderSchedule'),
  getOrderScheduling: jest.fn(),
  updateOrderScheduling: jest.fn(),
}));

const week = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, enabled: weekday < 6, intervals: [{ open: '08:00', close: '18:00' }] }));
const settings = {
  mode: 'READY_ONLY', defaultLeadMinutes: 2880, deliverySchedule: week, pickupSchedule: week, slotIntervalMinutes: 60,
  dailyOrderLimit: null, maxAdvanceDays: 30, blockedDates: [], acceptOutsideHours: true, timezone: 'America/Sao_Paulo',
};

describe('OrderSchedulingSection', () => {
  beforeEach(() => {
    getOrderScheduling.mockResolvedValue(settings);
    updateOrderScheduling.mockImplementation((payload) => Promise.resolve({ ...settings, ...payload }));
  });

  it('começa em pronta entrega, sem mostrar as regras', async () => {
    render(<OrderSchedulingSection />);
    expect(await screen.findByRole('radio', { name: /^Pronta entrega Os pedidos/ })).toBeChecked();
    expect(screen.queryByLabelText('Prazo mínimo padrão')).not.toBeInTheDocument();
  });

  it('salva o modelo misto com prazo, limite e data bloqueada', async () => {
    render(<OrderSchedulingSection />);
    fireEvent.click(await screen.findByRole('radio', { name: /Pronta entrega e encomendas/ }));
    fireEvent.change(screen.getByLabelText('Prazo mínimo padrão'), { target: { value: '72' } });
    fireEvent.change(screen.getByLabelText('Limite de pedidos por dia'), { target: { value: '12' } });
    fireEvent.change(screen.getByLabelText('Nova data'), { target: { value: '2099-12-25' } });
    fireEvent.click(screen.getByRole('button', { name: 'Bloquear data' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(updateOrderScheduling).toHaveBeenCalledWith(expect.objectContaining({
      mode: 'MIXED', defaultLeadMinutes: 4320, dailyOrderLimit: 12, maxAdvanceDays: 30, slotIntervalMinutes: 60, blockedDates: ['2099-12-25'],
    })));
    expect(await screen.findByText('Configurações de encomendas salvas.')).toBeInTheDocument();
  });
});
