import { STORE_HOURS_TIMEZONE } from '../../../services/storeHoursService';

/** Mesmo limite do backend (DashboardPeriod.MAX_DAYS). */
export const MAX_PERIOD_DAYS = 366;

export const DEFAULT_SELECTION = { kind: 'DAYS_7', period: 'DAYS_7' };

/** Hoje no fuso da loja, em yyyy-mm-dd. */
export function storeToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: STORE_HOURS_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

export function monthLabel(month) {
  const [year, number] = month.split('-').map(Number);
  const name = new Date(Date.UTC(year, number - 1, 1)).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' });
  return `${name}/${year}`;
}

/** Do mês atual até o mês do primeiro pedido da loja, do mais novo para o mais antigo. */
export function monthOptions(firstOrderDate, today = storeToday()) {
  const current = today.slice(0, 7);
  const first = firstOrderDate ? String(firstOrderDate).slice(0, 7) : current;
  const months = [current];
  let [year, month] = current.split('-').map(Number);
  while (months[months.length - 1] > first) {
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
    months.push(`${year}-${String(month).padStart(2, '0')}`);
  }
  return months;
}

/** O mês vai inteiro; o backend corta o mês atual em hoje e compara com o mês anterior. */
export function monthSelection(month) {
  const [year, number] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return { kind: 'MONTH_PICK', period: 'CUSTOM', month, from: `${month}-01`, to: `${month}-${lastDay}` };
}

export function customSelection(from, to) {
  return { kind: 'CUSTOM', period: 'CUSTOM', from, to };
}

/** Mensagem do problema no intervalo, ou vazio quando dá para aplicar. */
export function rangeError(from, to, today = storeToday()) {
  if (!from || !to) return 'Informe a data inicial e a data final.';
  if (from > to) return 'A data inicial não pode ser depois da data final.';
  if (to > today) return 'Escolha datas até hoje.';
  if ((Date.parse(to) - Date.parse(from)) / 86400000 >= MAX_PERIOD_DAYS) {
    return `Escolha um período de até ${MAX_PERIOD_DAYS} dias.`;
  }
  return '';
}

export function formatDay(value) {
  return value ? String(value).split('-').reverse().join('/') : '';
}

/** O mês atual escolhido na lista compara os mesmos dias, igual a "Este mês". */
export function comparisonKind(selection, today = storeToday()) {
  return selection.kind === 'MONTH_PICK' && selection.month === today.slice(0, 7) ? 'MONTH' : selection.kind;
}

export function previousLabel(kind) {
  if (kind === 'TODAY') return 'vs ontem';
  if (kind === 'DAYS_7') return 'vs 7 dias anteriores';
  if (kind === 'DAYS_30') return 'vs 30 dias anteriores';
  if (kind === 'CUSTOM') return 'vs período anterior';
  if (kind === 'MONTH') return 'vs mesmos dias do mês anterior';
  return 'vs mês anterior';
}
