import { useCallback, useState } from 'react';
import { announceAddonChange } from '../../../services/addonService';
import { rememberRenewalOffer, shouldOfferOnRenewal } from './weperConnectModel';

/**
 * Passo antes do Pix da mensalidade: oferece o módulo uma vez por sessão e segue para o pagamento.
 * `openPayment` abre o Pix; `reload` busca o valor novo da mensalidade depois do aceite.
 */
export function useRenewalCheckout({ addon, reload, openPayment }) {
  const [offerOpen, setOfferOpen] = useState(false);

  const start = useCallback(() => {
    if (shouldOfferOnRenewal(addon)) {
      rememberRenewalOffer();
      setOfferOpen(true);
      return;
    }
    openPayment();
  }, [addon, openPayment]);

  const offerProps = {
    open: offerOpen,
    addon,
    onClose: () => setOfferOpen(false),
    onContinue: () => {
      setOfferOpen(false);
      openPayment();
    },
    onAccepted: async () => {
      await reload().catch(() => {});
      announceAddonChange();
      setOfferOpen(false);
      openPayment();
    },
  };
  return { start, offerProps };
}
