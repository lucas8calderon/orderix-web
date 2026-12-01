/*
 * Textos e cálculos de exibição do Weper Fideliza. Espelham LoyaltyRules do backend
 * (mensagens do cartão) e nunca decidem saldo, brinde ou preço.
 */

export const STAMP_GOALS = [5, 10, 15, 20];

export const DEFAULT_PROGRAM = {
  name: 'Clube de Fidelidade',
  description: 'Incentive seus clientes a comprar novamente oferecendo recompensas a cada ciclo de pedidos.',
  requiredStamps: 10,
  minimumOrderAmount: 0,
  minimumRedemptionAmount: 0,
  rewardValidityDays: 30,
  stampIcon: 'BURGER',
  stampImageUrl: '',
  primaryColor: '',
};

export function progressMessage(stamps, required) {
  const value = Math.max(0, Number(stamps) || 0);
  const goal = Math.max(1, Number(required) || 10);
  const missing = goal - value;
  if (value >= goal) return 'Parabéns! Você desbloqueou uma recompensa!';
  if (value === 0) return 'Seu próximo pedido pode ser o começo de uma recompensa!';
  if (missing === 1) return 'Seu próximo pedido elegível desbloqueia um presente!';
  if (value === 1) return 'Você conquistou seu primeiro selo!';
  if (missing === 2) return 'Faltam apenas 2 pedidos para ganhar seu brinde!';
  if (goal % 2 === 0 && value === goal / 2) return 'Você está na metade do caminho!';
  return `Faltam apenas ${missing} pedidos para ganhar um brinde.`;
}

export function headline(stamps, required) {
  const value = Math.max(0, Number(stamps) || 0);
  const goal = Math.max(1, Number(required) || 10);
  if (value >= goal) return 'Seu brinde está liberado!';
  if (value === 0) return 'Comece a colecionar selos';
  if (goal - value <= 3) return 'Seu próximo brinde está chegando!';
  return 'Continue colecionando selos';
}

export function percent(stamps, required) {
  const goal = Math.max(1, Number(required) || 10);
  return Math.min(100, Math.round((Math.min(Number(stamps) || 0, goal) * 100) / goal));
}

export function missingLabel(stamps, required) {
  const missing = Math.max(0, (Number(required) || 10) - (Number(stamps) || 0));
  if (missing <= 0) return '';
  return missing === 1 ? 'Falta 1 selo' : `Faltam ${missing} selos`;
}

/**
 * Gatilho do carrinho. Valor mínimo considera só os produtos pagos (sem taxa de entrega).
 * Retorna null quando não há o que dizer.
 */
export function cartTrigger({ program, progress, paidSubtotal }) {
  if (!program?.enabled) return null;
  const minimum = Number(program.minimumOrderAmount) || 0;
  const paid = Number(paidSubtotal) || 0;
  if (paid <= 0) return null;
  if (paid < minimum) {
    const missing = (minimum - paid).toFixed(2).replace('.', ',');
    return { tone: 'info', text: `Adicione mais R$ ${missing} em produtos para conquistar um selo.` };
  }
  const required = Number(program.requiredStamps) || 10;
  const stamps = Number(progress?.availableStamps) || 0;
  if (progress && stamps % required === required - 1) {
    return { tone: 'highlight', text: 'Finalize este pedido e desbloqueie seu próximo brinde!' };
  }
  return { tone: 'success', text: 'Este pedido vale mais 1 selo!' };
}

export function rewardStatusLabel(status) {
  return {
    AVAILABLE: 'Disponível',
    RESERVED: 'Reservado em pedido',
    USED: 'Utilizado',
    EXPIRED: 'Expirado',
    REVOKED: 'Revogado',
  }[status] || status;
}

export function expiryHint(reward) {
  if (reward?.status !== 'AVAILABLE' || reward?.daysToExpire == null) return '';
  const days = Number(reward.daysToExpire);
  if (days <= 0) return 'Seu brinde expira hoje.';
  if (days === 1) return 'Seu brinde expira amanhã.';
  if (days <= 7) return `Seu brinde expira em ${days} dias.`;
  return '';
}

export function formatDate(value) {
  if (!value) return '';
  const date = Array.isArray(value)
    ? new Date(value[0], value[1] - 1, value[2], value[3] || 0, value[4] || 0)
    : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Cor válida #RRGGBB ou null. A cor da Minions nunca é fixada no código. */
export function safeColor(value) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim() : null;
}

/** Texto legível sobre a cor da campanha (preto ou branco por luminância). */
export function onColor(hex) {
  const color = safeColor(hex);
  if (!color) return '#ffffff';
  const r = parseInt(color.slice(1, 3), 16);
  const g = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#111827' : '#ffffff';
}

const SEEN_KEY = 'weper.loyalty.seenStamp';

/** A animação de selo novo roda uma vez por transação, não a cada atualização da página. */
export function consumeNewStamp(storeId, lastEarnedTransactionId) {
  if (!storeId || !lastEarnedTransactionId || typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(SEEN_KEY);
    const seen = raw ? JSON.parse(raw) : {};
    const previous = seen[storeId];
    seen[storeId] = lastEarnedTransactionId;
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
    return previous != null && Number(previous) < Number(lastEarnedTransactionId);
  } catch (error) {
    return false;
  }
}
