/*
 * Textos do Weper Primeira Compra: modal, banner, artes e legenda. Só dizem o que está
 * configurado na campanha; nenhuma regra é inventada aqui.
 */

const brl = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const pct = (value) => String(Number(value || 0)).replace('.', ',');

export const REWARD_TYPES = [
  { value: 'PERCENTAGE_DISCOUNT', label: 'Desconto percentual', example: '10% de desconto na primeira compra' },
  { value: 'FIXED_DISCOUNT', label: 'Desconto fixo', example: 'R$ 5,00 de desconto na primeira compra' },
  { value: 'FREE_DELIVERY', label: 'Entrega grátis', example: 'Entrega gratuita na primeira compra' },
  { value: 'FREE_PRODUCT', label: 'Produto de brinde', example: 'Ganhe um produto na primeira compra' },
];

export const SUGGESTED_CAMPAIGN = {
  name: 'Boas-vindas ao nosso delivery',
  description: 'Experimente nosso delivery e aproveite um desconto exclusivo no seu primeiro pedido.',
  rewardType: 'PERCENTAGE_DISCOUNT',
  discountPercentage: 10,
  minimumOrderAmount: 30,
  maximumDiscountAmount: 15,
  budgetLimit: 200,
  automaticApplication: true,
  allowLoyaltyStamps: true,
  allowCombinedPromotions: false,
  showModal: true,
  showBanner: true,
};

/** Destaque principal ("10% OFF", "R$ 5,00 OFF", "Entrega grátis", "Brinde"). */
export function benefitHeadline(c) {
  if (!c) return '';
  switch (c.rewardType) {
    case 'PERCENTAGE_DISCOUNT': return `${pct(c.discountPercentage)}% OFF`;
    case 'FIXED_DISCOUNT': return `${brl(c.fixedDiscountAmount)} OFF`;
    case 'FREE_DELIVERY': return Number(c.deliveryFeeCap) > 0 ? `${brl(c.deliveryFeeCap)} OFF na entrega` : 'Entrega grátis';
    case 'FREE_PRODUCT': return 'Brinde grátis';
    default: return '';
  }
}

/** Frase do benefício em linguagem natural. */
export function benefitSentence(c) {
  if (!c) return '';
  switch (c.rewardType) {
    case 'PERCENTAGE_DISCOUNT': return `${pct(c.discountPercentage)}% de desconto no seu primeiro pedido`;
    case 'FIXED_DISCOUNT': return `${brl(c.fixedDiscountAmount)} de desconto no seu primeiro pedido`;
    case 'FREE_DELIVERY': return Number(c.deliveryFeeCap) > 0
      ? `até ${brl(c.deliveryFeeCap)} de desconto na entrega do seu primeiro pedido`
      : 'entrega grátis no seu primeiro pedido';
    case 'FREE_PRODUCT': return `${c.rewardProductName || 'um brinde'} grátis no seu primeiro pedido`;
    default: return '';
  }
}

/** Regras essenciais configuradas (nada além disso). */
export function benefitRules(c) {
  if (!c) return [];
  const rules = [];
  if (Number(c.minimumOrderAmount) > 0) rules.push(`Pedidos a partir de ${brl(c.minimumOrderAmount)}.`);
  if (c.rewardType === 'PERCENTAGE_DISCOUNT' && Number(c.maximumDiscountAmount) > 0) {
    rules.push(`Desconto máximo de ${brl(c.maximumDiscountAmount)}.`);
  }
  if (c.rewardType === 'FREE_DELIVERY') rules.push('Válido para pedidos com entrega.');
  if (c.endsAt) {
    const date = new Date(c.endsAt);
    if (!Number.isNaN(date.getTime())) rules.push(`Válido até ${date.toLocaleDateString('pt-BR')}.`);
  }
  rules.push('Válido para a primeira compra pelo delivery.');
  return rules;
}

export function campaignLinks(baseUrl) {
  const make = (source, medium) => `${baseUrl}?campaign=primeira-compra&utm_source=${source}&utm_medium=${medium}`;
  return [
    { key: 'instagram', label: 'Instagram', url: make('instagram', 'social') },
    { key: 'facebook', label: 'Facebook', url: make('facebook', 'social') },
    { key: 'tiktok', label: 'TikTok', url: make('tiktok', 'social') },
    { key: 'qrcode', label: 'QR Code impresso', url: make('qrcode', 'print') },
    { key: 'generic', label: 'Link genérico', url: `${baseUrl}?campaign=primeira-compra` },
  ];
}

/** Legenda automática para as redes sociais, adaptada ao tipo de benefício. */
export function buildCaption(c, { storeName, url } = {}) {
  if (!c) return '';
  const gift = {
    PERCENTAGE_DISCOUNT: `🎁 ${pct(c.discountPercentage)}% DE DESCONTO NA SUA PRIMEIRA COMPRA!`,
    FIXED_DISCOUNT: `🎁 ${brl(c.fixedDiscountAmount)} DE DESCONTO NA SUA PRIMEIRA COMPRA!`,
    FREE_DELIVERY: Number(c.deliveryFeeCap) > 0
      ? `🛵 ATÉ ${brl(c.deliveryFeeCap)} DE DESCONTO NA ENTREGA DA SUA PRIMEIRA COMPRA!`
      : '🛵 ENTREGA GRÁTIS NA SUA PRIMEIRA COMPRA!',
    FREE_PRODUCT: `🎁 ${String(c.rewardProductName || 'UM BRINDE').toUpperCase()} GRÁTIS NA SUA PRIMEIRA COMPRA!`,
  }[c.rewardType];
  const how = c.automaticApplication
    ? 'O benefício é aplicado automaticamente no seu primeiro pedido elegível.'
    : 'É só ativar o benefício no carrinho do seu primeiro pedido.';
  const rules = benefitRules(c).filter((rule) => !rule.startsWith('Válido para a primeira'));
  const lines = [
    `🍔 Nosso delivery${storeName ? ` da ${storeName}` : ''} está de cara nova!`,
    'Agora ficou muito mais fácil pedir seus favoritos.',
    '',
    'E para comemorar essa novidade, preparamos um presente especial:',
    '',
    gift,
    '',
    'Acesse nosso cardápio digital, escolha seus favoritos e aproveite.',
    how,
    '',
    url ? `👉 ${url}` : null,
    '',
    rules.length ? `Promoção válida para a primeira compra pelo delivery. ${rules.join(' ')}` : 'Promoção válida para a primeira compra pelo delivery.',
    '',
    'Esperamos seu pedido!',
  ];
  return lines.filter((line) => line !== null).join('\n').replace(/\n{3,}/g, '\n\n');
}

/**
 * Simulador financeiro (estimativa, não garantia). Respeita teto de desconto e orçamento.
 */
export function simulateCampaign({ customers, averageTicket, marginPercent }, c) {
  const n = Math.max(0, Number(customers) || 0);
  const ticket = Math.max(0, Number(averageTicket) || 0);
  let perCustomer = 0;
  const eligibleTicket = ticket >= Number(c?.minimumOrderAmount || 0);
  if (eligibleTicket && c) {
    if (c.rewardType === 'PERCENTAGE_DISCOUNT') {
      perCustomer = ticket * (Number(c.discountPercentage) || 0) / 100;
      if (Number(c.maximumDiscountAmount) > 0) perCustomer = Math.min(perCustomer, Number(c.maximumDiscountAmount));
    } else if (c.rewardType === 'FIXED_DISCOUNT') {
      perCustomer = Math.min(Number(c.fixedDiscountAmount) || 0, ticket);
    } else if (c.rewardType === 'FREE_DELIVERY') {
      perCustomer = Number(c.deliveryFeeCap) || 0;
    } else if (c.rewardType === 'FREE_PRODUCT') {
      perCustomer = Number(c.rewardProductPrice) || 0;
    }
  }
  perCustomer = Math.round(perCustomer * 100) / 100;
  const gross = Math.round(n * ticket * 100) / 100;
  const investment = Math.round(n * perCustomer * 100) / 100;
  const discountsOnTicket = c?.rewardType === 'FREE_PRODUCT' ? 0 : investment;
  const net = Math.round((gross - discountsOnTicket) * 100) / 100;
  const margin = Math.round(((gross * (Number(marginPercent) || 0)) / 100 - investment) * 100) / 100;
  const budget = Number(c?.budgetLimit) || 0;
  return {
    gross,
    investment,
    net,
    margin,
    perCustomer,
    eligibleTicket,
    overBudget: budget > 0 && investment > budget,
    coveredCustomers: budget > 0 && perCustomer > 0 ? Math.floor(budget / perCustomer) : null,
  };
}

export const formatBRL = brl;
