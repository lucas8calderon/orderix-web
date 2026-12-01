import { Link } from 'react-router-dom';
import { Gift, Sparkles } from 'lucide-react';
import { loyaltyThemeStyle } from '../../../commons/loyalty/LoyaltyCard';
import { readDeliveryCustomerSession } from '../../../services/deliveryCustomerSession';
import { useDeliveryLoyalty } from './useDeliveryLoyalty';
import '../../../commons/loyalty/LoyaltyCard.css';

/**
 * Acompanhamento do pedido: nunca mostra o selo como conquistado antes do backend conceder
 * (loyaltyStampStatus vem do servidor: PENDING enquanto o pedido não fecha, EARNED depois).
 */
export default function LoyaltyTrackingNote({ order }) {
  const status = order?.loyaltyStampStatus;
  const session = readDeliveryCustomerSession();
  const slug = order?.storeSlug;
  const { program, progress } = useDeliveryLoyalty(status === 'EARNED' && session?.token ? slug : null, session?.token);
  if (status !== 'PENDING' && status !== 'EARNED') return null;
  const style = loyaltyThemeStyle(program?.primaryColor);
  const cardUrl = slug ? `/delivery/${encodeURIComponent(slug)}/conta/pedidos` : null;

  if (status === 'PENDING') {
    return (
      <p className="loyalty-note" role="status" style={style}>
        <Gift aria-hidden="true" /> Você conquistará mais 1 selo quando este pedido for finalizado.
      </p>
    );
  }
  const unlocked = Boolean(progress?.canClaim);
  return (
    <div className={`loyalty-note${unlocked ? ' is-highlight' : ''}`} role="status" style={style}>
      <Sparkles aria-hidden="true" />
      <span style={{ flex: 1 }}>
        {unlocked ? 'Parabéns! Seu próximo brinde foi desbloqueado!' : '+1 selo conquistado!'}
        {progress ? <><br /><small>{Math.min(progress.availableStamps, progress.requiredStamps)} de {progress.requiredStamps} selos</small></> : null}
      </span>
      {cardUrl ? (
        <Link to={cardUrl} state={unlocked ? { openClaim: true } : undefined} style={{ color: 'inherit', fontWeight: 800 }}>
          {unlocked ? 'Recuperar brinde' : 'Ver cartão'}
        </Link>
      ) : null}
    </div>
  );
}
