import { useCallback, useEffect, useRef, useState } from 'react';
import { getStoreOverview } from '../service/dashboardService';

export const emptyOverview = {
  period: 'DAYS_7',
  revenue: { value: 0, previousValue: 0, changePercent: 0 },
  orders: { value: 0, previousValue: 0, changePercent: 0 },
  averageTicket: { value: 0, previousValue: 0, changePercent: 0 },
  operation: {
    tablesOccupied: 0,
    tablesAvailable: 0,
    tablesTotal: 0,
    openComandas: 0,
    kitchenOrders: 0,
    lateOrders: 0,
    avgPrepMinutes: null,
    // Product.quantity is not live stock; backend keeps this at 0 for API compatibility.
    criticalStockCount: 0,
  },
  kitchen: {
    inPreparation: 0,
    late: 0,
    finishedToday: 0,
    avgPrepMinutes: null,
    onTimePercent: null,
  },
  alerts: [],
  revenueSeries: [],
  salesByHour: [],
  recentOrders: [],
  products: [],
  paymentMethods: [],
  team: [],
  criticalStock: [],
  channels: [],
};

export function useDashboardOverview({ period = 'DAYS_7', from, to } = {}) {
  const [overview, setOverview] = useState(emptyOverview);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState(false);
  const firstLoad = useRef(true);
  const lastRequest = useRef(0);

  const fetchOverview = useCallback(() => {
    if (firstLoad.current) {
      setLoading(true);
    }
    // Só a última escolha vale: um período longo pode responder depois de um curto.
    lastRequest.current += 1;
    const request = lastRequest.current;
    const isCurrent = () => request === lastRequest.current;
    setUpdating(true);
    setError(false);
    getStoreOverview({ period, from, to })
      .then((response) => {
        if (!isCurrent()) return;
        setOverview({ ...emptyOverview, ...(response.data || {}) });
      })
      .catch(() => {
        if (!isCurrent()) return;
        // O primeiro pedido fica, para a lista de meses continuar no filtro.
        setOverview((current) => ({ ...emptyOverview, firstOrderDate: current.firstOrderDate }));
        setError(true);
      })
      .finally(() => {
        if (!isCurrent()) return;
        setUpdating(false);
        firstLoad.current = false;
        setLoading(false);
      });
  }, [period, from, to]);

  useEffect(() => {
    fetchOverview();
    return () => { lastRequest.current += 1; };
  }, [fetchOverview]);

  return { overview, loading, updating, error, refetch: fetchOverview };
}
