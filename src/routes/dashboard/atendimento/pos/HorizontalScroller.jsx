import { forwardRef, useEffect, useRef, useState } from 'react';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Box, IconButton } from '@mui/material';

/** Mede se ainda há conteúdo à esquerda e à direita. */
function useHorizontalEdges(ref, deps) {
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const measure = () => {
      const max = node.scrollWidth - node.clientWidth;
      setEdges({ start: node.scrollLeft > 2, end: node.scrollLeft < max - 2 });
    };
    measure();
    node.addEventListener('scroll', measure, { passive: true });
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(node);
    return () => {
      node.removeEventListener('scroll', measure);
      observer?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return edges;
}

/** Roda do mouse (vertical) rola a faixa para os lados enquanto houver para onde ir. */
function useWheelToHorizontal(ref) {
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const onWheel = (event) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const max = node.scrollWidth - node.clientWidth;
      if (max <= 0) return;
      const atStart = node.scrollLeft <= 0 && event.deltaY < 0;
      const atEnd = node.scrollLeft >= max - 1 && event.deltaY > 0;
      if (atStart || atEnd) return;
      event.preventDefault();
      node.scrollLeft += event.deltaY;
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, [ref]);
}

const Arrow = forwardRef(function Arrow({ side, onClick, label }, ref) {
  return (
    <IconButton
      ref={ref}
      size="small"
      aria-label={label}
      onClick={onClick}
      className={`pos-scroll-arrow is-${side}`}
      sx={{
        position: 'absolute',
        top: '50%',
        transform: 'translateY(-50%)',
        [side === 'start' ? 'left' : 'right']: 0,
        zIndex: 2,
        width: 30,
        height: 30,
        border: '1px solid var(--color-border)',
        bgcolor: 'var(--color-surface)',
        boxShadow: '0 2px 8px rgba(15, 23, 42, 0.12)',
        '&:hover': { bgcolor: 'var(--color-primary-soft)' },
      }}
    >
      {side === 'start' ? <ChevronLeftIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />}
    </IconButton>
  );
});

/**
 * Faixa horizontal com setas quando há mais itens do que cabem, roda do mouse
 * rolando para os lados e o item selecionado sempre à vista.
 */
export function HorizontalScroller({
  children,
  itemCount,
  selectedKey,
  gap = 1,
  arrowGutter = 4,
  labels = { start: 'Anteriores', end: 'Mais' },
  dimmed = false,
  listProps = {},
  sx = {},
}) {
  const scrollRef = useRef(null);
  const edges = useHorizontalEdges(scrollRef, [itemCount]);
  useWheelToHorizontal(scrollRef);

  useEffect(() => {
    const node = scrollRef.current;
    const selected = node?.querySelector('[aria-pressed="true"]');
    selected?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [selectedKey]);

  const scrollBy = (direction) => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollBy({ left: direction * Math.max(160, node.clientWidth * 0.7), behavior: 'smooth' });
  };

  return (
    <Box sx={{ position: 'relative', minWidth: 0, maxWidth: '100%', opacity: dimmed ? 0.55 : 1 }}>
      {edges.start ? <Arrow side="start" label={labels.start} onClick={() => scrollBy(-1)} /> : null}
      <Box
        ref={scrollRef}
        {...listProps}
        sx={{
          display: 'flex',
          flexWrap: 'nowrap',
          gap,
          minWidth: 0,
          overflowX: 'auto',
          overflowY: 'hidden',
          pl: edges.start ? arrowGutter : 0,
          pr: edges.end ? arrowGutter : 0,
          scrollPaddingInline: '40px',
          WebkitOverflowScrolling: 'touch',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          ...sx,
        }}
      >
        {children}
      </Box>
      {edges.end ? <Arrow side="end" label={labels.end} onClick={() => scrollBy(1)} /> : null}
    </Box>
  );
}
