import { useCallback, useEffect, useRef, useState } from 'react';

export function publicMenuSectionId(categoryId) {
  return `public-menu-cat-${categoryId}`;
}

function preferredScrollBehavior() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'smooth';
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

function normalizeCategoryId(raw) {
  if (raw == null || raw === '') return null;
  return Number.isNaN(Number(raw)) ? raw : Number(raw);
}

/**
 * Mantém a categoria ativa alinhada à seção visível.
 * A rolagem programática pausa o observador para não brigar com o toque do cliente.
 */
export default function usePublicMenuCategoryScroll(categoryIds = [], { enabled = true, offset = 76 } = {}) {
  const [activeId, setActiveId] = useState(null);
  const lockRef = useRef(false);
  const unlockTimer = useRef(null);
  const syncRef = useRef(() => {});
  const idsKey = categoryIds.map(String).join(',');
  const resolvedActiveId = !enabled || !categoryIds.length
    ? null
    : (categoryIds.some((id) => String(id) === String(activeId)) ? activeId : categoryIds[0]);

  const unlockSoon = useCallback((delay = 900) => {
    if (unlockTimer.current) window.clearTimeout(unlockTimer.current);
    unlockTimer.current = window.setTimeout(() => {
      lockRef.current = false;
      syncRef.current();
    }, delay);
  }, []);

  useEffect(() => {
    if (!enabled || !categoryIds.length) {
      syncRef.current = () => {};
      return undefined;
    }

    const elements = categoryIds
      .map((id) => document.getElementById(publicMenuSectionId(id)))
      .filter(Boolean);

    if (!elements.length || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }

    const syncActiveCategory = () => {
      if (lockRef.current) return;

      // A linha fica um pouco abaixo da barra fixa, para a seção
      // cujo título já apareceu logo abaixo dela ser a ativa.
      const line = offset + 36;
      let passed = null;
      let passedTop = -Infinity;
      let upcoming = null;
      let upcomingTop = Infinity;

      elements.forEach((el) => {
        const top = el.getBoundingClientRect().top;
        const raw = el.getAttribute('data-category-id');
        if (raw == null) return;
        if (top <= line && top >= passedTop) {
          passedTop = top;
          passed = raw;
        } else if (top > line && top < upcomingTop) {
          upcomingTop = top;
          upcoming = raw;
        }
      });

      const next = normalizeCategoryId(passed || upcoming);
      if (next != null) setActiveId(next);
    };

    const observer = new IntersectionObserver(syncActiveCategory, {
      root: null,
      rootMargin: `-${Math.max(0, offset - 24)}px 0px -35% 0px`,
      threshold: [0, 0.01, 0.1, 0.25, 0.5, 1],
    });

    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        syncActiveCategory();
      });
    };

    syncRef.current = syncActiveCategory;
    elements.forEach((el) => observer.observe(el));
    window.addEventListener('scroll', onScroll, { passive: true });
    syncActiveCategory();

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
      syncRef.current = () => {};
    };
    // idsKey captura a identidade da lista sem depender da referência do array.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, idsKey, offset]);

  const scrollToCategory = useCallback((id) => {
    const el = document.getElementById(publicMenuSectionId(id));
    if (!el) return;
    setActiveId(id);
    lockRef.current = true;
    if (typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'start' });
    }
    unlockSoon(preferredScrollBehavior() === 'auto' ? 80 : 900);
  }, [unlockSoon]);

  useEffect(() => () => {
    if (unlockTimer.current) window.clearTimeout(unlockTimer.current);
  }, []);

  return { activeId: resolvedActiveId, scrollToCategory };
}
