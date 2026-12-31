import { FormControl, MenuItem, Select } from '@mui/material';
import { isScheduledOrder, scheduleBucket } from '../../../services/orderSchedule';

export const SCHEDULE_FILTERS = [
  { id: 'ALL', label: 'Todos' },
  { id: 'IMMEDIATE', label: 'Imediatos' },
  { id: 'SCHEDULED', label: 'Agendados' },
  { id: 'TODAY', label: 'Agendados para hoje' },
  { id: 'UPCOMING', label: 'Próximos' },
];

export function matchesScheduleFilter(order, filter, now = Date.now()) {
  if (!filter || filter === 'ALL') return true;
  if (filter === 'SCHEDULED') return isScheduledOrder(order);
  return scheduleBucket(order, now) === filter;
}

/**
 * Encomendas de outro dia vão para o fim, da mais próxima para a mais distante. Assim a fila
 * imediata não se mistura com elas. Sem encomenda futura, devolve a própria lista.
 */
export function upcomingLast(orders, now = Date.now()) {
  const upcoming = orders.filter((order) => scheduleBucket(order, now) === 'UPCOMING');
  if (!upcoming.length) return orders;
  const rest = orders.filter((order) => !upcoming.includes(order));
  return [...rest, ...upcoming.sort((a, b) => String(a.scheduledFor).localeCompare(String(b.scheduledFor)))];
}

export function ScheduleFilter({ value, onChange, className }) {
  return (
    <FormControl size="small" className={className}>
      <Select value={value} onChange={(event) => onChange(event.target.value)} inputProps={{ 'aria-label': 'Filtrar por agendamento' }}>
        {SCHEDULE_FILTERS.map((option) => <MenuItem key={option.id} value={option.id}>{option.label}</MenuItem>)}
      </Select>
    </FormControl>
  );
}
