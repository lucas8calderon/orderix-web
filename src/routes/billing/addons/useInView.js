import { useEffect, useState } from 'react';

/** true enquanto o elemento está na tela. Sem IntersectionObserver, vale o `fallback`. */
export function useInView(ref, { threshold = 0.25, fallback = true } = {}) {
  const [visible, setVisible] = useState(typeof IntersectionObserver === 'function' ? false : fallback);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver !== 'function') return undefined;
    const observer = new IntersectionObserver((entries) => {
      setVisible(entries[entries.length - 1].isIntersecting);
    }, { threshold });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, threshold]);
  return visible;
}
