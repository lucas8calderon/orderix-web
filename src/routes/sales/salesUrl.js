import { withPartnerRef } from '../../services/partnerReferral';
import { PATHS } from '../../services/accessControl';

const KEPT = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'campanha', 'segmento'];

/** Vai para o campo de origem do CRM (até 40 caracteres), ex.: vendas:delivery:titulo-b. */
export function leadSource(campaignId, experiment) {
  const version = experiment?.id ? `${experiment.id}-${experiment.variant}` : 'a';
  return `vendas:${campaignId}:${version}`.slice(0, 40);
}

/** Endereço da contratação com o plano, o cadastro e a origem da campanha. */
export function signupUrl({ planCode, leadToken, connect = false, search = '' }) {
  const current = new URLSearchParams(search);
  const next = new URLSearchParams({ plan: planCode });
  if (leadToken) next.set('lead', leadToken);
  if (connect) next.set('connect', '1');
  KEPT.forEach((key) => {
    const value = (current.get(key) || '').trim().slice(0, 120);
    if (value && !value.includes('@')) next.set(key, value);
  });
  next.set('de', 'vendas');
  withPartnerRef(next, search);
  return `${PATHS.SIGNUP}?${next.toString()}`;
}

/** "Voltar aos planos" de quem veio da página de vendas, na mesma campanha. */
export function backToSalesUrl(params) {
  const next = new URLSearchParams();
  KEPT.forEach((key) => { if (params.get(key)) next.set(key, params.get(key)); });
  const query = next.toString();
  return `${PATHS.SALES_LANDING}${query ? `?${query}` : ''}#plans`;
}

