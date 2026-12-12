import { useCallback, useEffect, useRef, useState } from 'react';
import { getStoreGoal, saveStoreGoal } from '../service/dashboardService';

/** Meta do mês. Se a busca falhar o card não aparece: a meta é um extra e não pode travar o painel. */
export function useStoreGoal() {
  const [goal, setGoal] = useState(null);
  const lastRequest = useRef(0);

  const fetchGoal = useCallback(() => {
    lastRequest.current += 1;
    const request = lastRequest.current;
    getStoreGoal()
      .then((response) => request === lastRequest.current && setGoal(response.data || null))
      .catch(() => request === lastRequest.current && setGoal(null));
  }, []);

  useEffect(() => {
    fetchGoal();
    return () => { lastRequest.current += 1; };
  }, [fetchGoal]);

  const save = useCallback((month) => saveStoreGoal(month).then((response) => {
    // Uma busca que ainda estava no ar traria a meta antiga de volta.
    lastRequest.current += 1;
    setGoal(response.data || null);
  }), []);

  return { goal, refetch: fetchGoal, save };
}
