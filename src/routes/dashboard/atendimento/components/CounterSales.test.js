import { fireEvent, render, screen } from '@testing-library/react';
import Dialog from '@mui/material/Dialog';
import { CounterSales } from './CounterSales';

jest.mock('../pos/CounterPos', () => ({
  CounterPos: ({ toolbarAddon }) => (
    <div className="counter-pos">
      {toolbarAddon}
      <div className="counter-pos__search">
        <input aria-label="Buscar produto" />
      </div>
    </div>
  ),
}));

jest.mock('../pos/OpenCounterOrders', () => ({
  OpenCounterOrders: () => <div>lista de pedidos abertos</div>,
}));

function renderSales() {
  return render(
    <>
      <Dialog open={false} keepMounted>Nova mesa</Dialog>
      <Dialog open={false} keepMounted>Nova comanda</Dialog>
      <CounterSales onOpenAccount={jest.fn()} />
    </>,
  );
}

describe('atalhos do balcão', () => {
  it('F4 abre pedidos e F2 volta para a venda mesmo com diálogos keepMounted fechados', () => {
    renderSales();
    expect(document.querySelectorAll('[role="dialog"]').length).toBeGreaterThan(0);

    fireEvent.keyDown(window, { key: 'F4' });
    expect(screen.getByRole('button', { name: /Pedidos abertos/ })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.keyDown(window, { key: 'F2' });
    expect(screen.getByRole('button', { name: 'Nova venda' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('não troca de modo enquanto um diálogo está aberto', () => {
    render(
      <>
        <Dialog open>Forma de pagamento</Dialog>
        <CounterSales onOpenAccount={jest.fn()} />
      </>,
    );

    fireEvent.keyDown(window, { key: 'F4' });
    screen.getAllByRole('button', { name: 'Nova venda', hidden: true }).forEach((button) => {
      expect(button).toHaveAttribute('aria-pressed', 'true');
    });
  });
});
