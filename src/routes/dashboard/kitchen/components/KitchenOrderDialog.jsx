import React, { useEffect, useState } from 'react';
import {
  Button,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
} from '@mui/material';
import {
  Close as CloseIcon,
  ExpandMore as ExpandIcon,
  WarningAmberRounded as WarningIcon,
} from '@mui/icons-material';
import { ThermalPrintPanel } from '../../../../printing/ThermalPrintPanel';
import { useDialogResponsiveProps } from '../../../../commons/hooks/useResponsive';
import { KitchenElapsed } from './KitchenElapsed';
import { ScheduledOrderNotice } from '../../../../commons/components/ScheduledOrderNotice';
import { KitchenItemLines } from './KitchenItemLines';
import { kitchenAttention } from '../utils/kitchenCardSummary';
import { KITCHEN_FULFILLMENT_LABELS } from '../utils/kitchenFulfillment';

export function KitchenOrderDialog({
  order,
  statusLabel,
  nextStatusLabel,
  canAdvance,
  canCancel,
  cancelling,
  onClose,
  onAdvance,
  onCancel,
}) {
  const [showComplementary, setShowComplementary] = useState(true);
  const dialogProps = useDialogResponsiveProps({
    paperSx: {
      backgroundColor: 'var(--color-surface-elevated)',
      color: 'var(--color-text-primary)',
      backgroundImage: 'none',
      border: '1px solid var(--color-border)',
      maxWidth: 600,
    },
  });

  useEffect(() => {
    setShowComplementary(true);
  }, [order?.id]);

  const attention = order ? kitchenAttention(order) : null;
  const fulfillmentLabel = order ? KITCHEN_FULFILLMENT_LABELS[order.fulfillment] : '';
  const complementary = order?.complementary || [];

  return (
    <Dialog
      open={Boolean(order)}
      onClose={onClose}
      maxWidth="sm"
      aria-labelledby="kitchen-order-dialog-title"
      transitionDuration={{ enter: 180, exit: 150 }}
      {...dialogProps}
      BackdropProps={{ sx: { backgroundColor: 'var(--color-overlay)', backdropFilter: 'none' } }}
      PaperProps={{ ...dialogProps.PaperProps, className: 'kitchen-order-dialog kds-dialog', elevation: 0 }}
    >
      {order ? (
        <>
          <DialogTitle id="kitchen-order-dialog-title" className="kds-dialog__title" component="div">
            <div className="kds-dialog__heading">
              <h2 className="kds-dialog__number">Pedido {order.orderNumber}</h2>
              <p className="kds-dialog__customer">
                {order.customerName}
                {order.placeLabel ? ` · ${order.placeLabel}` : ''}
              </p>
              <div className="kds-dialog__tags">
                <span className="kds-tag kds-tag--channel">{order.channelTag}</span>
                {fulfillmentLabel ? (
                  <span className={`kds-tag kds-tag--${order.fulfillment}`}>{fulfillmentLabel}</span>
                ) : null}
                <span className="kds-tag kds-tag--status">{statusLabel}</span>
                <KitchenElapsed order={order} />
              </div>
            </div>
            <IconButton onClick={onClose} aria-label="fechar detalhes do pedido" className="kds-dialog__close">
              <CloseIcon />
            </IconButton>
          </DialogTitle>

          <DialogContent dividers className="kds-dialog__content">
            {attention ? (
              <div className="kds-dialog__attention" role="note">
                <WarningIcon className="kds-dialog__attention-icon" aria-hidden />
                <span>{attention.label}. Confira as observações antes de preparar.</span>
              </div>
            ) : null}

            <ScheduledOrderNotice order={order} pickup={order.fulfillment === 'retirada'} />

            <h3 className="kds-dialog__section-title">Itens do pedido</h3>
            <KitchenItemLines items={order.items} notes={order.notes} />

            {order.identification ? (
              <p className="kds-dialog__identification">
                <strong>Identificação do cliente:</strong> {order.identification}
              </p>
            ) : null}

            {complementary.length ? (
              <div className="kds-dialog__complementary">
                <button
                  type="button"
                  className="kds-dialog__complementary-toggle"
                  aria-expanded={showComplementary}
                  aria-controls="kds-complementary-panel"
                  onClick={() => setShowComplementary((value) => !value)}
                >
                  Informações complementares
                  <ExpandIcon className={`kds-dialog__chevron${showComplementary ? ' is-open' : ''}`} aria-hidden />
                </button>
                <Collapse in={showComplementary} timeout={180} unmountOnExit>
                  <dl id="kds-complementary-panel" className="kds-dialog__complementary-list">
                    {complementary.map((entry) => (
                      <div
                        key={entry.label}
                        className={`kds-dialog__complementary-row${entry.emphasis ? ' kds-dialog__complementary-row--emphasis' : ''}`}
                      >
                        <dt>{entry.label}</dt>
                        <dd>{entry.value}</dd>
                      </div>
                    ))}
                  </dl>
                </Collapse>
              </div>
            ) : null}
          </DialogContent>

          <DialogActions className="kds-dialog__actions">
            <ThermalPrintPanel account={order.printAccount} placeLabel={order.locationLabel} />
            {canCancel ? (
              <Button variant="outlined" color="warning" disabled={cancelling} onClick={() => onCancel(order)}>
                Cancelar pedido
              </Button>
            ) : null}
            <span className="kds-dialog__spacer" />
            <Button variant="outlined" onClick={onClose} className="kds-dialog__close-button">
              Fechar
            </Button>
            {canAdvance ? (
              <Button
                variant="contained"
                disableElevation
                onClick={() => onAdvance(order.id)}
                className="kds-dialog__advance"
              >
                Mover para {nextStatusLabel}
              </Button>
            ) : null}
          </DialogActions>
        </>
      ) : null}
    </Dialog>
  );
}
