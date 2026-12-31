import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import { formatLeadTime } from '../../../services/orderSchedule';
import './DeliverySchedule.css';

/** "Sob encomenda · 48h de antecedência". Não aparece em produto de pronta entrega. */
export default function ScheduleBadge({ leadMinutes }) {
  if (leadMinutes == null) return null;
  return (
    <span className="delivery-schedule-badge">
      <EventAvailableOutlinedIcon fontSize="inherit" aria-hidden="true" />
      Sob encomenda · {formatLeadTime(leadMinutes)} de antecedência
    </span>
  );
}
