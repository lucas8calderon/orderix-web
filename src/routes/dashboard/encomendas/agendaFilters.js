import { formatOrderDisplayCode } from '../../../services/salesChannel';
import { isPickupOrder } from '../atendimento/utils/deliveryOrderView';

/** Os status são os do pedido; a agenda só os mostra. */
export const AGENDA_STATUSES = {
  AWAITING_PAYMENT: { label: 'Aguardando pagamento', tone: 'warning' },
  NEW: { label: 'Novo', tone: 'info' },
  IN_PREPARATION: { label: 'Em produção', tone: 'warning' },
  READY: { label: 'Feito', tone: 'success' },
  DELIVERED: { label: 'Entregue', tone: 'success' },
  CLOSED: { label: 'Finalizado', tone: 'neutral' },
  CANCELLED: { label: 'Cancelado', tone: 'neutral' },
};

export function agendaStatus(order) {
  const status = String(order?.status || '').toUpperCase();
  if (status === 'CANCELLED' || status === 'CLOSED') return status;
  if (status === 'HELD') return 'AWAITING_PAYMENT';
  const kitchen = String(order?.kitchenStatus || 'NEW').toUpperCase();
  if (kitchen === 'FINALIZED') return 'CLOSED';
  return AGENDA_STATUSES[kitchen] ? kitchen : 'NEW';
}

function plain(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

/** Sem status escolhido, os cancelados ficam fora: não são compromisso da loja. */
export function filterAgenda(orders, { status = '', mode = '', search = '' } = {}) {
  const term = plain(search).replace(/^#/, '');
  return (orders || []).filter((order) => {
    const current = agendaStatus(order);
    if (status ? current !== status : current === 'CANCELLED') return false;
    if (mode && (isPickupOrder(order) ? 'PICKUP' : 'DELIVERY') !== mode) return false;
    if (!term) return true;
    return plain(order.customerName).includes(term)
      || String(formatOrderDisplayCode(order) || order.id).toLowerCase().includes(term);
  });
}
