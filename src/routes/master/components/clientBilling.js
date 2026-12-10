import { formatCurrency, formatPlanSummary } from '../../../services/accessControl';

/**
 * Lista da visão geral do master.
 * A faixa vem só de GET /api/admin/billing/plan-usage (NORMAL, NEAR_LIMIT, OVER_LIMIT, UNBOUNDED).
 * Aqui só juntamos o cadastro, ordenamos e rotulamos. Loja de teste entra na consulta e fica de fora do alerta.
 */
export const INICIAL_PLAN = 'PLAN_01';

export const BAND_SITUATION = {
  NORMAL: 'Dentro',
  NEAR_LIMIT: 'Próximo',
  OVER_LIMIT: 'Acima',
  UNBOUNDED: 'Sem teto',
};

const STATUS_RANK = {
  OVER_LIMIT: 0,
  NEAR_LIMIT: 1,
  NORMAL: 2,
  UNBOUNDED: 3,
};

function idKey(id) {
  if (id == null || id === '') return null;
  return String(id);
}

function toRow(store, usage) {
  const hasUsage = Boolean(usage);
  const contractedFromUsage = hasUsage && usage.contractedPrice != null;
  return {
    storeId: store?.id ?? usage?.storeId ?? null,
    name: store?.name || usage?.storeName || 'Estabelecimento',
    billingTest: Boolean(store?.billingTest),
    plan: (hasUsage && usage.plan) || store?.plan || null,
    planName: hasUsage ? usage.planName || null : null,
    contractedPrice: contractedFromUsage ? usage.contractedPrice : (store?.price ?? null),
    negotiated: Boolean(usage?.negotiated),
    maxRevenue: hasUsage ? usage.maxRevenue ?? null : null,
    revenueBand: hasUsage ? usage.revenueBand || null : null,
    monthRevenue: hasUsage ? usage.monthRevenue ?? 0 : null,
    utilizationPercent: hasUsage ? usage.utilizationPercent ?? null : null,
    bandStatus: hasUsage ? usage.bandStatus || null : null,
    hasUsage,
  };
}

export function buildClientBillingRows(stores = [], usage = []) {
  const byId = new Map();
  (usage || []).forEach((row) => {
    const key = idKey(row?.storeId);
    if (key) byId.set(key, row);
  });

  const seen = new Set();
  const rows = [];
  (stores || []).forEach((store) => {
    const key = idKey(store?.id);
    if (key) seen.add(key);
    rows.push(toRow(store, key ? byId.get(key) : null));
  });

  (usage || []).forEach((row) => {
    const key = idKey(row?.storeId);
    if (!key || seen.has(key)) return;
    rows.push(toRow(null, row));
  });

  return rows;
}

export function isInicialPlan(row) {
  return row?.plan === INICIAL_PLAN;
}

export function countsAsOverLimit(row) {
  return Boolean(row?.hasUsage && row.bandStatus === 'OVER_LIMIT' && !row.billingTest);
}

export function compareClientBilling(a, b) {
  const testDelta = Number(Boolean(a.billingTest)) - Number(Boolean(b.billingTest));
  if (testDelta) return testDelta;

  const rank = (row) => (
    row.bandStatus != null && STATUS_RANK[row.bandStatus] != null ? STATUS_RANK[row.bandStatus] : 4
  );
  const rankDelta = rank(a) - rank(b);
  if (rankDelta) return rankDelta;

  if (a.bandStatus === 'OVER_LIMIT' || a.bandStatus === 'NEAR_LIMIT') {
    const inicialDelta = Number(!isInicialPlan(a)) - Number(!isInicialPlan(b));
    if (inicialDelta) return inicialDelta;
    const revenueDelta = (Number(b.monthRevenue) || 0) - (Number(a.monthRevenue) || 0);
    if (revenueDelta) return revenueDelta;
  }

  return String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR');
}

export function sortClientBilling(rows) {
  return [...rows].sort(compareClientBilling);
}

export function filterClientBilling(rows, filter) {
  if (filter === 'OVER_LIMIT') return rows.filter(countsAsOverLimit);
  if (filter === 'INICIAL_OVER') return rows.filter((row) => countsAsOverLimit(row) && isInicialPlan(row));
  if (filter === 'NEAR_LIMIT') {
    return rows.filter((row) => row.hasUsage && row.bandStatus === 'NEAR_LIMIT' && !row.billingTest);
  }
  return rows;
}

export function situationLabel(row, { loading = false } = {}) {
  if (row?.billingTest) return 'Teste';
  if (loading && !row?.hasUsage) return 'Carregando';
  if (!row?.hasUsage) return 'Sem indicador';
  return BAND_SITUATION[row.bandStatus] || 'Sem indicador';
}

export function situationColor(row) {
  if (!row || row.billingTest || !row.hasUsage) return 'default';
  if (row.bandStatus === 'OVER_LIMIT') return 'error';
  if (row.bandStatus === 'NEAR_LIMIT') return 'warning';
  if (row.bandStatus === 'NORMAL') return 'success';
  return 'default';
}

export function planTitle(row) {
  if (row?.planName) return row.planName;
  if (row?.plan) return formatPlanSummary(row.plan);
  return 'Sem plano';
}

export function planPriceLabel(row) {
  if (row?.contractedPrice == null || row.contractedPrice === '') return null;
  const price = `${formatCurrency(row.contractedPrice)} / mês`;
  return row.negotiated ? `${price} · condição especial` : price;
}

export function ceilingLabel(row) {
  if (!row?.hasUsage) return '—';
  if (row.revenueBand) return row.revenueBand;
  if (row.maxRevenue == null || row.bandStatus === 'UNBOUNDED') return 'Sem teto';
  return formatCurrency(row.maxRevenue);
}

export function monthRevenueLabel(row) {
  if (!row?.hasUsage || row.monthRevenue == null) return '—';
  return formatCurrency(row.monthRevenue);
}

export function usageCaption(row) {
  if (!row?.hasUsage || row.billingTest || row.utilizationPercent == null) return null;
  const value = Number(row.utilizationPercent);
  if (!Number.isFinite(value)) return null;
  const digits = Number.isInteger(value) ? 0 : 1;
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: digits })}% do teto`;
}

function ceilingAmount(value) {
  if (value == null || value === '') return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return formatCurrency(number);
}

export function overLimitSummary(rows) {
  const over = (rows || []).filter(countsAsOverLimit);
  if (!over.length) return null;

  const head = over.length === 1
    ? '1 estabelecimento faturou acima do teto do plano neste mês.'
    : `${over.length} estabelecimentos faturaram acima do teto do plano neste mês.`;

  const inicial = over.filter(isInicialPlan);
  if (!inicial.length) return head;

  const subject = inicial.length === 1
    ? '1 está no Inicial (R$ 39,90)'
    : `${inicial.length} estão no Inicial (R$ 39,90)`;
  const ceilings = [...new Set(inicial.map((row) => ceilingAmount(row.maxRevenue)).filter(Boolean))];
  const verb = inicial.length === 1 ? 'passou' : 'passaram';
  if (ceilings.length === 1) {
    return `${head} ${subject} e ${verb} de ${ceilings[0]}.`;
  }
  return `${head} ${subject} e ${verb} do teto contratado.`;
}
