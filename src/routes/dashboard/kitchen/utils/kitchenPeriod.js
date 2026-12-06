import { parseApiDateTime } from '../../../../services/apiDateTime';
import { isKitchenOrderFinished, kitchenStoppedAt } from './kitchenTime';

/** Valores aceitos por GET /kitchen/orders?period=. */
export const KITCHEN_PERIODS = [
  { id: 'TODAY', label: 'Hoje' },
  { id: 'LAST_24H', label: 'Últimas 24 horas' },
  { id: 'LAST_7_DAYS', label: 'Últimos 7 dias' },
];

export const DEFAULT_KITCHEN_PERIOD = 'TODAY';

export function isKitchenPeriod(value) {
  return KITCHEN_PERIODS.some((period) => period.id === value);
}

export function kitchenPeriodStart(period, now = Date.now()) {
  if (period === 'LAST_24H') return now - 24 * 60 * 60 * 1000;
  if (period === 'LAST_7_DAYS') return now - 7 * 24 * 60 * 60 * 1000;
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  return midnight.getTime();
}

/**
 * O período só esconde pedidos que a cozinha já concluiu (Entregue e Finalizado).
 * Pedido em Novo, Em Produção ou Feito aparece sempre, de qualquer idade.
 * Nada é excluído nem muda de status: o filtro é só de visualização.
 */
export function isWithinKitchenPeriod(order, period, now = Date.now()) {
  if (!isKitchenOrderFinished(order)) return true;
  const created = parseApiDateTime(order?.createdAt)?.getTime();
  const reference = kitchenStoppedAt(order) ?? (Number.isFinite(created) ? created : null);
  if (reference == null) return true;
  return reference >= kitchenPeriodStart(period, now);
}
