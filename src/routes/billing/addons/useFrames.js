import { useEffect, useState } from 'react';

function canAnimate() {
  return typeof IntersectionObserver === 'function'
    && !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}

/**
 * Percorre os quadros de uma demonstração, em ciclo e só enquanto `playing`.
 * Sem animação no aparelho, fica parado em `still`.
 */
export function useFrames(frames, playing, still) {
  const [animated] = useState(canAnimate);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!animated || !playing) return undefined;
    const timer = setTimeout(() => setIndex((index + 1) % frames.length), frames[index].ms);
    return () => clearTimeout(timer);
  }, [animated, playing, index, frames]);

  return animated ? frames[index] : still;
}
