import React from 'react';
import { WarningAmberRounded as WarningIcon } from '@mui/icons-material';

/**
 * Lista completa dos itens: usada no modal e no card do modo detalhado.
 * Observações levam ícone e texto "Atenção", não só cor.
 */
export function KitchenItemLines({ items, notes, dense = false }) {
  const list = Array.isArray(items) ? items : [];
  return (
    <div className={`kds-items${dense ? ' kds-items--dense' : ''}`}>
      {list.map((item, index) => (
        <div className="kds-items__row" key={`${item.label}-${index}`}>
          <div className="kds-items__head">
            <span className="kds-items__qty">{item.quantity}×</span>
            <span className="kds-items__name">{item.name}</span>
          </div>
          {item.selections.length || item.extras.length || item.observation ? (
            <div className="kds-items__details">
              {item.selections.map((selection) => (
                <span key={`s-${selection}`} className="kds-items__detail">{selection}</span>
              ))}
              {item.extras.map((extra) => (
                <span key={`e-${extra}`} className="kds-items__detail kds-items__detail--extra">+ {extra}</span>
              ))}
              {item.observation ? (
                <span className="kds-items__obs">
                  <WarningIcon className="kds-items__obs-icon" aria-hidden />
                  <span><strong>Atenção:</strong> {item.observation}</span>
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      ))}
      {notes ? (
        <div className="kds-items__order-obs">
          <WarningIcon className="kds-items__obs-icon" aria-hidden />
          <span><strong>Observação do pedido:</strong> {notes}</span>
        </div>
      ) : null}
    </div>
  );
}
