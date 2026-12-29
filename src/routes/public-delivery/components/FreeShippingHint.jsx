import { formatCurrency } from '../../../services/accessControl';

/** Quanto falta para o frete grátis da loja. Sem a opção ligada, não aparece nada. */
export default function FreeShippingHint({ progress }) {
  if (!progress) return null;
  if (progress.reached) {
    return <div className="delivery-free-shipping is-reached" role="status">Você ganhou frete grátis!</div>;
  }
  return (
    <div className="delivery-free-shipping" role="status">
      Faltam <strong>{formatCurrency(progress.missing)}</strong> em produtos para o frete grátis.
      <div className="delivery-free-shipping-track" aria-hidden="true">
        <span style={{ width: `${progress.percent}%` }} />
      </div>
    </div>
  );
}
