import { getTierByRevenue } from '../../config/pricingTiers';

/** Exemplo inicial da calculadora. A página avisa que são valores de exemplo. */
export const EXAMPLE = { appSales: 10000, commission: 15, migration: 30 };

const cents = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
const positive = (value) => (Number.isFinite(value) && value > 0 ? value : 0);

/** Aceita "10.000", "10000", "10.000,50" e "R$ 10.000". */
export function parseMoney(value) {
  const text = String(value ?? '').replace(/[^\d.,]/g, '').replace(/\./g, '').replace(',', '.');
  return positive(Number(text));
}

/** Aceita "15", "15,5" e "15.5". Fica entre 0 e 100. */
export function parsePercent(value) {
  return Math.min(positive(Number(String(value ?? '').replace(/[^\d.,]/g, '').replace(',', '.'))), 100);
}

export function maskMoney(value) {
  const digits = String(value ?? '').replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 9);
  return digits ? Number(digits).toLocaleString('pt-BR') : '';
}

/**
 * Compara a comissão dos aplicativos com o delivery próprio.
 * Pode dar negativo: a página mostra o resultado como ele é.
 */
export function calculateSavings({
  appSales = 0,
  commission = 0,
  migration = 0,
  totalRevenue = 0,
  connectPrice = 0,
  paymentFee = 0,
  deliveryCost = 0,
} = {}) {
  const sales = positive(appSales);
  const migrated = sales * Math.min(positive(migration), 100) / 100;
  const currentCommission = cents(sales * Math.min(positive(commission), 100) / 100);
  const gross = cents(migrated * Math.min(positive(commission), 100) / 100);
  // O faturamento da loja nunca é menor do que as vendas nos aplicativos.
  const plan = getTierByRevenue(Math.max(positive(totalRevenue), sales));
  const paymentCost = cents(migrated * Math.min(positive(paymentFee), 100) / 100);
  const connect = positive(connectPrice);
  const delivery = positive(deliveryCost);
  return {
    plan,
    currentCommission,
    gross,
    grossYear: cents(gross * 12),
    paymentCost,
    connect,
    delivery,
    net: cents(gross - plan.monthlyPrice - connect - paymentCost - delivery),
    planFromTotal: positive(totalRevenue) > 0,
  };
}

/** Só a faixa vai para a medição, nunca o valor digitado. */
export function salesBand(appSales) {
  const sales = positive(appSales);
  if (sales <= 4000) return 'ate_4_mil';
  if (sales <= 15000) return '4_a_15_mil';
  if (sales <= 50000) return '15_a_50_mil';
  return 'acima_de_50_mil';
}
