import { Gift } from 'lucide-react';
import { Button, Typography } from '@mui/material';
import { expiryHint, formatDate, rewardStatusLabel } from '../../../commons/loyalty/loyaltyCopy';
import './LoyaltyDelivery.css';

/** Meus brindes: disponíveis primeiro, depois o histórico (nada é apagado). */
export default function LoyaltyRewardsSection({ rewards, currentSlug, onUse }) {
  if (!rewards?.length) return null;
  const order = { AVAILABLE: 0, RESERVED: 1, USED: 2, EXPIRED: 3, REVOKED: 4 };
  const sorted = [...rewards].sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));
  return (
    <section aria-labelledby="loyalty-rewards-title">
      <h2 id="loyalty-rewards-title" className="loyalty-orders__section-title">Meus brindes</h2>
      <ul className="loyalty-rewards">
        {sorted.map((reward) => {
          const hint = expiryHint(reward);
          const active = reward.status === 'AVAILABLE' || reward.status === 'RESERVED';
          return (
            <li key={reward.id} className={`loyalty-reward-card${hint ? ' is-soon' : ''}${active ? '' : ' is-inactive'}`}>
              {reward.productImage
                ? <img src={reward.productImage} alt="" loading="lazy" />
                : <span className="loyalty-cart__thumb"><Gift aria-hidden="true" /></span>}
              <div className="loyalty-reward-card__body">
                <Typography fontWeight={700} fontSize={15}>{reward.productName}</Typography>
                <Typography fontSize={12} color="text.secondary">{reward.storeName}</Typography>
                <Typography fontSize={12} color="text.secondary">
                  Conquistado em {formatDate(reward.earnedAt)}
                  {reward.status === 'AVAILABLE' ? ` · válido até ${formatDate(reward.expiresAt)}` : ''}
                  {reward.status === 'USED' && reward.redeemedAt ? ` · usado em ${formatDate(reward.redeemedAt)}` : ''}
                </Typography>
                <span className={`loyalty-reward-card__status is-${reward.status}`}>{rewardStatusLabel(reward.status)}</span>
                {hint ? <Typography fontSize={12} sx={{ color: '#b45309', fontWeight: 700 }}>{hint}</Typography> : null}
                {reward.status === 'AVAILABLE' && !reward.productAvailable ? (
                  <Typography fontSize={12} color="text.secondary">Produto indisponível no momento. Seu brinde continua guardado.</Typography>
                ) : null}
              </div>
              {reward.status === 'AVAILABLE' && reward.usable ? (
                <Button size="small" variant="contained" onClick={() => onUse(reward)}>
                  {reward.storeSlug && reward.storeSlug !== currentSlug ? 'Usar na loja' : 'Utilizar brinde'}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
