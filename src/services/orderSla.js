import { parseApiDateTime } from './apiDateTime';

/** Criticidade proporcional ao prazo máximo. Os cortes são do percentual real, sem arredondar antes. */
export const SLA_SEVERITY = {
  NORMAL: 'NORMAL',
  ATTENTION: 'ATTENTION',
  PRIORITY: 'PRIORITY',
  CRITICAL: 'CRITICAL',
  NEAR_DEADLINE: 'NEAR_DEADLINE',
  OVERDUE: 'OVERDUE',
};

export const SLA_LABELS = {
  NORMAL: 'Dentro do prazo',
  ATTENTION: 'Atenção',
  PRIORITY: 'Prioridade',
  CRITICAL: 'Prazo crítico',
  NEAR_DEADLINE: 'Limite próximo',
  OVERDUE: 'Atrasado',
};

const SEVERITY_RANK = {
  OVERDUE: 0,
  NEAR_DEADLINE: 1,
  CRITICAL: 2,
  PRIORITY: 3,
  ATTENTION: 4,
  NORMAL: 5,
};

const HIDDEN = {
  visible: false,
  cancelled: false,
  completed: false,
  onTime: false,
  severity: null,
  consumed: 0,
  progress: 0,
  elapsedMs: 0,
  remainingMs: 0,
  overdueMs: 0,
  deadlineAt: null,
};

let clockOffsetMs = 0;

/** Diferença entre o relógio do servidor (cabeçalho Date) e o do navegador. */
export function rememberServerDate(header) {
  const parsed = Date.parse(header || '');
  if (!Number.isFinite(parsed)) return;
  clockOffsetMs = parsed - Date.now();
}

export function orderNow(localNow = Date.now()) {
  return localNow + clockOffsetMs;
}

export function resetOrderClockOffset() {
  clockOffsetMs = 0;
}

export function getOrderSlaSeverity(consumed) {
  if (consumed >= 100) return SLA_SEVERITY.OVERDUE;
  if (consumed >= 90) return SLA_SEVERITY.NEAR_DEADLINE;
  if (consumed >= 85) return SLA_SEVERITY.CRITICAL;
  if (consumed >= 70) return SLA_SEVERITY.PRIORITY;
  if (consumed >= 50) return SLA_SEVERITY.ATTENTION;
  return SLA_SEVERITY.NORMAL;
}

function wholeMinutes(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/** Entrega segue contando em rota. Retirada encerra quando o pedido é retirado. Cancelado não conta como atraso. */
export function orderSlaCompletion(order) {
  const operational = String(order?.orderStatus || '').toUpperCase();
  if (operational === 'CANCELLED' || String(order?.status || '').toUpperCase() === 'CANCELLED') {
    return { cancelled: true, completed: false, at: parseApiDateTime(order?.cancelledAt) };
  }
  const ui = String(order?.status || '').toLowerCase();
  const closed = operational === 'CLOSED' || ui === 'finalizado';
  const pickedUp = order?.fulfillment === 'retirada' && ui === 'entregue';
  if (!closed && !pickedUp) return { cancelled: false, completed: false, at: null };
  const at = parseApiDateTime(order?.closedAt)
    || parseApiDateTime(order?.kitchenDispatchedAt)
    || parseApiDateTime(order?.kitchenReadyAt);
  return { cancelled: false, completed: true, at };
}

export function calculateOrderSla(order, nowMs) {
  const startedAt = parseApiDateTime(order?.slaStartedAt);
  const deadlineAt = parseApiDateTime(order?.slaDeadlineAt);
  const minMinutes = wholeMinutes(order?.slaMinMinutes);
  const maxMinutes = wholeMinutes(order?.slaMaxMinutes);
  if (!startedAt || !deadlineAt || !Number.isFinite(nowMs)) return { ...HIDDEN };
  const totalMs = deadlineAt.getTime() - startedAt.getTime();
  const rangeInvalid = maxMinutes == null
    || maxMinutes <= 0
    || (minMinutes != null && (minMinutes < 0 || minMinutes > maxMinutes));
  if (!(totalMs > 0) || rangeInvalid) return { ...HIDDEN };

  const end = orderSlaCompletion(order);
  if (end.cancelled) return { ...HIDDEN, cancelled: true };

  const completed = end.completed;
  const reference = completed ? (end.at ? end.at.getTime() : startedAt.getTime()) : nowMs;
  const elapsedMs = Math.max(0, reference - startedAt.getTime());
  const consumed = (elapsedMs / totalMs) * 100;
  const progress = Math.min(100, Math.max(0, consumed));
  const remainingMs = deadlineAt.getTime() - reference;
  const overdueMs = Math.max(0, -remainingMs);
  const onTime = completed && remainingMs >= 0;
  return {
    visible: true,
    cancelled: false,
    completed,
    onTime,
    severity: completed ? (onTime ? SLA_SEVERITY.NORMAL : SLA_SEVERITY.OVERDUE) : getOrderSlaSeverity(consumed),
    consumed,
    progress,
    elapsedMs,
    remainingMs,
    overdueMs,
    totalMs,
    minMinutes,
    maxMinutes,
    deadlineAt: deadlineAt.getTime(),
    startedAt: startedAt.getTime(),
  };
}

export function formatSlaMinutes(ms) {
  const whole = Math.floor(Math.max(0, ms) / 60000);
  if (whole <= 60) return `${whole} min`;
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  return rest ? `${hours}h ${rest} min` : `${hours}h`;
}

export function slaFlagLabel(sla) {
  if (!sla?.visible) return '';
  if (sla.completed) return sla.onTime ? 'Dentro do prazo' : 'Concluído com atraso';
  if (sla.severity === SLA_SEVERITY.OVERDUE) {
    return sla.overdueMs >= 60000 ? 'Atrasado' : 'Prazo atingido';
  }
  return SLA_LABELS[sla.severity] || '';
}

export function slaRemainingLabel(sla) {
  if (!sla?.visible || sla.completed) return '';
  if (sla.overdueMs > 0) return `+${formatSlaMinutes(sla.overdueMs)}`;
  return `${formatSlaMinutes(sla.remainingMs)} restantes`;
}

/** Número grande do card largo: "30 min" ou "+8 min". */
export function slaHeadlineMinutes(sla) {
  if (!sla?.visible) return '';
  if (sla.completed) return slaConclusionLabel(sla);
  if (sla.overdueMs > 0) return `+${formatSlaMinutes(sla.overdueMs)}`;
  return formatSlaMinutes(sla.remainingMs);
}

export function slaConsumedLabel(sla) {
  if (!sla?.visible) return '';
  const percent = Math.min(100, Math.round(sla.consumed));
  return `${percent}% do prazo consumido`;
}

/** Faixa cadastrada, como "20-60 min". */
export function slaWindowLabel(sla) {
  if (!sla?.visible || sla.maxMinutes == null) return '';
  if (sla.minMinutes != null && sla.minMinutes !== sla.maxMinutes) {
    return `${sla.minMinutes}-${sla.maxMinutes} min`;
  }
  return `${sla.maxMinutes} min`;
}

export function slaConclusionLabel(sla) {
  if (!sla?.completed) return '';
  if (sla.onTime) return `Concluído em ${formatSlaMinutes(sla.elapsedMs)}`;
  return `${formatSlaMinutes(sla.overdueMs)} de atraso`;
}

/** Pedidos que já estavam em 90% quando o painel abriu não disparam alerta. */
export function seedSlaAlerts(orders, now) {
  const seen = new Set();
  (orders || []).forEach((order) => {
    const sla = calculateOrderSla(order, now);
    if (sla.visible && !sla.completed && !sla.cancelled && sla.consumed >= 90) {
      seen.add(order.id);
    }
  });
  return seen;
}

export function collectNewSlaAlerts(orders, now, seen) {
  const fresh = [];
  (orders || []).forEach((order) => {
    const sla = calculateOrderSla(order, now);
    if (!sla.visible || sla.completed || sla.cancelled || sla.consumed < 90) return;
    if (seen?.has(order.id)) return;
    fresh.push(order.id);
  });
  return fresh;
}

export function compareOrdersBySla(left, right, now) {
  const rank = (sla) => {
    if (!sla.visible || sla.cancelled) return 8;
    if (sla.completed) return 7;
    return SEVERITY_RANK[sla.severity] ?? 6;
  };
  const a = calculateOrderSla(left, now);
  const b = calculateOrderSla(right, now);
  const byRank = rank(a) - rank(b);
  if (byRank !== 0) return byRank;
  if (a.deadlineAt != null && b.deadlineAt != null && a.deadlineAt !== b.deadlineAt) {
    return a.deadlineAt - b.deadlineAt;
  }
  return (Number(right?.id) || 0) - (Number(left?.id) || 0);
}

export function sortOrdersBySla(orders, now) {
  return [...(orders || [])].sort((left, right) => compareOrdersBySla(left, right, now));
}

/** Durante o arraste devolve a ordem congelada, para o card não pular de coluna visual. */
export function resolveSlaColumnOrder(orders, now, { prioritize, dragging, frozen } = {}) {
  if (dragging) return frozen || orders || [];
  if (!prioritize) return null;
  return sortOrdersBySla(orders, now);
}
