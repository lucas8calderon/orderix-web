/**
 * Meta gamificada do painel master.
 * Conta só o que o backend conta no MRR (StoreService.countsInBilling): loja que não é de teste e com
 * assinatura ACTIVE. Para tirar uma loja da meta, marque "Loja de teste" no cadastro do estabelecimento.
 */
export const MRR_GOAL = 4500;

export const GOAL_LEVELS = [
  { key: 'START', name: 'Largada', fraction: 0 },
  { key: 'BRONZE', name: 'Bronze', fraction: 0.25, color: '#B7793E' },
  { key: 'SILVER', name: 'Prata', fraction: 0.5, color: '#8A9AAD' },
  { key: 'GOLD', name: 'Ouro', fraction: 0.75, color: '#D4A017' },
  { key: 'DIAMOND', name: 'Meta batida', fraction: 1, color: '#10B981' },
];

export function countsInGoal(store) {
  return Boolean(store) && !store.billingTest && store.subscriptionStatus === 'ACTIVE';
}

export function goalClients(stores = []) {
  return (stores || [])
    .filter(countsInGoal)
    .map((store) => ({ id: store.id, name: store.name || 'Estabelecimento', price: Number(store.price) || 0 }))
    .sort((a, b) => b.price - a.price || String(a.name).localeCompare(String(b.name), 'pt-BR'));
}

export function mrrGoalProgress(mrr, goal = MRR_GOAL) {
  const current = Number(mrr) || 0;
  const target = Number(goal) || 0;
  const percent = target > 0 ? Math.max(0, (current / target) * 100) : 0;
  return {
    current,
    goal: target,
    percent,
    bar: Math.min(100, percent),
    remaining: Math.max(0, target - current),
    reached: target > 0 && current >= target,
  };
}

export function formatGoalPercent(percent) {
  const value = Number(percent) || 0;
  const digits = value > 0 && value < 10 ? 1 : 0;
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: digits })}%`;
}

/** Nível atual, próximo nível e o quanto falta para ele. */
export function goalLevel(mrr, goal = MRR_GOAL) {
  const current = Number(mrr) || 0;
  const target = Number(goal) || 0;
  const milestones = GOAL_LEVELS.map((level) => ({
    ...level,
    amount: target * level.fraction,
    unlocked: target > 0 ? current >= target * level.fraction : level.fraction === 0,
  }));
  const reachedLevels = milestones.filter((level) => level.unlocked);
  const level = reachedLevels[reachedLevels.length - 1] || milestones[0];
  const next = milestones.find((item) => !item.unlocked) || null;
  return {
    level,
    next,
    toNext: next ? Math.max(0, next.amount - current) : 0,
    milestones: milestones.slice(1),
  };
}
