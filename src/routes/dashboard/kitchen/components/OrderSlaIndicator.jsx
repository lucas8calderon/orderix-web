import React, { memo } from 'react';
import { CheckCircleOutline as CheckIcon, WarningAmberRounded as WarningIcon } from '@mui/icons-material';
import { useOrderClock } from '../hooks/useOrderClock';
import {
  SLA_SEVERITY,
  calculateOrderSla,
  slaConclusionLabel,
  slaConsumedLabel,
  slaFlagLabel,
  slaHeadlineMinutes,
  slaRemainingLabel,
  slaWindowLabel,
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

function Progress({ sla, flag }) {
  return (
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
  );
}

function OrderSlaIndicatorView({ order, now, detailed = false }) {
  const clock = useOrderClock();
  const sla = calculateOrderSla(order, now == null ? clock : now);
  if (!sla.visible) return null;
  const tone = CLASS_NAME[sla.severity] || 'normal';
  const flag = slaFlagLabel(sla);
  const trailing = detailed
    ? slaHeadlineMinutes(sla)
    : (sla.completed ? slaConclusionLabel(sla) : slaRemainingLabel(sla));
  const alert = !sla.completed && sla.severity !== SLA_SEVERITY.NORMAL;
  const Icon = sla.completed && sla.onTime ? CheckIcon : WarningIcon;
  const showIcon = detailed && (alert || sla.completed);
  return (
    <div className={`order-sla order-sla--${tone}${detailed ? ' order-sla--detailed' : ''}${sla.completed ? ' is-done' : ''}`} role="status">
      <div className="order-sla__row">
        <span className="order-sla__flag">
          {showIcon ? <Icon className="order-sla__icon" aria-hidden /> : null}
          {flag}
        </span>
        <span className={detailed
          ? `order-sla__headline${sla.completed ? ' order-sla__headline--sentence' : ''}`
          : 'order-sla__detail'}
        >
          {trailing}
        </span>
      </div>
      <Progress sla={sla} flag={flag} />
      {detailed ? (
        <div className="order-sla__meta">
          <span>{slaConsumedLabel(sla)}</span>
          <span>{slaWindowLabel(sla)}</span>
        </div>
      ) : null}
    </div>
  );
}

export const OrderSlaIndicator = memo(OrderSlaIndicatorView);
