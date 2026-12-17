/** Rótulos e períodos do painel de taxas de serviço. */

export const FINANCIAL_STATUS = {
  EXPECTED: { label: 'Aguardando pagamento', color: 'default' },
  APPROVED: { label: 'Aguardando confirmação', color: 'warning' },
  CONFIRMED: { label: 'Confirmada', color: 'success' },
  PARTIALLY_REFUNDED: { label: 'Estorno parcial', color: 'warning' },
  REFUNDED: { label: 'Estornada', color: 'default' },
  IN_DISPUTE: { label: 'Em contestação', color: 'warning' },
  CHARGED_BACK: { label: 'Chargeback', color: 'error' },
  CANCELLED: { label: 'Cancelada', color: 'default' },
};

const SPLIT_STATUS = {
  READY: { label: 'Conectado, sem pagamento confirmado', color: 'info' },
  OAUTH_MISSING: { label: 'Falta conectar o Mercado Pago', color: 'warning' },
  OAUTH_EXPIRED: { label: 'Conexão vencida', color: 'warning' },
  RECONNECT_REQUIRED: { label: 'Reconectar no aplicativo atual', color: 'warning' },
  SELLER_IS_APP_OWNER: { label: 'Conectado na conta da Weper', color: 'warning' },
  PROVIDER_NOT_SUPPORTED: { label: 'Provedor sem split', color: 'default' },
};

/** "Confirmado" só depois de um pagamento real com a taxa informada pelo Mercado Pago. */
export function splitStatus(store) {
  if (store.splitStatus === 'READY' && store.splitProven) {
    return { label: 'Confirmado', color: 'success' };
  }
  return SPLIT_STATUS[store.splitStatus] || { label: 'Desconhecido', color: 'default' };
}

const PROVIDERS = {
  MERCADOPAGO: 'Mercado Pago', ASAAS: 'Asaas', INFINITEPAY: 'InfinitePay', PAGBANK: 'PagBank',
};

export function providerLabel(provider) {
  return PROVIDERS[provider] || provider || '—';
}

export function methodLabel(method) {
  return method === 'PIX' ? 'Pix' : 'Cartão';
}

/** Data de hoje em Brasília, no formato AAAA-MM-DD. */
export function todayInBrasilia(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

function iso(year, month, day) {
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

export const PERIODS = [
  { key: 'today', label: 'Hoje' },
  { key: '7d', label: '7 dias' },
  { key: '30d', label: '30 dias' },
  { key: 'month', label: 'Mês atual' },
  { key: 'lastMonth', label: 'Mês anterior' },
  { key: 'custom', label: 'Personalizado' },
];

export function periodRange(key, today = todayInBrasilia()) {
  const [year, month, day] = today.split('-').map(Number);
  switch (key) {
    case 'today': return { from: today, to: today };
    case '7d': return { from: iso(year, month - 1, day - 6), to: today };
    case 'month': return { from: iso(year, month - 1, 1), to: today };
    case 'lastMonth': return { from: iso(year, month - 2, 1), to: iso(year, month - 1, 0) };
    default: return { from: iso(year, month - 1, day - 29), to: today };
  }
}

export function formatWhen(value) {
  if (!value) return '—';
  const [date, time = ''] = String(value).split('T');
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}${time ? ` ${time.slice(0, 5)}` : ''}`;
}

/** Preenche os dias sem receita com zero, para o gráfico não esconder a lacuna. */
export function fillDays(points, from, to) {
  const byDate = new Map((points || []).map((point) => [point.date, point]));
  const days = [];
  const end = new Date(`${to}T00:00:00Z`);
  for (let day = new Date(`${from}T00:00:00Z`); day <= end; day.setUTCDate(day.getUTCDate() + 1)) {
    const date = day.toISOString().slice(0, 10);
    const point = byDate.get(date);
    days.push({ date, orders: Number(point?.orders || 0), revenue: Number(point?.revenue || 0) });
  }
  return days;
}
