import { Gift } from 'lucide-react';

const SIZE = 300;
const R = SIZE / 2;

function point(angleDeg, radius) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [R + radius * Math.cos(rad), R + radius * Math.sin(rad)];
}

/** Ângulo final para o centro da fatia `index` parar sob o ponteiro (topo), após várias voltas. */
export function landingRotation(index, count, turns = 6) {
  if (!count) return 0;
  const slice = 360 / count;
  const center = index * slice + slice / 2;
  return turns * 360 + (360 - center);
}

/**
 * Roleta com fatias iguais (mesma chance para cada produto, como no sorteio do backend).
 * Só gira até o resultado oficial que o servidor já registrou.
 */
export default function LoyaltyRoulette({ products, rotation = 0, durationSeconds = 0 }) {
  const count = products.length;
  const slice = count ? 360 / count : 360;
  return (
    <div className="loyalty-wheel" role="img" aria-label={`Roleta com ${count} ${count === 1 ? 'brinde' : 'brindes'}`}>
      <span className="loyalty-wheel__pointer" aria-hidden="true" />
      <div
        className="loyalty-wheel__disc"
        style={{
          transform: `rotate(${rotation}deg)`,
          transition: durationSeconds ? `transform ${durationSeconds}s cubic-bezier(.12,.67,.12,1)` : 'none',
        }}
      >
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
          {products.map((product, i) => {
            const start = i * slice;
            const end = start + slice;
            const [x1, y1] = point(start, R);
            const [x2, y2] = point(end, R);
            const large = slice > 180 ? 1 : 0;
            const d = count === 1
              ? `M ${R} 0 A ${R} ${R} 0 1 1 ${R - 0.01} 0 Z`
              : `M ${R} ${R} L ${x1} ${y1} A ${R} ${R} 0 ${large} 1 ${x2} ${y2} Z`;
            return <path key={product.productId} d={d} className={i % 2 === 0 ? 'is-primary' : 'is-dark'} />;
          })}
        </svg>
        {products.map((product, i) => {
          const [x, y] = point(i * slice + slice / 2, R * 0.66);
          return (
            <span key={product.productId} className="loyalty-wheel__item" style={{ left: `${(x / SIZE) * 100}%`, top: `${(y / SIZE) * 100}%` }}>
              {product.image ? <img src={product.image} alt="" /> : <Gift aria-hidden="true" />}
            </span>
          );
        })}
      </div>
      <span className="loyalty-wheel__hub" aria-hidden="true"><Gift /></span>
    </div>
  );
}
