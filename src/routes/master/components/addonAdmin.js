export const SUMMARY_LABELS = {
  SUBSCRIPTION_ONLY: 'Assinatura',
  WITH_ADDON: 'Assinatura + módulos',
  PENDING: 'Módulos pendentes',
  CANCEL_SCHEDULED: 'Cancelamento programado',
  COURTESY: 'Cortesia',
  SUSPENDED: 'Módulo suspenso',
};

export const SUMMARY_COLORS = {
  WITH_ADDON: 'success',
  PENDING: 'warning',
  CANCEL_SCHEDULED: 'warning',
  COURTESY: 'info',
  SUSPENDED: 'error',
};

export const ORIGIN_LABELS = {
  SIGNUP: 'Contratação inicial',
  RENEWAL: 'Renovação',
  PRORATION: 'Durante a vigência',
};

export const EVENT_LABELS = {
  CONTRACT_REQUESTED: 'Contratação pedida',
  RENEWAL_REQUESTED: 'Incluído na renovação',
  CONTRACT_DROPPED: 'Desistência antes de pagar',
  CANCELLATION_SCHEDULED: 'Cancelamento da renovação',
  RENEWAL_REACTIVATED: 'Renovação reativada',
  RENEWED_WITHOUT_ADDON: 'Renovação sem o módulo',
  PAYMENT_NOT_MADE: 'Pagamento não realizado',
  MAIN_CANCELLED: 'Assinatura principal cancelada',
  SIGNUP_PAID: 'Contratação inicial paga',
  SIGNUP_AMOUNT_MISMATCH: 'Valor diferente na contratação',
  PAID_AFTER_END: 'Pago depois do fim',
  PAID_WHILE_SUSPENDED: 'Pago durante a suspensão',
  PRORATION_REVIEW: 'Proporcional a conferir',
  OLD_PAYMENT_REVERSED: 'Pagamento antigo devolvido',
  REVIEW_REFUNDED: 'Pagamento devolvido',
  REVIEW_RESOLVED: 'Conferência concluída',
  ATTENTION_RESOLVED: 'Pendência resolvida',
  ACTIVATED_BY_ADMIN: 'Ativado pelo Master',
  COURTESY_GRANTED: 'Cortesia concedida',
  COURTESY_REVOKED: 'Cortesia encerrada',
  CONTRACT_PRICE_REDUCED: 'Preço do contrato reduzido',
  STORE_RULE_CHANGED: 'Regra da loja alterada',
  SETTINGS_CHANGED: 'Configuração alterada',
  SYNC_RETRY: 'Sincronização pedida',
  IFOOD_PAUSED: 'Recebimento do iFood pausado',
  IFOOD_RESUMED: 'Recebimento do iFood retomado',
};

export function eventLabel(type) {
  if (EVENT_LABELS[type]) return EVENT_LABELS[type];
  const text = String(type || '').replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const EMPTY_FILTERS = {
  search: '',
  plan: '',
  summary: '',
  origin: '',
  renewal: '',
  contractedFrom: '',
  contractedTo: '',
  endsFrom: '',
  endsTo: '',
};

function within(value, from, to) {
  if (!from && !to) return true;
  const day = String(value || '').slice(0, 10);
  if (!day) return false;
  return (!from || day >= from) && (!to || day <= to);
}

export function filterStores(stores, filters) {
  const search = filters.search.trim().toLowerCase();
  return (stores || []).filter((row) => (
    (!search || String(row.storeName || '').toLowerCase().includes(search))
    && (!filters.plan || row.plan === filters.plan)
    && (!filters.summary || row.summary === filters.summary)
    && (!filters.origin || row.origin === filters.origin)
    && (!filters.renewal || (Boolean(row.status) && String(row.autoRenew) === filters.renewal))
    && within(row.contractedAt, filters.contractedFrom, filters.contractedTo)
    && within(row.periodEnd, filters.endsFrom, filters.endsTo)
  ));
}

/** "19,99" ou "19.99" para número; vazio vira nulo e texto inválido vira NaN. */
export function parseMoney(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  const normalized = text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text;
  return /^\d+(\.\d{1,2})?$/.test(normalized) ? Number(normalized) : Number.NaN;
}

export function moneyInput(value) {
  return value == null ? '' : Number(value).toFixed(2).replace('.', ',');
}

export function monthLabel(month) {
  const [year, number] = String(month || '').split('-');
  return number ? `${number}/${year}` : '';
}
