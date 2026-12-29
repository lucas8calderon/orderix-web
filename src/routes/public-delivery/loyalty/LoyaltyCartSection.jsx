import { Gift, Sparkles, Info } from 'lucide-react';
import { Button, Chip, Typography } from '@mui/material';
import { formatCurrency } from '../../../services/accessControl';
import { cartTrigger, expiryHint } from '../../../commons/loyalty/loyaltyCopy';
import { loyaltyThemeStyle } from '../../../commons/loyalty/LoyaltyCard';
import { usableRewards } from './useDeliveryLoyalty';
import '../../../commons/loyalty/LoyaltyCard.css';
import './LoyaltyDelivery.css';

/**
 * Gatilhos e uso do brinde no carrinho. O brinde não entra na lista de itens pagos:
 * vai como loyaltyRewardId no pedido e o backend valida dono, validade, estoque e mínimo.
 */
export default function LoyaltyCartSection({
  program, progress, paidSubtotal, selectedRewardId, onSelect, loggedIn, onLogin,
}) {
  const rewards = usableRewards(progress);
  if (!program?.enabled && rewards.length === 0) return null;
  const style = loyaltyThemeStyle(program?.primaryColor);
  const selected = rewards.find((reward) => reward.id === selectedRewardId) || null;
  const minimum = Number(program?.minimumRedemptionAmount) || 0;
  const paid = Number(paidSubtotal) || 0;
  const trigger = loggedIn ? cartTrigger({ program, progress, paidSubtotal }) : null;

  return (
    <div className="loyalty-cart" style={style}>
      {!loggedIn && program?.enabled ? (
        <button type="button" className="loyalty-note loyalty-cart__login" onClick={onLogin}>
          <Gift aria-hidden="true" /> Informe seu WhatsApp para este pedido valer selo.
        </button>
      ) : null}
      {trigger ? (
        <p className={`loyalty-note is-${trigger.tone}`} role="status">
          {trigger.tone === 'info' ? <Info aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
          {trigger.text}
        </p>
      ) : null}

      {selected ? (
        <div className="loyalty-cart__reward is-added">
          {selected.productImage ? <img src={selected.productImage} alt="" /> : <span className="loyalty-cart__thumb"><Gift aria-hidden="true" /></span>}
          <div className="loyalty-cart__info">
            <Typography fontWeight={700} fontSize={14}>{selected.productName}</Typography>
            <Chip size="small" label="Brinde de fidelidade" className="loyalty-cart__chip" />
            <Typography fontSize={12} className="loyalty-cart__price">
              <s>{formatCurrency(selected.originalPrice)}</s> <strong>R$ 0,00</strong> · Quantidade 1
            </Typography>
            {paid < minimum ? (
              <Typography fontSize={12} color="warning.main">
                Adicione mais {formatCurrency(minimum - paid)} em produtos para usar o brinde.
              </Typography>
            ) : null}
          </div>
          <Button size="small" onClick={() => onSelect(null)}>Remover</Button>
        </div>
      ) : null}

      {!selected && rewards.length > 0 ? (
        <div className="loyalty-cart__available">
          <Typography fontWeight={800} fontSize={14} className="loyalty-cart__title">
            <Gift aria-hidden="true" /> Você tem um brinde disponível!
          </Typography>
          {rewards.map((reward) => (
            <div key={reward.id} className="loyalty-cart__reward">
              {reward.productImage ? <img src={reward.productImage} alt="" /> : <span className="loyalty-cart__thumb"><Gift aria-hidden="true" /></span>}
              <div className="loyalty-cart__info">
                <Typography fontWeight={700} fontSize={14}>{reward.productName}</Typography>
                <Typography fontSize={12} className="loyalty-cart__price">
                  <s>{formatCurrency(reward.originalPrice)}</s> <strong>Grátis</strong>
                </Typography>
                {expiryHint(reward) ? <Typography fontSize={12} color="warning.main">{expiryHint(reward)}</Typography> : null}
              </div>
              <Button size="small" variant="contained" className="loyalty-cart__add" onClick={() => onSelect(reward.id)}>
                Adicionar brinde
              </Button>
            </div>
          ))}
          <Typography fontSize={11.5} color="text.secondary">O brinde não altera a taxa de entrega.</Typography>
        </div>
      ) : null}
    </div>
  );
}
