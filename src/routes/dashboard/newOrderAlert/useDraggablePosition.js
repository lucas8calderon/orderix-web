import { useCallback, useEffect, useRef, useState } from 'react';

// Posição medida das bordas direita e inferior: o botão continua no canto certo quando a janela muda de tamanho.
export const POSITION_KEY = 'weper.newOrderAlert.position';
export const DEFAULT_POSITION = { right: 24, bottom: 96 };
const MARGIN = 8;
// Abaixo disso é um clique, não um arraste.
const DRAG_THRESHOLD = 5;

export function clampPosition(position, size, viewport) {
  const maxRight = Math.max(MARGIN, viewport.width - size - MARGIN);
  const maxBottom = Math.max(MARGIN, viewport.height - size - MARGIN);
  return {
    right: Math.round(Math.min(Math.max(position.right, MARGIN), maxRight)),
    bottom: Math.round(Math.min(Math.max(position.bottom, MARGIN), maxBottom)),
  };
}

function readPosition() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(POSITION_KEY));
    if (saved && Number.isFinite(saved.right) && Number.isFinite(saved.bottom)) return saved;
  } catch {
    // Valor corrompido: volta ao padrão.
  }
  return DEFAULT_POSITION;
}

const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });

export function useDraggablePosition(size = 56) {
  const [position, setPosition] = useState(() => clampPosition(readPosition(), size, viewport()));
  const drag = useRef(null);
  const moved = useRef(false);

  useEffect(() => {
    const onResize = () => setPosition((current) => clampPosition(current, size, viewport()));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [size]);

  const onPointerDown = useCallback((event) => {
    if (event.button !== undefined && event.button !== 0) return;
    moved.current = false;
    drag.current = { x: event.clientX, y: event.clientY, start: position, id: event.pointerId };
  }, [position]);

  const onPointerMove = useCallback((event) => {
    const state = drag.current;
    if (!state) return;
    const dx = event.clientX - state.x;
    const dy = event.clientY - state.y;
    if (!moved.current && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!moved.current) {
      moved.current = true;
      event.currentTarget.setPointerCapture?.(state.id);
    }
    setPosition(clampPosition({ right: state.start.right - dx, bottom: state.start.bottom - dy }, size, viewport()));
  }, [size]);

  const onPointerUp = useCallback(() => {
    if (!drag.current) return;
    drag.current = null;
    if (moved.current) {
      setPosition((current) => {
        try {
          window.localStorage.setItem(POSITION_KEY, JSON.stringify(current));
        } catch {
          // Sem armazenamento, a posição vale só até recarregar.
        }
        return current;
      });
    }
  }, []);

  // Depois de arrastar, o clique que o navegador dispara ao soltar não abre a lista.
  const consumeDrag = useCallback(() => {
    const wasDrag = moved.current;
    moved.current = false;
    return wasDrag;
  }, []);

  const reset = useCallback(() => {
    try {
      window.localStorage.removeItem(POSITION_KEY);
    } catch {
      // ignora
    }
    setPosition(clampPosition(DEFAULT_POSITION, size, viewport()));
  }, [size]);

  return {
    position,
    consumeDrag,
    reset,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  };
}
