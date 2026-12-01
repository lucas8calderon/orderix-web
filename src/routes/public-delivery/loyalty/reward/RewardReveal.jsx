import { ArrowRight, Award, CalendarClock, CircleCheck, Gift, ShoppingBag } from 'lucide-react';
import { formatCurrency } from '../../../../services/accessControl';
import { formatDate } from '../../../../commons/loyalty/loyaltyCopy';
import { ParticleBurst } from './RewardVisuals';

/**
 * Recompensa desbloqueada. Todos os dados vêm do brinde registrado no backend.
 * A imagem do catálogo fica inteira (object-fit: contain) num prato claro, que integra fotos com fundo branco.
 */
export default function RewardReveal({ reward, particles, minimumRedemption, onOrderAgain, onLater }) {
  const price = Number(reward.originalPrice || 0);
  return (
    <section className="rx-reveal" aria-labelledby="rx-reveal-title">
      <span className="rx-achieve" aria-hidden="true"><Award /></span>
      <p className="rx-eyebrow" style={{ marginTop: 10 }}>Recompensa desbloqueada</p>
      <h2 id="rx-reveal-title" className="rx-title">Parabéns!</h2>
      <p className="rx-subtitle">Você conquistou uma recompensa especial.</p>

      <div className="rx-pedestal">
        <span className="rx-pedestal__glow" aria-hidden="true" />
        <span className="rx-pedestal__ring" aria-hidden="true" />
        <span className="rx-pedestal__base" aria-hidden="true" />
        <span className="rx-pedestal__plate">
          {reward.productImage
            ? <img src={reward.productImage} alt={reward.productName} width="180" height="180" decoding="async" />
            : <img src={`${process.env.PUBLIC_URL || ''}/weper-fideliza/v1/gift.svg`} alt={reward.productName} width="140" height="140" />}
        </span>
        <ParticleBurst count={particles} distance={150} />
      </div>

      <h3 className="rx-reward-name">{reward.productName}</h3>
      <span className="rx-free">100% GRÁTIS</span>
      {price > 0 ? (
        <p className="rx-price">
          De <s>{formatCurrency(price)}</s> por R$ 0,00. <strong>Você economizou {formatCurrency(price)}.</strong>
        </p>
      ) : null}

      <ul className="rx-facts">
        <li><CircleCheck aria-hidden="true" /> Brinde salvo na sua conta</li>
        {reward.expiresAt ? <li><CalendarClock aria-hidden="true" /> Válido até {formatDate(reward.expiresAt)}</li> : null}
        <li><ShoppingBag aria-hidden="true" /> Use no seu próximo pedido, direto no carrinho</li>
        {Number(minimumRedemption) > 0 ? (
          <li><Gift aria-hidden="true" /> Vale em pedidos a partir de {formatCurrency(minimumRedemption)} em produtos</li>
        ) : null}
      </ul>

      <div className="rx-actions">
        <button type="button" className="rx-cta" onClick={onOrderAgain}>
          Fazer um novo pedido <ArrowRight aria-hidden="true" />
        </button>
        <button type="button" className="rx-link" onClick={onLater}>Utilizar meu brinde mais tarde</button>
      </div>
    </section>
  );
}
