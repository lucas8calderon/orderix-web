import { Gift } from 'lucide-react';
import { loyaltyThemeStyle } from '../../../commons/loyalty/LoyaltyCard';
import { percent } from '../../../commons/loyalty/loyaltyCopy';
import { usableRewards } from './useDeliveryLoyalty';
import '../../../commons/loyalty/LoyaltyCard.css';

/** Banner compacto perto do topo do cardápio. Só aparece com o programa ativo (ou brinde pendente). */
export default function LoyaltyMenuBanner({ program, progress, loggedIn, onOpenCard, onLogin }) {
  const rewards = usableRewards(progress);
  if (!program?.enabled && rewards.length === 0) return null;
  const style = loyaltyThemeStyle(program?.primaryColor);

  if (!loggedIn) {
    return (
      <button type="button" className="loyalty-banner is-quiet" style={style} onClick={onLogin}>
        <span className="loyalty-banner__icon" aria-hidden="true"><Gift /></span>
        <span className="loyalty-banner__body">
          <strong>Compre, acumule selos e ganhe recompensas.</strong>
          <small>Informe seu WhatsApp para participar do {program?.name || 'clube de fidelidade'}.</small>
        </span>
      </button>
    );
  }

  const required = Number(progress?.requiredStamps || program?.requiredStamps) || 10;
  const stamps = Number(progress?.availableStamps) || 0;
  const ready = rewards.length > 0 || stamps >= required;
  const title = rewards.length > 0
    ? 'Você tem um brinde esperando por você!'
    : stamps >= required
      ? 'Seu cartão está completo. Escolha seu brinde!'
      : required - stamps <= 3 && stamps > 0
        ? 'Você está perto de ganhar um brinde!'
        : 'Junte selos e ganhe brindes';
  return (
    <button type="button" className={`loyalty-banner${ready ? ' is-ready' : ''}`} style={style} onClick={onOpenCard}>
      <span className="loyalty-banner__icon" aria-hidden="true"><Gift /></span>
      <span className="loyalty-banner__body">
        <strong>{title}</strong>
        <small>{Math.min(stamps, required)} de {required} selos conquistados</small>
        <span className="loyalty-banner__bar" aria-hidden="true"><span style={{ width: `${percent(stamps, required)}%` }} /></span>
      </span>
    </button>
  );
}
