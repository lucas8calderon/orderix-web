import { useEffect, useRef, useState } from 'react';
import weperMark from '../../../../assets/images/weper-mark-w.webp';
import { SEQUENCE_MS, secondsLeft } from './rewardTimeline';

/** Caixa de presente em camadas (sombra, corpo, fita, selo Weper, tampa com laço). */
export function PremiumGiftBox() {
  return (
    <div className="rx-gift" aria-hidden="true">
      <div className="rx-gift__float">
        <span className="rx-gift__shadow" />
        <span className="rx-gift__body">
          <span className="rx-gift__ribbon-v" />
          <span className="rx-gift__badge"><img src={weperMark} alt="" width="40" height="40" /></span>
        </span>
        <span className="rx-gift__lid"><span className="rx-gift__bow" /></span>
      </div>
    </div>
  );
}

/**
 * Ilustrações padronizadas em órbita elíptica (CSS puro, sem re-render), com linhas orbitais
 * discretas. A flutuação vertical fica numa camada interna, separada do movimento orbital.
 */
export function OrbitingRewardDecor({ items, durationMs = 13000 }) {
  if (!items.length) return null;
  return (
    <div className="rx-orbit" aria-hidden="true">
      <svg className="rx-orbit__lines" viewBox="0 0 300 120" preserveAspectRatio="none">
        <ellipse cx="150" cy="60" rx="148" ry="58" />
        <ellipse cx="150" cy="60" rx="118" ry="44" />
      </svg>
      {items.map((item, i) => (
        <span
          key={item.name}
          className="rx-orbit__item"
          style={{ '--rx-delay': `${-(durationMs * i) / items.length}ms`, '--rx-orbit-ms': `${durationMs}ms`, '--rx-float-delay': `${-i * 0.7}s` }}
        >
          <img className="rx-orbit__art" src={item.src} alt="" width="56" height="56" decoding="async" />
        </span>
      ))}
    </div>
  );
}

/** Partículas que sobem devagar durante a preparação (só no modo completo). */
export function AmbientSparkles({ count }) {
  if (!count) return null;
  return (
    <div className="rx-sparkles" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i key={i} style={{ '--x': (i * 37) % 72, '--d': `${(i * 0.43).toFixed(2)}s` }} />
      ))}
    </div>
  );
}

/** Explosão curta (1,2 s, uma vez) para abertura e conquista. */
export function ParticleBurst({ count, distance = 140 }) {
  if (!count) return null;
  return (
    <div className="rx-burst" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i
          key={i}
          style={{
            '--a': `${Math.round((360 / count) * i + (i % 3) * 7)}deg`,
            '--dist': `${distance - (i % 4) * 22}px`,
            '--delay': `${(i % 5) * 0.03}s`,
          }}
        />
      ))}
    </div>
  );
}

const RADIUS = 38;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Anel de contagem. O anel anda pela Web Animations API, ancorado no início real da sequência;
 * o número muda uma vez por segundo (sem setState a cada quadro).
 */
export function RewardCountdownRing({ startedAt }) {
  const bar = useRef(null);
  const now = () => Date.now();
  const [left, setLeft] = useState(() => secondsLeft(now() - startedAt));

  useEffect(() => {
    const el = bar.current;
    let animation = null;
    if (el && typeof el.animate === 'function') {
      animation = el.animate(
        [{ strokeDashoffset: 0 }, { strokeDashoffset: CIRCUMFERENCE }],
        { duration: SEQUENCE_MS, easing: 'linear', fill: 'forwards' },
      );
      animation.currentTime = Math.max(0, now() - startedAt);
    }
    const id = setInterval(() => {
      const next = secondsLeft(now() - startedAt);
      setLeft((current) => (current === next ? current : next));
      if (animation) animation.currentTime = Math.max(0, now() - startedAt); // ressincroniza após aba oculta
    }, 250);
    return () => {
      clearInterval(id);
      if (animation) animation.cancel();
    };
  }, [startedAt]);

  return (
    <div className="rx-ring">
      <svg viewBox="0 0 88 88" aria-hidden="true">
        <defs>
          <linearGradient id="rx-ring-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#BFDBFE" />
            <stop offset="55%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>
        <circle className="rx-ring__track" cx="44" cy="44" r={RADIUS} />
        <circle ref={bar} className="rx-ring__bar" cx="44" cy="44" r={RADIUS} strokeDasharray={CIRCUMFERENCE} strokeDashoffset="0" />
      </svg>
      <span className="rx-ring__label">
        <strong key={left} className="is-tick">{left}</strong>
        <small>segundos</small>
      </span>
    </div>
  );
}

export { weperMark };
