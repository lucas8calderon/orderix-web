import { useEffect, useRef } from 'react';

/** Folga depois da virada, para o servidor já responder com a situação nova. */
const GRACE_MS = 2000;
/** Acima disso o navegador pode adiar o timer; a checagem ao voltar para a aba cobre o resto. */
const MAX_DELAY_MS = 6 * 60 * 60 * 1000;

/** ISO-8601 (formato da API) ou segundos desde 1970 (Instant serializado como número). */
function toEpochMs(value) {
  if (value == null || value === '') return NaN;
  if (typeof value === 'number') return value * 1000;
  return Date.parse(value);
}

/**
 * Cardápio Inteligente: recarrega o cardápio quando chega a próxima mudança de disponibilidade
 * (`availabilityNextChangeAt` da API). Um único timer, mais uma checagem quando a aba volta a ficar
 * visível. Sem polling. Com `nextChangeAt` vazio (loja sem programação), não faz nada.
 */
export function useAvailabilityRefresh(nextChangeAt, refresh) {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  useEffect(() => {
    const target = toEpochMs(nextChangeAt);
    if (!Number.isFinite(target)) return undefined;

    let fired = false;
    const fire = () => {
      if (fired) return;
      fired = true;
      refreshRef.current?.();
    };

    const delay = Math.max(0, target - Date.now()) + GRACE_MS;
    const timer = delay <= MAX_DELAY_MS ? setTimeout(fire, delay) : null;

    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() >= target) {
        fire();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [nextChangeAt]);
}
