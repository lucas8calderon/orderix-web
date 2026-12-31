import { useCallback, useState } from 'react';
import { announceAddonChange } from '../../../services/addonService';
import { trackGrowth } from '../../../services/growthService';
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
      trackGrowth('OFFER_SHOWN', { trigger: 'RENEWAL' });
      return;
    }
    openPayment();
  }, [addon, openPayment]);

  const offerProps = {
    open: offerOpen,
    addon,
    onClose: () => setOfferOpen(false),
    onContinue: () => {
      trackGrowth('DISMISSED', { trigger: 'RENEWAL' });
      setOfferOpen(false);
      openPayment();
    },
    onAccepted: async () => {
      trackGrowth('OFFER_CLICKED', { trigger: 'RENEWAL' });
      await reload().catch(() => {});
      announceAddonChange();
      setOfferOpen(false);
      openPayment();
    },
  };
  return { start, offerProps };
}
