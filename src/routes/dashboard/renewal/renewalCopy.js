import { formatDay } from '../../billing/subscriptionBillingModel';

const LATE = new Set(['GRACE', 'GRACE_LAST_DAY']);

export const isLate = (view) => LATE.has(view?.stage);
export const isActive = (view) => Boolean(view?.enabled && view.stage && view.stage !== 'NONE');

/** Quanto resta da janela. A janela vem do servidor: 5 dias antes do vencimento ou a tolerância configurada. */
export function remainingPercent(view) {
  const total = Number(view?.windowDays);
  if (!total) return 0;
  return Math.max(0, Math.min(100, (Number(view.daysRemaining) / total) * 100));
}

export function urgency(view) {
  const days = Number(view?.daysRemaining);
  if (isLate(view)) return remainingPercent(view) > 50 ? 'high' : 'critical';
  if (days >= 4) return 'calm';
  if (days === 3) return 'notice';
  return days === 2 ? 'high' : 'critical';
}

const inDays = (days) => (days === 1 ? '1 dia' : `${days} dias`);

export function remainingLabel(view) {
  const days = Number(view.daysRemaining);
  if (view.stage === 'DUE_TODAY') return 'Vence hoje';
  if (view.stage === 'GRACE_LAST_DAY') return 'Último dia para regularizar';
  return `${days === 1 ? 'Falta' : 'Faltam'} ${inDays(days)}`;
}

const UPCOMING = {
  5: {
    title: 'Sua renovação está chegando!',
    text: 'Faltam 5 dias para renovar sua assinatura. Antecipe o pagamento e continue aproveitando todas as ferramentas da Weper.',
    action: 'Renovar minha assinatura',
  },
  4: {
    title: 'Mantenha sua operação conectada!',
    text: 'Sua assinatura vence em 4 dias. Você já pode antecipar sua renovação.',
    action: 'Renovar minha assinatura',
  },
  3: {
    title: 'Faltam apenas 3 dias!',
    text: 'Renove sua assinatura e continue focando no que realmente importa: atender seus clientes e vender mais.',
    action: 'Renovar agora',
  },
  2: {
    title: 'Sua renovação está próxima!',
    text: 'Faltam apenas 2 dias para o vencimento da sua assinatura. Antecipe o pagamento para manter sua operação funcionando normalmente.',
    action: 'Renovar agora',
  },
  1: {
    title: 'Sua assinatura vence amanhã!',
    text: 'Renove sua assinatura e continue utilizando todas as ferramentas que ajudam seu estabelecimento a crescer.',
    action: 'Renovar agora',
  },
};

export function popupCopy(view) {
  if (view.stage === 'DUE_TODAY') {
    return {
      title: 'Sua assinatura vence hoje!',
      text: 'Realize sua renovação para continuar aproveitando todas as funcionalidades da Weper.',
      action: 'Pagar assinatura',
    };
  }
  if (view.stage === 'GRACE_LAST_DAY') {
    return {
      title: 'Seu acesso poderá ser suspenso hoje!',
      text: 'Regularize sua assinatura para continuar utilizando a Weper sem interrupções.',
      action: 'Regularizar agora',
    };
  }
  if (view.stage === 'GRACE') {
    return {
      title: 'Identificamos uma renovação pendente',
      text: 'Sua assinatura venceu, mas seu acesso permanece disponível durante o período de regularização.',
      detail: `Regularize seu pagamento para evitar a suspensão das funcionalidades da Weper. ${suspension(view)}`,
      action: 'Regularizar minha assinatura',
    };
  }
  return UPCOMING[view.daysRemaining] || UPCOMING[5];
}

function suspension(view) {
  return view.stage === 'GRACE_LAST_DAY'
    ? 'Seu acesso poderá ser suspenso hoje!'
    : `Seu acesso poderá ser suspenso em ${inDays(Number(view.daysRemaining))}.`;
}

const BANNERS = {
  5: 'Sua assinatura vence em 5 dias. Antecipe sua renovação.',
  4: 'Sua assinatura vence em 4 dias. Antecipe sua renovação.',
  3: 'Faltam apenas 3 dias para sua renovação.',
  2: 'Sua assinatura vence em 2 dias. Mantenha sua operação ativa.',
  1: 'Sua assinatura vence amanhã. Mantenha sua operação ativa.',
};

export function bannerCopy(view) {
  if (view.processing) {
    return {
      text: 'Estamos confirmando seu pagamento! Assim que recebermos a confirmação, sua assinatura será atualizada automaticamente.',
      action: null,
    };
  }
  if (!view.payable) {
    // Cartão automático que não passou: a central mostra a situação da cobrança.
    return {
      text: `Não identificamos a renovação automática da sua assinatura. ${suspension(view)}`,
      action: 'Ver assinatura',
    };
  }
  if (view.stage === 'DUE_TODAY') {
    return { text: 'Sua assinatura vence hoje! Regularize sua renovação.', action: 'Pagar assinatura' };
  }
  if (isLate(view)) {
    return { text: `Identificamos uma renovação pendente. ${suspension(view)}`, action: 'Regularizar agora' };
  }
  return { text: BANNERS[view.daysRemaining] || BANNERS[5], action: 'Renovar agora' };
}

export const RENEWED_TITLE = 'Tudo certo! Sua assinatura foi renovada.';

export function renewedText(date) {
  const until = formatDay(date);
  return `Obrigado por continuar crescendo com a Weper.${until ? ` Seu acesso está garantido até ${until}.` : ''}`;
}

export function paymentTexts(late, renewedUntil) {
  return {
    title: late ? 'Regularizar assinatura' : 'Renovar assinatura',
    image: 'QR Code Pix da renovação',
    hint: 'Assim que recebermos a confirmação, sua assinatura será atualizada automaticamente.',
    processing: 'Estamos confirmando seu pagamento!',
    confirmedTitle: RENEWED_TITLE,
    confirmedText: renewedText(renewedUntil),
    confirmedAction: 'Continuar utilizando a Weper',
  };
}
