import { useCallback, useEffect, useRef, useState } from 'react';
import { Container } from '@mui/material';
import { ChevronLeft, ChevronRight, LayoutGrid } from 'lucide-react';

function preferredScrollBehavior() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'smooth';
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

function readEdges(scroller) {
  if (!scroller) return { left: false, right: false };
  const maxScroll = scroller.scrollWidth - scroller.clientWidth;
  return {
    left: scroller.scrollLeft > 8,
    right: maxScroll - scroller.scrollLeft > 8,
  };
}

export default function PublicMenuCategoryNav({
  categories,
  activeId,
  onSelect,
  onOpenSheet,
  sheetOpen = false,
}) {
  const sentinelRef = useRef(null);
  const scrollerRef = useRef(null);
  const activeRef = useRef(null);
  const interactingRef = useRef(false);
  const pendingCenterRef = useRef(false);
  const [stuck, setStuck] = useState(false);
  const [edges, setEdges] = useState({ left: false, right: false });

  const updateEdges = useCallback(() => {
    const next = readEdges(scrollerRef.current);
    setEdges((prev) => (prev.left === next.left && prev.right === next.right ? prev : next));
  }, []);

  const centerActiveChip = useCallback(() => {
    if (interactingRef.current) {
      pendingCenterRef.current = true;
      return;
    }
    const scroller = scrollerRef.current;
    const chip = activeRef.current;
    if (!scroller || !chip) return;

    pendingCenterRef.current = false;
    const target = chip.offsetLeft - (scroller.clientWidth / 2) + (chip.clientWidth / 2);
    const nextLeft = Math.max(0, target);
    if (Math.abs(scroller.scrollLeft - nextLeft) < 8) {
      updateEdges();
      return;
    }
    if (typeof scroller.scrollTo === 'function') {
      scroller.scrollTo({ left: nextLeft, behavior: preferredScrollBehavior() });
    } else {
      scroller.scrollLeft = nextLeft;
    }
    updateEdges();
  }, [updateEdges]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting),
      { threshold: 0 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return undefined;

    updateEdges();
    scroller.addEventListener('scroll', updateEdges, { passive: true });
    window.addEventListener('resize', updateEdges);

    let resizeObserver;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        updateEdges();
        centerActiveChip();
      });
      resizeObserver.observe(scroller);
    }

    return () => {
      scroller.removeEventListener('scroll', updateEdges);
      window.removeEventListener('resize', updateEdges);
      resizeObserver?.disconnect();
    };
  }, [categories, updateEdges, centerActiveChip]);

  useEffect(() => {
    const stopInteraction = () => {
      interactingRef.current = false;
      if (!pendingCenterRef.current) return;
      window.requestAnimationFrame(centerActiveChip);
    };
    window.addEventListener('pointerup', stopInteraction);
    window.addEventListener('pointercancel', stopInteraction);
    return () => {
      window.removeEventListener('pointerup', stopInteraction);
      window.removeEventListener('pointercancel', stopInteraction);
    };
  }, [centerActiveChip]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(centerActiveChip);
    return () => window.cancelAnimationFrame(frame);
  }, [activeId, categories, centerActiveChip]);

  useEffect(() => {
    window.addEventListener('resize', centerActiveChip);
    return () => window.removeEventListener('resize', centerActiveChip);
  }, [centerActiveChip]);

  const scrollByPage = (direction) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const delta = Math.max(140, Math.round(scroller.clientWidth * 0.72)) * direction;
    if (typeof scroller.scrollBy === 'function') {
      scroller.scrollBy({ left: delta, behavior: preferredScrollBehavior() });
    } else {
      scroller.scrollLeft += delta;
    }
  };

  if (!categories?.length) return null;

  return (
    <>
      <div ref={sentinelRef} className="public-menu-catbar-sentinel" aria-hidden="true" />
      <nav
        className={`public-menu-catbar${stuck ? ' is-stuck' : ''}`}
        aria-label="Categorias"
      >
        <Container maxWidth="sm" className="public-menu-catbar-inner">
          <button
            type="button"
            className="public-menu-catbar-all"
            onClick={onOpenSheet}
            aria-haspopup="dialog"
            aria-expanded={sheetOpen}
          >
            <LayoutGrid size={16} aria-hidden="true" />
            <span>Categorias</span>
          </button>

          <div className={`public-menu-catbar-track${edges.left ? ' has-left' : ''}${edges.right ? ' has-right' : ''}`}>
            <span
              className={`public-menu-catbar-fade is-left${edges.left ? ' is-visible' : ''}`}
              aria-hidden="true"
            />
            {edges.left ? (
              <button
                type="button"
                className="public-menu-catbar-arrow is-left"
                onClick={() => scrollByPage(-1)}
                aria-label="Ver categorias anteriores"
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
            ) : null}

            <div
              className="public-menu-catbar-scroller"
              ref={scrollerRef}
              onPointerDown={() => { interactingRef.current = true; }}
            >
              {categories.map((category) => {
                const active = String(category.id) === String(activeId);
                const count = category.products?.length || 0;
                return (
                  <button
                    key={category.id}
                    type="button"
                    ref={active ? activeRef : null}
                    className={`public-menu-cat-chip${active ? ' is-active' : ''}`}
                    onClick={() => onSelect(category.id)}
                    aria-current={active ? 'true' : undefined}
                    aria-label={`${category.name}, ${count} ${count === 1 ? 'opção' : 'opções'}`}
                  >
                    <span className="public-menu-cat-chip-name">{category.name}</span>
                    <span className="public-menu-cat-chip-count" aria-hidden="true">{count}</span>
                  </button>
                );
              })}
            </div>

            <span
              className={`public-menu-catbar-fade is-right${edges.right ? ' is-visible' : ''}`}
              aria-hidden="true"
            />
            {edges.right ? (
              <button
                type="button"
                className="public-menu-catbar-arrow is-right"
                onClick={() => scrollByPage(1)}
                aria-label="Ver próximas categorias"
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </Container>
      </nav>
    </>
  );
}
