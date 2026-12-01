import { BadgePercent, Gift, Truck } from 'lucide-react';
import { loyaltyThemeStyle } from '../loyalty/LoyaltyCard';
import { benefitHeadline, benefitRules } from './firstPurchaseCopy';
import './FirstPurchasePromo.css';

function BenefitIcon({ type }) {
  if (type === 'FREE_DELIVERY') return <Truck aria-hidden="true" />;
  if (type === 'FREE_PRODUCT') return <Gift aria-hidden="true" />;
  return <BadgePercent aria-hidden="true" />;
}

/**
 * Conteúdo do modal de boas-vindas. O desconto é o maior elemento. Usado no delivery e na prévia.
 * `notice` é o aviso de elegibilidade (ex.: entrar na conta) — o desconto nunca é dado como garantido.
 */
export function FirstPurchaseOffer({ offer, storeName, logoUrl, color, notice, onPrimary, onSecondary, compact = false }) {
  const images = (offer?.productImages || []).slice(0, 3);
  const hero = offer?.rewardType === 'FREE_PRODUCT' && offer?.rewardProductImage ? [offer.rewardProductImage] : images;
  return (
    <div className={`fp-offer${compact ? ' is-compact' : ''}`} style={loyaltyThemeStyle(color)}>
      <div className="fp-offer__media" aria-hidden="true">
        {hero.length ? hero.map((src, i) => <img key={`${src}-${i}`} src={src} alt="" className={`fp-offer__img is-${i}`} />) : <span className="fp-offer__media-fallback"><Gift /></span>}
        {logoUrl ? <img className="fp-offer__logo" src={logoUrl} alt="" /> : null}
      </div>
      <div className="fp-offer__body">
        <p className="fp-offer__eyebrow">{storeName ? `${storeName} • ` : ''}Primeira compra</p>
        <h2 className="fp-offer__title" id="fp-offer-title">Sua primeira compra merece um presente!</h2>
        <p className="fp-offer__headline"><BenefitIcon type={offer?.rewardType} /> <span>{benefitHeadline(offer)}</span></p>
        {offer?.rewardType === 'FREE_PRODUCT' && offer?.rewardProductName ? (
          <p className="fp-offer__product">{offer.rewardProductName}</p>
        ) : null}
        <p className="fp-offer__text">{offer?.description || 'Experimente nosso delivery e aproveite um benefício exclusivo no seu primeiro pedido.'}</p>
        <ul className="fp-offer__rules">
          {benefitRules(offer).map((rule) => <li key={rule}>{rule}</li>)}
        </ul>
        {notice ? <p className="fp-offer__notice" role="note">{notice}</p> : null}
        <button type="button" className="fp-offer__cta" onClick={onPrimary}>Quero meu desconto</button>
        <button type="button" className="fp-offer__secondary" onClick={onSecondary}>Continuar para o cardápio</button>
      </div>
    </div>
  );
}

/** Banner compacto do cardápio. */
export function FirstPurchaseBannerView({ offer, color, onOpen }) {
  const message = offer?.automaticApplication
    ? 'Seu desconto será aplicado automaticamente no carrinho, caso você seja elegível.'
    : 'Ative o benefício no carrinho do seu primeiro pedido, caso você seja elegível.';
  return (
    <button type="button" className="fp-banner" style={loyaltyThemeStyle(color)} onClick={onOpen}>
      <span className="fp-banner__icon" aria-hidden="true"><BenefitIcon type={offer?.rewardType} /></span>
      <span className="fp-banner__body">
        <strong>{benefitHeadline(offer)} na primeira compra</strong>
        <small>{message}</small>
      </span>
      <span className="fp-banner__link">Ver regras</span>
    </button>
  );
}
