/**
 * O que a página de vendas pode mostrar.
 *
 * on: aparece. off: some da página inteira (texto, tela, vídeo e pergunta frequente).
 * notice: aparece acompanhado do aviso de liberação.
 * Ao liberar uma função para todas as lojas, mude só aqui.
 */
export const SALES_FEATURES = {
  food99: 'notice',
  keeta: 'notice',
  /** Lembretes de 7, 14 e 30 dias sem comprar. */
  gatilhos: 'notice',
  /** Weper Finance: publicado, desligado para as lojas. */
  dre: 'off',
  /** iFood Entrega: em homologação. */
  entregadorParceiro: 'off',
};

export function isShown(feature, features = SALES_FEATURES) {
  return features[feature] === 'on' || features[feature] === 'notice';
}

export function needsNotice(feature, features = SALES_FEATURES) {
  return features[feature] === 'notice';
}

export function joinNames(names) {
  if (names.length < 2) return names[0] || '';
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

/** iFood já funciona. Os demais entram conforme a chave de cada um. */
export function channelNames(features = SALES_FEATURES) {
  return joinNames(['iFood', isShown('food99', features) && '99Food', isShown('keeta', features) && 'Keeta'].filter(Boolean));
}

export function channelsNeedNotice(features = SALES_FEATURES) {
  return needsNotice('food99', features) || needsNotice('keeta', features);
}

/** Clientes que autorizaram, por escrito, nome, logo e link: { name, logo, url, quote }. Vazio: a área não aparece. */
export const AUTHORIZED_CUSTOMERS = [];
