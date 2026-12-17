import { fireEvent, render, screen } from '@testing-library/react';
import { OpenCounterOrders } from './OpenCounterOrders';
import { getTableAccount } from '../service/accountService';

jest.mock('../service/accountService', () => ({
  getTableAccount: jest.fn(),
}));

const orders = [
  {
    id: 10,
    status: 'ACTIVE',
    customerName: 'Ana',
    createdAt: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
    products: [{ id: 1, name: 'Café', quantity: 2, value: 5 }],
  },
  {
    id: 11,
    status: 'CANCELLED',
    customerName: 'Bruno',
    cancelledAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    products: [{ id: 2, name: 'Suco', quantity: 1, value: 8 }],
  },
  {
    id: 12,
    status: 'CLOSED',
    paymentStatus: 'APPROVED',
    customerName: 'Fechado',
    products: [{ id: 3, name: 'Água', quantity: 1, value: 4 }],
  },
  {
    id: 13,
    status: 'ACTIVE',
    paymentStatus: 'PAID_EXTERNALLY',
    customerName: 'Carla',
    createdAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    products: [{ id: 4, name: 'Bolo', quantity: 1, value: 12 }],
  },
  {
    id: 14,
    status: 'ACTIVE',
    paymentStatus: 'PENDING',
    customerName: 'Diego',
    products: [{ id: 5, name: 'Chá', quantity: 1, value: 6 }],
  },
];

describe('pedidos abertos do balcão', () => {
  beforeEach(() => {
    getTableAccount.mockResolvedValue({ data: { orders } });
  });

  it('mostra só vendas ativas e localiza pelo número', async () => {
    const onOpenAccount = jest.fn();
    render(<OpenCounterOrders visible onOpenAccount={onOpenAccount} />);

    expect(await screen.findByRole('button', { name: 'Abrir pedido 10' })).toBeInTheDocument();
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.getByText('Carla')).toBeInTheDocument();
    expect(screen.getByText('Pago')).toBeInTheDocument();
    expect(screen.getAllByText('Não pago').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Em aberto').length).toBeGreaterThan(1);
    expect(screen.queryByText('Bruno')).not.toBeInTheDocument();
    expect(screen.queryByText('Fechado')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Buscar pedido de balcão'), { target: { value: '10' } });
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.queryByText('Carla')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Buscar pedido de balcão'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pagos' }));
    expect(screen.getByText('Carla')).toBeInTheDocument();
    expect(screen.queryByText('Ana')).not.toBeInTheDocument();
    expect(screen.queryByText('Diego')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Buscar pedido de balcão'), { target: { value: 'carla' } });
    expect(screen.getByText('Carla')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Buscar pedido de balcão'), { target: { value: 'ana' } });
    expect(screen.queryByText('Ana')).not.toBeInTheDocument();
    expect(screen.queryByText('Carla')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Buscar pedido de balcão'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Não pagos' }));
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.getByText('Diego')).toBeInTheDocument();
    expect(screen.queryByText('Carla')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Não pagos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelados' }));
    expect(await screen.findByText('Bruno')).toBeInTheDocument();
    expect(screen.queryByText('Ana')).not.toBeInTheDocument();
    expect(screen.queryByText('Carla')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Em aberto' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir pedido 10' }));
    expect(onOpenAccount).toHaveBeenCalledWith({ kind: 'counter', id: 10, number: '10' });
  });

  it('mostra em Pagos os pedidos cobrados e finalizados desde a abertura do caixa', async () => {
    const cashOpenedAt = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    getTableAccount.mockResolvedValue({
      data: {
        orders: [
          ...orders,
          {
            id: 20,
            status: 'CLOSED',
            customerName: 'Eva',
            closedAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
            products: [{ id: 6, name: 'Açaí', quantity: 1, value: 20 }],
          },
          {
            id: 21,
            status: 'CLOSED',
            customerName: 'Caixa anterior',
            closedAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
            products: [{ id: 7, name: 'Água', quantity: 1, value: 4 }],
          },
        ],
      },
    });
    const onCountChange = jest.fn();
    render(<OpenCounterOrders visible cashOpenedAt={cashOpenedAt} onCountChange={onCountChange} />);

    expect(await screen.findByText('Ana')).toBeInTheDocument();
    expect(screen.queryByText('Eva')).not.toBeInTheDocument();
    expect(onCountChange).toHaveBeenLastCalledWith(3);

    fireEvent.click(screen.getByRole('button', { name: 'Pagos' }));
    expect(screen.getByText('Eva')).toBeInTheDocument();
    expect(screen.getByText('Carla')).toBeInTheDocument();
    expect(screen.getByText('Finalizado')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pedido 20 finalizado' })).toBeDisabled();
    expect(screen.queryByText('Caixa anterior')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Não pagos' }));
    expect(screen.queryByText('Eva')).not.toBeInTheDocument();
  });

  it('lista o pedido mais novo antes do mais velho', async () => {
    getTableAccount.mockResolvedValue({
      data: {
        orders: [
          { id: 139, status: 'ACTIVE', customerName: 'Velho', createdAt: '2026-11-07T10:00:00', products: [] },
          { id: 140, status: 'ACTIVE', customerName: 'Novo', createdAt: '2026-11-07T13:27:00', products: [] },
          { id: 138, status: 'ACTIVE', customerName: 'Empate', createdAt: '2026-11-07T13:27:00', products: [] },
        ],
      },
    });
    render(<OpenCounterOrders visible />);
    const cards = await screen.findAllByRole('button', { name: /Abrir pedido/ });
    expect(cards.map((node) => node.getAttribute('aria-label'))).toEqual([
      'Abrir pedido 140',
      'Abrir pedido 138',
      'Abrir pedido 139',
    ]);
  });

  it('deixa entrega e retirada só na aba Delivery e fora da contagem', async () => {
    const onCountChange = jest.fn();
    getTableAccount.mockResolvedValue({
      data: {
        orders: [
          orders[0],
          { ...orders[3], id: 8, customerName: 'Entrega paga', orderSource: 'DELIVERY', salesChannel: 'delivery' },
          { ...orders[3], id: 5, customerName: 'Retirada paga', orderSource: 'PICKUP' },
        ],
      },
    });
    render(<OpenCounterOrders visible onCountChange={onCountChange} onOpenAccount={jest.fn()} />);

    expect(await screen.findByText('Ana')).toBeInTheDocument();
    expect(screen.queryByText('Entrega paga')).not.toBeInTheDocument();
    expect(screen.queryByText('Retirada paga')).not.toBeInTheDocument();
    expect(onCountChange).toHaveBeenLastCalledWith(1);
  });
});
