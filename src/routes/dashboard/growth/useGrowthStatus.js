import { useEffect, useState } from 'react';
import { getGrowthStatus } from '../../../services/growthService';

/** Nulo enquanto carrega. Falha esconde o Meu Crescimento, sem afetar o resto do painel. */
export function useGrowthStatus(enabled = true) {
  const [on, setOn] = useState(enabled ? null : false);

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    Promise.resolve().then(getGrowthStatus)
      .then((value) => { if (alive) setOn(value); })
      .catch(() => { if (alive) setOn(false); });
    return () => { alive = false; };
  }, [enabled]);

  return on;
}
