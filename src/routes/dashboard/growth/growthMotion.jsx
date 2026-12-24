import { useEffect, useState } from 'react';

const COUNT_MS = 900;
const CONFETTI = Array.from({ length: 28 }, (_, index) => index);

export function reducedMotion() {
  return !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Conta de zero ao valor. Com movimento reduzido, começa pronto. */
export function useCountUp(target) {
  const [value, setValue] = useState(() => (reducedMotion() ? target : 0));
  useEffect(() => {
    if (reducedMotion()) { setValue(target); return undefined; }
    let frame = 0;
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - start) / COUNT_MS);
      setValue(target * (1 - (1 - progress) ** 3));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

export function Progress({ percent, label = 'Progresso da meta' }) {
  return (
    <div
      className="growth-bar"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, Math.floor(Number(percent)))}
    >
      <span style={{ '--growth-fill': `${Math.min(100, Number(percent))}%` }} />
    </div>
  );
}

export function Confetti() {
  return (
    <div className="growth-confetti" aria-hidden="true">
      {CONFETTI.map((index) => <i key={index} style={{ '--i': index, '--x': `${(index * 37) % 100}%` }} />)}
    </div>
  );
}
