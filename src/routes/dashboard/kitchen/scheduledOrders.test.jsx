import { render, screen } from '@testing-library/react';
import { mapKitchenOrder } from './kitchenOrderMap';
import { isLateKitchenOrder } from './kitchenFilters';
import { describeKitchenTime } from './utils/kitchenTime';
import { KitchenOrderCard } from './components/KitchenOrderCard';
import { receiptHtml } from '../../../printing/thermalPrint';
import { buildCourierBoard } from '../../courier-board/courierBoardOrders';

jest.mock('react-beautiful-dnd', () => ({
  Draggable: ({ children }) => children({ innerRef: jest.fn(), draggableProps: {}, dragHandleProps: {} }, {}),
}));

const raw = {
  id: 7, displayCode: '1042', customerName: 'Maria Silva', status: 'ACTIVE', kitchenStatus: 'NEW',
  orderSource: 'DELIVERY', deliveryFulfillment: 'PICKUP', paymentMethod: 'PIX', onlinePayment: true,
  createdAt: '2026-12-20T12:00:00', scheduledFor: '2026-12-26T17:00:00', scheduleTimeZone: 'America/Sao_Paulo',
  totalAmount: 249.9,
  products: [{ name: 'Bolo personalizado', quantity: 1, value: 120 }, { name: 'Salgados', quantity: 100, value: 0.799 }],
};
const before = Date.parse('2026-12-24T17:00:00Z');
const after = Date.parse('2026-12-26T17:30:00Z');

describe('encomenda na operação', () => {
  it('não atrasa pela hora da compra', () => {
    const order = mapKitchenOrder(raw);
    expect(isLateKitchenOrder(order, before)).toBe(false);
    expect(describeKitchenTime(order, before)).toEqual({ text: 'Daqui a 2 dias', tone: 'ok' });
    expect(isLateKitchenOrder(order, after)).toBe(true);
    expect(describeKitchenTime(order, after)).toEqual({ text: 'Atrasado há 30 min', tone: 'late' });
    expect(isLateKitchenOrder(mapKitchenOrder({ ...raw, scheduledFor: null }), before)).toBe(true);
  });

  it('mostra data, horário, pagamento e o botão de iniciar produção', () => {
    render(<KitchenOrderCard order={mapKitchenOrder(raw)} index={0} canAdvance nextStatusLabel="Em Produção" onOpen={jest.fn()} onAdvance={jest.fn()} />);
    expect(screen.getByText('PEDIDO AGENDADO')).toBeInTheDocument();
    expect(screen.getByText('Data da retirada').nextSibling).toHaveTextContent('26/12/2026');
    expect(screen.getByText('14:00')).toBeInTheDocument();
    expect(screen.getByText('PIX online aprovado')).toBeInTheDocument();
    expect(screen.getByText('Iniciar produção')).toBeInTheDocument();
  });

  it('não muda o cartão imediato', () => {
    render(<KitchenOrderCard order={mapKitchenOrder({ ...raw, scheduledFor: null })} index={0} canAdvance nextStatusLabel="Em Produção" onOpen={jest.fn()} onAdvance={jest.fn()} />);
    expect(screen.queryByText('PEDIDO AGENDADO')).not.toBeInTheDocument();
    expect(screen.queryByText('Iniciar produção')).not.toBeInTheDocument();
    expect(screen.queryByText(/249,90/)).not.toBeInTheDocument();
  });

  it.each([
    ['retirada', { ...raw }, {}],
    ['entrega', { ...raw, deliveryFulfillment: 'DELIVERY' }, {}],
    ['via da cozinha', { ...raw, deliveryFulfillment: 'DELIVERY' }, { copy: 'kitchen' }],
  ])('imprime o cabeçalho na %s', (_, order, options) => {
    const html = receiptHtml({ orders: [order] }, { ...options, estimateMin: 30, estimateMax: 60 });
    expect(html).toContain('PEDIDO AGENDADO');
    expect(html).toContain('DATA AGENDADA: 26/12/2026');
    expect(html).toContain('HORÁRIO: 14:00');
    expect(html).toContain(`MODALIDADE: ${order.deliveryFulfillment === 'PICKUP' ? 'Retirada' : 'Entrega'}`);
    expect(html).not.toContain('Entrega prevista');
    expect(receiptHtml({ orders: [{ ...order, scheduledFor: null }] }, options)).not.toContain('AGENDAD');
  });

  it('encomenda de outro dia fica fora da TV do motoboy', () => {
    const order = { ...raw, deliveryFulfillment: 'DELIVERY' };
    expect(buildCourierBoard([{ ...order, scheduledFor: '2099-12-26T17:00:00' }]).preparing).toHaveLength(0);
    expect(buildCourierBoard([{ ...order, scheduledFor: '2020-12-26T17:00:00' }]).preparing).toHaveLength(1);
  });
});
