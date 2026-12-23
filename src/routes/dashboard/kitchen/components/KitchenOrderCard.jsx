import React, { memo } from 'react';
import { Draggable } from 'react-beautiful-dnd';
import {
  ArrowForward as ArrowIcon,
  PersonOutline as PersonIcon,
  VisibilityOutlined as EyeIcon,
  CheckCircleOutline as PaidIcon,
  WarningAmberRounded as WarningIcon,
} from '@mui/icons-material';
import { KitchenElapsed } from './KitchenElapsed';
import { OrderSlaIndicator } from './OrderSlaIndicator';
import { orderSlaCompletion } from '../../../../services/orderSla';
import { ScheduledOrderNotice } from '../../../../commons/components/ScheduledOrderNotice';
import { formatCurrency } from '../../../../services/accessControl';
import { KitchenItemLines } from './KitchenItemLines';
import {
  kitchenAttention,
  remainingItemsLabel,
  summarizeKitchenItems,
} from '../utils/kitchenCardSummary';
import { KITCHEN_FULFILLMENT_LABELS } from '../utils/kitchenFulfillment';

const ATTENTION_SHORT = {
  attention: 'Atenção',
  observations: 'Obs.',
  extras: 'Adicionais',
};

function stop(event) {
  event.stopPropagation();
}

function CardHeader({ order, showSla }) {
  const fulfillmentLabel = KITCHEN_FULFILLMENT_LABELS[order.fulfillment];
  const finishedWithSla = showSla && orderSlaCompletion(order).completed;
  return (
    <>
      <div className="kds-card__top">
        <span className="kds-card__number">{order.orderNumber}</span>
        <span
          className={`kds-tag kds-tag--channel${order.marketplace ? ` kds-tag--marketplace kds-tag--${order.orderType}` : ''}`}
        >
          {order.channelTag}
        </span>
      </div>
      <div className="kds-card__customer" title={order.customerName}>
        <PersonIcon className="kds-card__customer-icon" aria-hidden />
        <span className={`kds-card__customer-name${order.customerIsPlaceholder ? ' is-placeholder' : ''}`}>
          {order.customerName}
          {order.placeLabel ? <span className="kds-card__place"> · {order.placeLabel}</span> : null}
        </span>
        {order.promoLabel ? <span className="kds-tag kds-tag--promo">{order.promoLabel}</span> : null}
        {order.simulated ? <span className="kds-tag kds-tag--simulated">Simulado</span> : null}
      </div>
      <div className="kds-card__meta">
        {finishedWithSla ? null : <KitchenElapsed order={order} neutral={showSla} decorridos={showSla} />}
        {fulfillmentLabel ? (
          <span className={`kds-tag kds-tag--${order.fulfillment}`}>{fulfillmentLabel}</span>
        ) : null}
      </div>
      <ScheduledOrderNotice order={order} pickup={order.fulfillment === 'retirada'} compact />
    </>
  );
}

/** Situação do pagamento, total e a ação por extenso. Só em encomenda. */
function ScheduledFooter({ order }) {
  const payment = order.scheduledPayment;
  if (!payment) return null;
  return (
    <div className="kds-card__scheduled-total">
      <span className={payment.paid ? 'is-paid' : ''}>
        {payment.paid ? <PaidIcon fontSize="inherit" aria-hidden /> : null}
        {payment.label}
      </span>
      <strong>{formatCurrency(payment.total)}</strong>
    </div>
  );
}

function CompactItems({ order, onOpen }) {
  const { visible, remaining } = summarizeKitchenItems(order.items);
  return (
    <div className="kds-card__body">
      <span className="kds-card__section-title">Itens do pedido</span>
      <ul className="kds-card__lines">
        {visible.map((item, index) => (
          <li className="kds-card__line" key={`${item.label}-${index}`} title={item.label}>
            <span className="kds-card__line-qty">{item.quantity}×</span>
            <span className="kds-card__line-name">
              {item.name}
              {item.selectionValues.length ? (
                <span className="kds-card__line-variation"> · {item.selectionValues.join(', ')}</span>
              ) : null}
            </span>
            {item.total != null ? <span className="kds-card__line-total">{formatCurrency(item.total)}</span> : null}
          </li>
        ))}
      </ul>
      <div className="kds-card__more-slot">
        {remaining > 0 ? (
          <button
            type="button"
            className="kds-link-button"
            onClick={(event) => { stop(event); onOpen(order); }}
            aria-label={`Ver mais ${remaining} ${remaining === 1 ? 'item' : 'itens'} do pedido ${order.orderNumber}`}
          >
            {remainingItemsLabel(remaining)}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function CardFooter({ order, onOpen, onAdvance, canAdvance, nextStatusLabel }) {
  const attention = kitchenAttention(order);
  const startsProduction = Boolean(order.scheduledFor) && order.status === 'novo' && canAdvance;
  return (
    <div className={`kds-card__footer${startsProduction ? ' kds-card__footer--start' : ''}`}>
      <button
        type="button"
        className="kds-ghost-button"
        onClick={(event) => { stop(event); onOpen(order); }}
        aria-label={`Detalhes do pedido ${order.orderNumber}`}
      >
        <EyeIcon className="kds-ghost-button__icon" aria-hidden />
        Detalhes
      </button>
      {attention ? (
        <button
          type="button"
          className={`kds-attention kds-attention--${attention.level}`}
          onClick={(event) => { stop(event); onOpen(order); }}
          title={attention.label}
          aria-label={`${attention.label}. Abrir detalhes do pedido ${order.orderNumber}`}
        >
          <WarningIcon className="kds-attention__icon" aria-hidden />
          <span>{ATTENTION_SHORT[attention.level]}</span>
        </button>
      ) : null}
      <button
        type="button"
        className={`kds-advance-button${startsProduction ? ' kds-advance-button--start' : ''}`}
        disabled={!canAdvance}
        onClick={(event) => { stop(event); onAdvance(order.id); }}
        title={canAdvance ? `Mover para ${nextStatusLabel}` : undefined}
        aria-label={canAdvance ? `Mover pedido ${order.orderNumber} para ${nextStatusLabel}` : 'Etapa final'}
      >
        {startsProduction ? 'Iniciar produção' : <ArrowIcon className="kds-advance-button__icon" aria-hidden />}
      </button>
    </div>
  );
}

function KitchenOrderCardView({
  order,
  index,
  displayMode,
  focused,
  canAdvance,
  nextStatusLabel,
  onOpen,
  onAdvance,
  slaMonitoring = false,
  slaBorder = false,
  slaPulse = false,
}) {
  const compact = displayMode !== 'DETAILED';
  const showSla = slaMonitoring && order?.slaDeadlineAt != null;
  return (
    <Draggable draggableId={String(order.id)} index={index}>
      {(provided, snapshot) => (
        <div
          id={`kitchen-order-${order.id}`}
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          className={[
            'kitchen-order-card',
            'kds-card',
            compact ? 'kds-card--compact' : 'kds-card--detailed',
            order.scheduledFor ? 'kds-card--scheduled' : '',
            showSla ? 'kds-card--has-sla' : '',
            showSla && slaBorder ? 'kds-card--sla-border' : '',
            showSla && slaPulse ? 'kds-card--sla-pulse' : '',
            snapshot.isDragging ? 'is-dragging' : '',
            focused ? 'is-new-focus' : '',
          ].filter(Boolean).join(' ')}
          style={provided.draggableProps.style}
          aria-label={`Pedido ${order.orderNumber}, ${order.customerName}. Enter abre os detalhes; espaço move o card.`}
          onClick={() => onOpen(order)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && event.target === event.currentTarget) {
              onOpen(order);
            }
          }}
        >
          <div className="kds-card__inner">
            <CardHeader order={order} showSla={showSla} />
            {showSla ? <OrderSlaIndicator order={order} detailed={!compact} /> : null}
            <hr className="kds-card__divider" />
            {compact ? (
              <CompactItems order={order} onOpen={onOpen} />
            ) : (
              <div className="kds-card__body kds-card__body--detailed">
                <span className="kds-card__section-title">Itens do pedido</span>
                <KitchenItemLines items={order.items} notes={order.notes} dense />
              </div>
            )}
            <hr className="kds-card__divider" />
            <ScheduledFooter order={order} />
            <CardFooter
              order={order}
              onOpen={onOpen}
              onAdvance={onAdvance}
              canAdvance={canAdvance}
              nextStatusLabel={nextStatusLabel}
            />
          </div>
        </div>
      )}
    </Draggable>
  );
}

export const KitchenOrderCard = memo(KitchenOrderCardView);
