import { useCallback, useEffect, useState } from 'react';
import { claimGrowthPrompt, nextGrowthPrompt } from '../../../services/growthService';

/** Busca o aviso quando o painel abre. Falha ou resposta vazia não mostra nada. */
export function useGrowthPrompt(enabled) {
  const [prompt, setPrompt] = useState(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    (async () => {
      try {
        const id = await nextGrowthPrompt();
        // Saiu da tela antes de reservar: o aviso fica para a próxima visita.
        if (!id || !alive) return;
        const content = await claimGrowthPrompt(id);
        if (alive && content?.id) setPrompt(content);
      } catch {
        // O painel segue sem o aviso.
      }
    })();
    return () => { alive = false; };
  }, [enabled]);

  return { prompt, clear: useCallback(() => setPrompt(null), []) };
}
