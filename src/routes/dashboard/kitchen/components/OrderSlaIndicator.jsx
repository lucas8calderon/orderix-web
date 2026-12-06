import React, { memo } from 'react';
import { CheckCircleOutline as CheckIcon, WarningAmberRounded as WarningIcon } from '@mui/icons-material';
import { useOrderClock } from '../hooks/useOrderClock';
import {
  SLA_SEVERITY,
  calculateOrderSla,
  slaConclusionLabel,
  slaFlagLabel,
  slaRemainingLabel,
} from '../../../../services/orderSla';
import './OrderSlaIndicator.css';

const CLASS_NAME = {
  NORMAL: 'normal',
  ATTENTION: 'attention',
  PRIORITY: 'priority',
  CRITICAL: 'critical',
  NEAR_DEADLINE: 'near',
  OVERDUE: 'overdue',
};

function OrderSlaIndicatorView({ order, now }) {
  const clock = useOrderClock();
  const sla = calculateOrderSla(order, now == null ? clock : now);
  if (!sla.visible) return null;
  const tone = CLASS_NAME[sla.severity] || 'normal';
  const flag = slaFlagLabel(sla);
  const detail = sla.completed ? slaConclusionLabel(sla) : slaRemainingLabel(sla);
  const alert = !sla.completed && sla.severity !== SLA_SEVERITY.NORMAL;
  const Icon = sla.completed && sla.onTime ? CheckIcon : WarningIcon;
  return (
    <div className={`order-sla order-sla--${tone}${sla.completed ? ' is-done' : ''}`} role="status">
      <div className="order-sla__row">
        <span className="order-sla__flag">
          {alert || sla.completed ? <Icon className="order-sla__icon" aria-hidden /> : null}
          {flag}
        </span>
        <span className="order-sla__detail">{detail}</span>
      </div>
      <div
        className="order-sla__bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(sla.progress)}
        aria-label={flag}
      >
        <span style={{ width: `${sla.progress}%` }} />
      </div>
    </div>
  );
}

export const OrderSlaIndicator = memo(OrderSlaIndicatorView);
