/**
 * Oferta comercial da Weper. Os números abaixo repetem a migração V113 para a
 * primeira pintura e para os testes. Em runtime, loadCommercialPlans() substitui
 * esta lista pela resposta de GET /api/public/billing/plans. O checkout envia só
 * o código; o backend define o valor.
 * RETAINED_PLANS não entra na vitrine: é o rótulo de quem já contratou outra faixa.
 */

const PUBLIC_VOLUME = {
  PLAN_01: 'Até R$ 3 mil',
  PLAN_02: 'De R$ 3 mil a R$ 10 mil',
  PLAN_04: 'De R$ 10 mil a R$ 30 mil',
  PLAN_06: 'Acima de R$ 30 mil',
};

const FALLBACK_TIERS = [
  tier('PLAN_01', 1, 'Inicial', 0, 3000, 39.9, 'Pequenos estabelecimentos'),
  tier('PLAN_02', 2, 'Essencial', 3000.01, 10000, 69.9, 'Negócios em crescimento'),
  tier('PLAN_04', 3, 'Profissional', 10000.01, 30000, 99.9, 'Estabelecimentos consolidados'),
  tier('PLAN_06', 4, 'Premium', 30000.01, null, 199.9, 'Operações de alto volume'),
];

export const RETAINED_PLANS = [
  retained('PLAN_03', 'Crescimento', 'De R$ 5.000,01 até R$ 10.000', 89.9),
  retained('PLAN_05', 'Avançado', 'De R$ 20.000,01 até R$ 50.000', 149.9),
  retained('PLAN_07', 'Enterprise', 'Acima de R$ 100.000', 249.9),
];

export const PRICING_TIERS = FALLBACK_TIERS.map((item) => ({ ...item }));

export const TEST_PLAN = {
  id: 'tier-test',
  code: 'PLAN_TEST',
  number: 0,
  name: 'Homologação',
  minRevenue: 0,
  maxRevenue: Infinity,
  monthlyPrice: 5,
  label: 'Homologação (teste Mercado Pago)',
  description: 'Plano interno R$ 5,00 para validar Pix/cartão',
  isTestPlan: true,
};

export function getPricingTiers() {
  return PRICING_TIERS;
}

export function applyRemotePlans(plans) {
  if (!Array.isArray(plans) || plans.length === 0) return PRICING_TIERS;
  const mapped = plans
    .filter((plan) => plan && plan.code && plan.code !== TEST_PLAN.code)
    .map((plan, index) => tier(
      plan.code,
      Number(plan.displayOrder) || index + 1,
      plan.name || plan.code,
      Number(plan.minRevenue) || 0,
      plan.maxRevenue == null ? null : Number(plan.maxRevenue),
      Number(plan.monthlyPrice),
      plan.description || '',
    ));
  if (!mapped.length) return PRICING_TIERS;
  PRICING_TIERS.splice(0, PRICING_TIERS.length, ...mapped);
  return PRICING_TIERS;
}

export function getPlanTier(code) {
  if (!code) return null;
  if (code === TEST_PLAN.code) return TEST_PLAN;
  return PRICING_TIERS.find((item) => item.code === code) || null;
}

export function getRetainedPlan(code) {
  return RETAINED_PLANS.find((plan) => plan.code === code) || null;
}

export function getSignupPlanOptions({ includeTest = false } = {}) {
  if (!includeTest) return [...PRICING_TIERS];
  return [...PRICING_TIERS, TEST_PLAN];
}

export function calculateMonthlyPrice(revenue) {
  return getTierByRevenue(revenue).monthlyPrice;
}

export function getTierByRevenue(revenue) {
  const value = Number(revenue);
  if (!Number.isFinite(value) || value < 0) return PRICING_TIERS[0];
  return PRICING_TIERS.find((item) => value >= item.minRevenue && value <= item.maxRevenue) || PRICING_TIERS[0];
}

export function getMinimumPrice() {
  return PRICING_TIERS[0]?.monthlyPrice || 0;
}

export function getMaximumPrice() {
  return PRICING_TIERS[PRICING_TIERS.length - 1]?.monthlyPrice || 0;
}

export function getMaxRevenueBeforeCap() {
  const capped = [...PRICING_TIERS].reverse().find((item) => Number.isFinite(item.maxRevenue));
  return capped ? capped.maxRevenue : 0;
}

export function formatPrice(value) {
  const number = Number(value) || 0;
  return number.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatPriceNumber(value) {
  const number = Number(value) || 0;
  return number.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function bandLabel(minRevenue, maxRevenue) {
  const min = Number(minRevenue) || 0;
  if (maxRevenue == null || !Number.isFinite(Number(maxRevenue))) {
    if (min <= 0) return 'Sem teto de faturamento';
    return `Acima de ${formatWhole(min - 0.01)}`;
  }
  const max = Number(maxRevenue);
  if (min <= 0) return `Até ${formatWhole(max)}`;
  return `De ${formatRevenue(min)} até ${formatWhole(max)}`;
}

function formatWhole(value) {
  return Number(value || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function formatRevenue(value) {
  const number = Number(value) || 0;
  const whole = Math.abs(number - Math.round(number)) < 0.001;
  return number.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  });
}

function retained(code, name, label, monthlyPrice) {
  return { code, name, label, monthlyPrice };
}

function tier(code, number, name, minRevenue, maxRevenue, monthlyPrice, description) {
  return {
    id: `tier-${number}`,
    code,
    number,
    name,
    minRevenue,
    maxRevenue: maxRevenue == null ? Infinity : maxRevenue,
    monthlyPrice,
    label: PUBLIC_VOLUME[code] || bandLabel(minRevenue, maxRevenue),
    description,
    isMaxTier: maxRevenue == null,
  };
}
