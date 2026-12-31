import { parseApiDateTime } from '../../../../services/apiDateTime';
import { orderSchedule, scheduleLateMinutes } from '../../../../services/orderSchedule';
import { KITCHEN_LATE_AFTER_MS } from '../kitchenFilters';

/** Faixa laranja: 75% do limite de atraso (15 min com o limite de 20 min). */
export const KITCHEN_WARN_AFTER_MS = Math.round(KITCHEN_LATE_AFTER_MS * 0.75);

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function toMillis(value) {
  const date = parseApiDateTime(value);
  return date ? date.getTime() : null;
}

/** "Agora", "5 min", "1h 20min", "2 dias". */
export function formatKitchenDuration(ms) {
  const safe = Number.isFinite(ms) && ms > 0 ? ms : 0;
  if (safe < MINUTE) return 'Agora';
  if (safe < HOUR) return `${Math.floor(safe / MINUTE)} min`;
  if (safe < DAY) {
    const hours = Math.floor(safe / HOUR);
    const minutes = Math.floor((safe % HOUR) / MINUTE);
    return minutes > 0 ? `${hours}h ${minutes}min` : `${hours}h`;
  }
  const days = Math.floor(safe / DAY);
  return days === 1 ? '1 dia' : `${days} dias`;
}

/** Texto com prefixo: "Agora", "Há 5 min", "Há 2 dias". */
export function formatKitchenElapsed(ms) {
  const text = formatKitchenDuration(ms);
  return text === 'Agora' ? text : `Há ${text}`;
}

/**
 * Momento em que o relógio do card para. Entregue e Finalizado usam o horário registrado
 * pela cozinha ou pelo fechamento. Sem esse dado, null: o card mostra o horário de criação.
 */
export function kitchenStoppedAt(order) {
  if (!order) return null;
  if (order.status === 'finalizado') {
    return toMillis(order.closedAt) ?? toMillis(order.kitchenDispatchedAt);
  }
  if (order.status === 'entregue') {
    return toMillis(order.kitchenDispatchedAt) ?? toMillis(order.closedAt);
  }
  return null;
}

export function isKitchenOrderFinished(order) {
  return order?.status === 'entregue' || order?.status === 'finalizado';
}

/**
 * Tom do indicador de tempo. Só Novo e Em Produção ficam laranja ou vermelho; o limite
 * é o mesmo do filtro "Atrasados". Pronto, Entregue e Finalizado ficam neutros.
 */
export function kitchenElapsedTone(order, now = Date.now()) {
  if (!order || (order.status !== 'novo' && order.status !== 'em_producao')) {
    return 'neutral';
  }
  if (orderSchedule(order)) return scheduleLateMinutes(order, now) > 0 ? 'late' : 'ok';
  const created = toMillis(order.createdAt);
  if (created == null) return 'neutral';
  const elapsed = now - created;
  if (elapsed >= KITCHEN_LATE_AFTER_MS) return 'late';
  if (elapsed >= KITCHEN_WARN_AFTER_MS) return 'warn';
  return 'ok';
}

export const KITCHEN_TONE_LABELS = {
  ok: 'Dentro do prazo',
  warn: 'Próximo do limite',
  late: 'Atrasado',
  neutral: '',
};

/**
 * Texto do tempo do card. Pedido concluído com horário registrado mostra a duração total
 * ("Concluído em 32 min"); sem esse horário, mostra a hora de criação em vez de contar sem fim.
 */
export function describeKitchenTime(order, now = Date.now()) {
  const schedule = orderSchedule(order);
  if (schedule && !isKitchenOrderFinished(order)) {
    const late = scheduleLateMinutes(order, now);
    const text = late > 0
      ? `Atrasado há ${formatKitchenDuration(late * MINUTE)}`
      : `Daqui a ${formatKitchenDuration(Math.max(MINUTE, schedule.at - now))}`;
    return { text, tone: kitchenElapsedTone(order, now) };
  }
  const created = toMillis(order?.createdAt);
  if (created == null) {
    return { text: '—', tone: 'neutral' };
  }
  if (isKitchenOrderFinished(order)) {
    const stopped = kitchenStoppedAt(order);
    if (!schedule && stopped != null && stopped >= created) {
      return { text: `Concluído em ${formatKitchenDuration(stopped - created)}`, tone: 'neutral' };
    }
    const date = new Date(created);
    const pad = (value) => String(value).padStart(2, '0');
    const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
    if (date.toDateString() === new Date(now).toDateString()) {
      return { text: `Criado às ${time}`, tone: 'neutral' };
    }
    return { text: `Criado em ${pad(date.getDate())}/${pad(date.getMonth() + 1)} ${time}`, tone: 'neutral' };
  }
  return { text: formatKitchenElapsed(now - created), tone: kitchenElapsedTone(order, now) };
}
