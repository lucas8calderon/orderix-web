import { PartyPopper } from 'lucide-react';
import LoyaltyCard, { loyaltyThemeStyle } from '../../../commons/loyalty/LoyaltyCard';
import { formatBRL } from '../../../commons/marketing/firstPurchaseCopy';
import { readDeliveryCustomerSession } from '../../../services/deliveryCustomerSession';
import { useDeliveryLoyalty } from '../loyalty/useDeliveryLoyalty';
import LoyaltyTrackingNote from '../loyalty/LoyaltyTrackingNote';
import '../../../commons/marketing/FirstPurchasePromo.css';

/**
 * Acompanhamento de pedido com benefício de primeira compra. Depois de finalizado e com selo
 * concedido pelo backend, mostra o primeiro selo iluminado (componentes do Weper Fideliza).
 */
export default function FirstPurchaseTrackingNote({ order }) {
  const session = readDeliveryCustomerSession();
  const earned = order?.loyaltyStampStatus === 'EARNED';
  const { program, progress } = useDeliveryLoyalty(order?.promoLabel && session?.token ? order?.storeSlug : null, session?.token);
  if (!order?.promoLabel) return <LoyaltyTrackingNote order={order} />;

  const savings = Number(order.promoDiscount || 0) + Number(order.promoDeliveryDiscount || 0);
  const gift = (order.items || []).find((item) => item.promoReward);
  const style = loyaltyThemeStyle(program?.primaryColor);
  const finished = order.status === 'CLOSED';
  const required = Number(progress?.requiredStamps || program?.requiredStamps || 10);
  const stamps = Number(progress?.availableStamps || 0);
  const savedText = savings > 0 ? `Você economizou ${formatBRL(savings)} neste pedido.` : gift ? `${gift.name.replace('Brinde primeira compra · ', '')} de presente neste pedido.` : '';

  return (
    <div className="fp-cart" style={style} role="status">
      <div className="fp-cart__card is-applied">
        <p className="fp-cart__title"><PartyPopper aria-hidden="true" /> {finished ? 'Obrigado pela sua primeira compra!' : 'Você aproveitou seu desconto de boas-vindas!'}</p>
        {savedText ? <p className="fp-cart__text">{savedText}</p> : null}
        {!finished && order.loyaltyStampStatus === 'PENDING' ? (
          <p className="fp-cart__text">Quando seu pedido for finalizado, você poderá conquistar seu primeiro selo!</p>
        ) : null}
        {finished && earned ? <p className="fp-cart__text"><strong>E sua jornada de recompensas começou!</strong></p> : null}
      </div>
      {finished && earned && program ? (
        <>
          <LoyaltyCard storeName={program.storeName} program={program} stamps={stamps} freshStamp={stamps === 1} compactHeader />
          {stamps < required ? (
            <p className="fp-cart__text" style={{ textAlign: 'center' }}>
              Faltam {required - stamps} {required - stamps === 1 ? 'pedido elegível' : 'pedidos elegíveis'} para desbloquear seu próximo brinde!
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
