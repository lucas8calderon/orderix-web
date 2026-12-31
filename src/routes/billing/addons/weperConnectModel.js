import { formatDay, formatMoney } from '../subscriptionBillingModel';

export const FEATURE_GROUPS = [
  {
    title: 'WhatsApp automatizado',
    items: [
      'Configure mensagens automáticas',
      'Envie promoções',
      'Incentive novas compras',
      'Recupere clientes',
    ],
  },
  {
    title: 'Integração com iFood, 99Food e Keeta',
    items: [
      'Centralize seus pedidos',
      'Reduza o trabalho manual',
      'Organize sua operação',
      'Gerencie diferentes canais de vendas em um único sistema',
    ],
  },
];

export const FEATURES = 'Automação de WhatsApp e integração com iFood, 99Food e Keeta.';

/** 99Food e Keeta dependem da liberação de cada plataforma. Dito antes da compra. */
export const CHANNEL_NOTE = 'Cada aplicativo de entrega entra em funcionamento conforme a liberação da própria plataforma.';

export const REVIEW_TEXT = 'Recebemos seu pagamento e estamos conferindo a ativação. Nossa equipe acompanha.';

const OFFER_SEEN_KEY = 'weper.connectRenewalOffer';

export function renewalOfferSeen() {
  try {
    return window.sessionStorage.getItem(OFFER_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function rememberRenewalOffer() {
  try {
    window.sessionStorage.setItem(OFFER_SEEN_KEY, '1');
  } catch {
    // Sem armazenamento, a oferta pode reaparecer ao recarregar.
  }
}

/** Oferece na renovação só para quem ainda não tem e pode incluir agora, com a oferta ligada no Master. */
export function shouldOfferOnRenewal(addon) {
  return Boolean(addon?.offerAvailable && addon?.renewal?.available && !addon?.contract
    && addon?.renewalOfferEnabled !== false) && !renewalOfferSeen();
}

export function cancelScheduledText(date) {
  return `Você continuará utilizando o Weper Connect até ${formatDay(date)}. Após essa data, sua assinatura será renovada sem os módulos adicionais.`;
}

export function monthly(value) {
  return `${formatMoney(value)}/mês`;
}

export function contractTone(status) {
  if (status === 'ACTIVE') return 'paid';
  if (status === 'PAST_DUE' || status === 'SUSPENDED') return 'overdue';
  return 'open';
}
