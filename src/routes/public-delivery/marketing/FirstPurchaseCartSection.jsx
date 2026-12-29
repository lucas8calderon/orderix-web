import { BadgePercent, PartyPopper } from 'lucide-react';
import { loyaltyThemeStyle } from '../../../commons/loyalty/LoyaltyCard';
import { benefitSentence, formatBRL } from '../../../commons/marketing/firstPurchaseCopy';
import '../../../commons/marketing/FirstPurchasePromo.css';

/**
 * Primeira compra no carrinho: barra até o mínimo, desconto aplicado ou botão de aplicar (modo manual).
 * Valores vêm da prévia do backend; a taxa de entrega não conta para o mínimo.
 */
export default function FirstPurchaseCartSection({ firstPurchase, preview, color, loggedIn, manualApplied, onToggleManual, onLogin }) {
  const { offer, active, potentiallyEligible } = firstPurchase;
  if (!active || !potentiallyEligible) return null;
  const style = loyaltyThemeStyle(color);

  if (!loggedIn) {
    return (
      <div className="fp-cart" style={style}>
        <button type="button" className="fp-cart__card" style={{ textAlign: 'left', font: 'inherit', cursor: 'pointer' }} onClick={onLogin}>
          <p className="fp-cart__title"><BadgePercent aria-hidden="true" /> {benefitSentence(offer)}</p>
          <p className="fp-cart__text">Informe seu WhatsApp para confirmar seu benefício na finalização do pedido.</p>
        </button>
      </div>
    );
  }
  if (!preview) return null;

  if (preview.outcome === 'BELOW_MINIMUM') {
    return (
      <div className="fp-cart" style={style} role="status">
        <div className="fp-cart__card">
          <p className="fp-cart__title"><BadgePercent aria-hidden="true" /> Seu desconto está quase liberado!</p>
          <p className="fp-cart__text">Adicione mais {formatBRL(preview.missingAmount)} ao seu pedido para ganhar {benefitSentence(offer).replace(' no seu primeiro pedido', '')}.</p>
          <div className="fp-cart__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={preview.progressPercent} aria-label="Progresso até o pedido mínimo">
            <span style={{ width: `${preview.progressPercent}%` }} />
          </div>
        </div>
      </div>
    );
  }

  if (!preview.eligible) return null;

  if (!offer.automaticApplication && !manualApplied) {
    return (
      <div className="fp-cart" style={style}>
        <div className="fp-cart__card">
          <p className="fp-cart__title"><BadgePercent aria-hidden="true" /> Você tem um benefício de primeira compra</p>
          {preview.applied ? <p className="fp-cart__text">Economize {formatBRL(preview.savings) } neste pedido{preview.rewardProductName ? ` e ganhe ${preview.rewardProductName}` : ''}.</p> : null}
          <button type="button" className="fp-cart__apply" onClick={() => onToggleManual(true)}>Aplicar benefício de primeira compra</button>
          <p className="fp-cart__fine">Ao concluir sua primeira compra sem usar a promoção, você deixa de ser elegível para este benefício.</p>
        </div>
      </div>
    );
  }

  if (!preview.applied) {
    return preview.message ? <div className="fp-cart" style={style}><p className="fp-cart__text">{preview.message}</p></div> : null;
  }

  return (
    <div className="fp-cart" style={style} role="status">
      <div className="fp-cart__card is-applied">
        <p className="fp-cart__title"><PartyPopper aria-hidden="true" /> {preview.rewardProductName ? 'Brinde de boas-vindas garantido!' : 'Desconto de boas-vindas aplicado!'}</p>
        <p className="fp-cart__text">Você ganhou {benefitSentence(offer).replace('no seu primeiro pedido', 'na sua primeira compra')}.</p>
        {Number(preview.discount) > 0 ? <p className="fp-cart__text"><strong>Desconto primeira compra: − {formatBRL(preview.discount)}</strong></p> : null}
        {Number(preview.deliveryDiscount) > 0 ? <p className="fp-cart__text"><strong>Desconto na entrega: − {formatBRL(preview.deliveryDiscount)}</strong></p> : null}
        {Number(preview.savings) > 0 ? <p className="fp-cart__save">Você está economizando {formatBRL(preview.savings)} neste pedido!</p> : null}
        {!offer.automaticApplication ? <button type="button" className="fp-cart__apply" style={{ background: 'transparent', color: 'inherit', textDecoration: 'underline', padding: 0 }} onClick={() => onToggleManual(false)}>Não usar agora</button> : null}
      </div>
    </div>
  );
}
