import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import { orderSchedule } from '../../services/orderSchedule';
import './ScheduledOrderNotice.css';

/** Bloco "PEDIDO AGENDADO" com data e horário combinados. Nada em pedido imediato. */
export function ScheduledOrderNotice({ order, pickup, compact = false }) {
  const schedule = orderSchedule(order);
  if (!schedule) return null;
  return (
    <div className={`scheduled-notice${compact ? ' is-compact' : ''}`}>
      <span className="scheduled-notice__title">
        <EventAvailableOutlinedIcon fontSize="inherit" aria-hidden="true" />
        PEDIDO AGENDADO
      </span>
      <dl>
        <div><dt>{pickup ? 'Data da retirada' : 'Data da entrega'}</dt><dd>{schedule.date}</dd></div>
        <div><dt>Horário</dt><dd>{schedule.time}</dd></div>
      </dl>
    </div>
  );
}
