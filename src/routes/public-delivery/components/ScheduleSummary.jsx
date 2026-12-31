import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import { longDateLabel } from '../../../services/orderSchedule';
import './DeliverySchedule.css';

export default function ScheduleSummary({ pickup, isoDate, time }) {
  return (
    <div className="delivery-schedule-summary" role="status">
      <EventAvailableOutlinedIcon fontSize="small" aria-hidden="true" />
      <span>
        <strong>{pickup ? 'Retirada agendada' : 'Entrega agendada'}</strong>
        <span>{longDateLabel(isoDate)}</span>
        <span>Horário: {time}</span>
      </span>
    </div>
  );
}
