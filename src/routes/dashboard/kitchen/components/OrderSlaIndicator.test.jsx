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
  const { container } = render(<OrderSlaIndicator order={order()} now={START + 18 * 60000} />);
  expect(screen.getByRole('status')).toHaveTextContent('Dentro do prazo');
  expect(screen.getByRole('status')).toHaveTextContent('42 min restantes');
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '30');
  expect(container.querySelector('.order-sla__icon')).toBeNull();
  expect(container.querySelector('.order-sla__meta')).toBeNull();
});

it('prazo crítico no card compacto diz quantos minutos restam', () => {
  render(<OrderSlaIndicator order={order()} now={START + 51 * 60000} />);
  expect(screen.getByRole('status')).toHaveTextContent('Prazo crítico');
  expect(screen.getByRole('status')).toHaveTextContent('9 min restantes');
});

it('o card largo mostra o minuto grande, o percentual e a faixa da loja', () => {
  const { container } = render(<OrderSlaIndicator order={order()} detailed now={START + 30 * 60000} />);
  const status = screen.getByRole('status');
  expect(status).toHaveTextContent('Atenção');
  expect(status).toHaveTextContent('30 min');
  expect(status).not.toHaveTextContent('restantes');
  expect(status).toHaveTextContent('50% do prazo consumido');
  expect(status).toHaveTextContent('20-60 min');
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
  expect(container.querySelector('.order-sla__icon')).not.toBeNull();
  const bar = status.querySelector('.order-sla__bar');
  const meta = status.querySelector('.order-sla__meta');
  expect(bar.compareDocumentPosition(meta) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it('pedido atrasado mostra o excedente e a barra cheia', () => {
  render(<OrderSlaIndicator order={order()} now={START + 68 * 60000} />);
  expect(screen.getByRole('status')).toHaveTextContent('Atrasado');
  expect(screen.getByRole('status')).toHaveTextContent('+8 min');
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
});
