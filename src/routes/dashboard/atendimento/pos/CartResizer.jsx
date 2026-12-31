import { useRef } from 'react';
import { CART_WIDTH, clampCartWidth } from './posPreferences';

/** A área de produtos nunca fica mais estreita que isto ao arrastar. */
export const MIN_CATALOG_WIDTH = 420;

/**
 * Divisor entre produtos e pedido. Arrastar (mouse, toque ou caneta) ou usar as setas
 * muda a largura do pedido; a largura final é salva quando o arraste termina.
 */
export function CartResizer({ width, onPreview, onCommit }) {
  const dragRef = useRef(null);

  const limitFor = (handle) => {
    const container = handle?.parentElement;
    if (!container) return CART_WIDTH.max;
    const total = container.getBoundingClientRect().width;
    if (!total) return CART_WIDTH.max; // ainda sem medida: vale só o limite das preferências
    const room = total - MIN_CATALOG_WIDTH;
    return Math.max(CART_WIDTH.min, Math.min(CART_WIDTH.max, room));
  };

  const fit = (value, handle) => Math.min(limitFor(handle), clampCartWidth(value));

  const onPointerDown = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = { startX: event.clientX, startWidth: width, last: width };
  };

  const onPointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag) return;
    // O pedido fica à direita: arrastar para a esquerda aumenta a largura.
    const next = fit(drag.startWidth + (drag.startX - event.clientX), event.currentTarget);
    drag.last = next;
    onPreview(next);
  };

  const finish = () => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    onCommit(drag.last);
  };

  const onKeyDown = (event) => {
    const step = event.shiftKey ? 40 : 10;
    let next = null;
    if (event.key === 'ArrowLeft') next = width + step;
    else if (event.key === 'ArrowRight') next = width - step;
    else if (event.key === 'Home') next = CART_WIDTH.min;
    else if (event.key === 'End') next = CART_WIDTH.max;
    if (next == null) return;
    event.preventDefault();
    const value = fit(next, event.currentTarget);
    onPreview(value);
    onCommit(value);
  };

  return (
    <div
      className="counter-pos__resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label="Largura do pedido"
      aria-valuemin={CART_WIDTH.min}
      aria-valuemax={CART_WIDTH.max}
      aria-valuenow={width}
      tabIndex={0}
      title="Arraste para mudar a largura do pedido"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
      onLostPointerCapture={finish}
      onDoubleClick={() => {
        onPreview(CART_WIDTH.default);
        onCommit(CART_WIDTH.default);
      }}
      onKeyDown={onKeyDown}
    />
  );
}
