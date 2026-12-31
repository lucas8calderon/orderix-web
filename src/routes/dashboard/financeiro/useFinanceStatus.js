import { useEffect, useState } from 'react';
import { getFinanceStatus } from '../../../services/finance';

/** Nulo enquanto carrega. Falha esconde o Financeiro, sem afetar o resto do painel. */
export function useFinanceStatus(enabled = true) {
  const [on, setOn] = useState(enabled ? null : false);

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    Promise.resolve().then(getFinanceStatus)
      .then((value) => { if (alive) setOn(value); })
      .catch(() => { if (alive) setOn(false); });
    return () => { alive = false; };
  }, [enabled]);

  return on;
}
