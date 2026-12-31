import { useEffect, useState } from 'react';
import { getOrderScheduling, SCHEDULING_CHANGED, SCHEDULING_MODES } from '../../../services/orderSchedule';

/**
 * Modelo de atendimento da loja: nulo enquanto carrega; READY_ONLY em caso de falha, para o painel
 * de quem não usa encomendas nunca mudar por causa desta consulta.
 */
export function useSchedulingMode(enabled = true) {
  const [mode, setMode] = useState(enabled ? null : SCHEDULING_MODES.READY_ONLY);

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    Promise.resolve()
      .then(getOrderScheduling)
      .then((data) => { if (active) setMode(data?.mode || SCHEDULING_MODES.READY_ONLY); })
      .catch(() => { if (active) setMode((current) => current || SCHEDULING_MODES.READY_ONLY); });
    const onChange = (event) => { if (event.detail) setMode(event.detail); };
    window.addEventListener(SCHEDULING_CHANGED, onChange);
    return () => {
      active = false;
      window.removeEventListener(SCHEDULING_CHANGED, onChange);
    };
  }, [enabled]);

  return mode;
}
