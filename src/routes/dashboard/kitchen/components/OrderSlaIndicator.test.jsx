import { render, screen } from '@testing-library/react';
import { OrderSlaIndicator } from './OrderSlaIndicator';

const START = Date.parse('2026-12-06T21:00:00Z');

function order() {
  return {
    id: 8,
    orderStatus: 'ACTIVE',
    status: 'em_producao',
    fulfillment: 'entrega',
    slaStartedAt: new Date(START),
    slaDeadlineAt: new Date(START + 60 * 60000),
    slaMinMinutes: 20,
    slaMaxMinutes: 60,
  };
}

it('mostra a flag, o restante e a barra sem pedir o relógio de cada card', () => {
  render(<OrderSlaIndicator order={order()} now={START + 18 * 60000} />);
  expect(screen.getByRole('status')).toHaveTextContent('Dentro do prazo');
  expect(screen.getByRole('status')).toHaveTextContent('42 min restantes');
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '30');
});

it('pedido atrasado mostra o excedente e a barra cheia', () => {
  render(<OrderSlaIndicator order={order()} now={START + 68 * 60000} />);
  expect(screen.getByRole('status')).toHaveTextContent('Atrasado');
  expect(screen.getByRole('status')).toHaveTextContent('+8 min');
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
});
