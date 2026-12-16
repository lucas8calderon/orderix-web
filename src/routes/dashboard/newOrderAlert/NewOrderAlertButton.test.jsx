import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NewOrderAlertButton } from './NewOrderAlertButton';

describe('botão flutuante de pedido novo', () => {
  it('fica oculto quando não há pedido novo', () => {
    render(
      <NewOrderAlertButton count={0} toastOpen={false} onOpen={jest.fn()} onDismissToast={jest.fn()} />
    );
    expect(screen.queryByRole('button', { name: /pedido/i })).not.toBeInTheDocument();
  });

  it('mostra o badge acessível e o clique abre a lista', async () => {
    const onOpen = jest.fn();
    render(
      <NewOrderAlertButton count={3} toastOpen={false} onOpen={onOpen} onDismissToast={jest.fn()} />
    );
    await userEvent.click(screen.getByRole('button', { name: '3 pedidos novos' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('acompanha o som com um aviso curto', () => {
    render(
      <NewOrderAlertButton count={1} toastOpen onOpen={jest.fn()} onDismissToast={jest.fn()} />
    );
    expect(screen.getByRole('button', { name: '1 pedido novo' })).toBeInTheDocument();
    expect(screen.getByText('Novo pedido')).toBeInTheDocument();
  });
});

describe('botão de pedido novo arrastável', () => {
  const { fireEvent } = require('@testing-library/react');
  const { POSITION_KEY, clampPosition } = require('./useDraggablePosition');
  // O jsdom não tem PointerEvent: sem ele as coordenadas chegam vazias.
  beforeAll(() => {
    if (!window.PointerEvent) {
      window.PointerEvent = class PointerEvent extends MouseEvent {
        constructor(type, init = {}) {
          super(type, init);
          this.pointerId = init.pointerId;
        }
      };
    }
  });
  beforeEach(() => window.localStorage.clear());

  it('arrastar muda o lugar, guarda a posição e não abre a lista', () => {
    const onOpen = jest.fn();
    render(<NewOrderAlertButton count={2} toastOpen={false} onOpen={onOpen} onDismissToast={jest.fn()} />);
    const button = screen.getByRole('button', { name: '2 pedidos novos' });
    fireEvent.pointerDown(button, { clientX: 500, clientY: 500, button: 0, pointerId: 1 });
    fireEvent.pointerMove(button, { clientX: 400, clientY: 300, pointerId: 1 });
    fireEvent.pointerUp(button, { pointerId: 1 });
    fireEvent.click(button);
    expect(onOpen).not.toHaveBeenCalled();
    expect(JSON.parse(window.localStorage.getItem(POSITION_KEY))).toEqual({ right: 124, bottom: 296 });
  });

  it('um toque curto continua abrindo a lista', () => {
    const onOpen = jest.fn();
    render(<NewOrderAlertButton count={1} toastOpen={false} onOpen={onOpen} onDismissToast={jest.fn()} />);
    const button = screen.getByRole('button', { name: '1 pedido novo' });
    fireEvent.pointerDown(button, { clientX: 500, clientY: 500, button: 0, pointerId: 1 });
    fireEvent.pointerMove(button, { clientX: 502, clientY: 501, pointerId: 1 });
    fireEvent.pointerUp(button, { pointerId: 1 });
    fireEvent.click(button);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('a posição nunca sai da tela', () => {
    expect(clampPosition({ right: -50, bottom: 5000 }, 56, { width: 800, height: 600 })).toEqual({ right: 8, bottom: 536 });
  });
});
