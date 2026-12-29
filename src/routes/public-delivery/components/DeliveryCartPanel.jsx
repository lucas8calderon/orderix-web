import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import { Button, Divider, IconButton, Typography } from '@mui/material';
import { formatCurrency } from '../../../services/accessControl';
import { itemKey, lineTotal } from '../../../services/deliveryCart';
import FreeShippingHint from './FreeShippingHint';
import QuantityInput from './QuantityInput';

function choiceLines(selections) {
  const counts = [];
  (selections || []).forEach((selection) => {
    const name = selection.name || selection.itemName;
    if (!name) return;
    const found = counts.find((entry) => entry.name === name);
    if (found) found.quantity += 1;
    else counts.push({ name, quantity: 1 });
  });
  return counts.map((entry) => ({
    key: entry.name,
    label: entry.quantity > 1 ? `${entry.quantity}x ${entry.name}` : entry.name,
  }));
}

export default function DeliveryCartPanel({
  deliveryFeeText,
  items,
  totals,
  closed,
  onQuantity,
  onRemove,
  onClear,
  onContinue,
  onCheckout,
  showContinue = true,
  loyaltySlot = null,
  promoLines = [],
  totalOverride = null,
  notice = '',
  maxQuantityFor = null,
  recommendationSlot = null,
}) {
  if (!items?.length) {
    return (
      <div className="delivery-cart-empty">
        <Typography className="delivery-empty-title">Carrinho vazio</Typography>
        <Typography className="delivery-empty-copy">Adicione itens do cardápio para montar o pedido.</Typography>
      </div>
    );
  }

  return (
    <div className="delivery-cart-panel">
      <ul className="delivery-cart-lines">
        {items.map((item) => {
          const typedMax = maxQuantityFor?.(item);
          return (
          <li key={itemKey(item)} className="delivery-cart-line">
            <div className="delivery-line">
              <Typography fontWeight={700}>{item.name}</Typography>
              <Typography>{formatCurrency(lineTotal(item))}</Typography>
            </div>
            {choiceLines(item.mandatorySelections).map((line) => (
              <Typography key={line.key} variant="caption" display="block">{line.label}</Typography>
            ))}
            {(item.extras || []).map((extra) => (
              <Typography key={extra.productExtraId} variant="caption" display="block">+ {extra.name}</Typography>
            ))}
            {item.observation ? <Typography variant="caption">Obs.: {item.observation}</Typography> : null}
            <div className="delivery-cart-line-actions">
              <IconButton
                size="small"
                onClick={() => onQuantity(itemKey(item), item.quantity - 1)}
                aria-label="Diminuir"
              >
                <RemoveIcon fontSize="small" />
              </IconButton>
              {typedMax ? (
                <QuantityInput
                  value={item.quantity}
                  max={typedMax}
                  label={`Quantidade de ${item.name}`}
                  onChange={(quantity) => onQuantity(itemKey(item), quantity)}
                />
              ) : <span className="delivery-cart-qty">{item.quantity}</span>}
              <IconButton
                size="small"
                onClick={() => onQuantity(itemKey(item), item.quantity + 1)}
                disabled={Boolean(typedMax) && item.quantity >= typedMax}
                aria-label="Aumentar"
              >
                <AddIcon fontSize="small" />
              </IconButton>
              <Button size="small" onClick={() => onRemove(itemKey(item))}>Remover</Button>
            </div>
          </li>
          );
        })}
      </ul>
      {notice ? <p className="delivery-schedule-note">{notice}</p> : null}
      <FreeShippingHint progress={totals.freeShipping} />
      {recommendationSlot}
      {loyaltySlot}
      <Divider sx={{ my: 1 }} />
      <div className="delivery-line"><span>Produtos</span><span>{formatCurrency(totals.subtotal)}</span></div>
      {promoLines.map((line) => (
        <div key={line.label} className="delivery-line"><span>{line.label}</span><span style={{ whiteSpace: 'nowrap' }}>− {formatCurrency(line.amount)}</span></div>
      ))}
      <div className="delivery-line"><span>Entrega</span><span>{totals.freeShipping?.reached ? 'Grátis' : (deliveryFeeText || formatCurrency(totals.deliveryFee))}</span></div>
      <div className="delivery-line"><strong>Total</strong><strong>{formatCurrency(totalOverride ?? totals.total)}</strong></div>
      <div className="delivery-cart-panel-actions">
        <Button onClick={onClear}>Limpar</Button>
        {showContinue ? <Button onClick={onContinue}>Continuar comprando</Button> : null}
        <Button
          variant="contained"
          disabled={closed || items.length === 0}
          onClick={onCheckout}
        >
          Finalizar pedido
        </Button>
      </div>
    </div>
  );
}
