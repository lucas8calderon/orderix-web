import { useEffect, useState } from 'react';
import { Dialog, IconButton } from '@mui/material';
import { X } from 'lucide-react';
import { FirstPurchaseOffer } from '../../../commons/marketing/FirstPurchasePromo';
import { trackFirstPurchaseEvent } from '../../../services/firstPurchaseService';
import { dismissModal, modalDismissed } from './useFirstPurchase';

/**
 * Modal de boas-vindas: uma vez por sessão, só com campanha ativa e cliente potencialmente elegível.
 * `forceOpen` reabre pelos detalhes do banner (não conta como nova exibição automática).
 */
export default function FirstPurchaseModal({ slug, storeName, logoUrl, color, firstPurchase, loggedIn, onLogin, forceOpen, onForceClose }) {
  const { offer, potentiallyEligible } = firstPurchase;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (potentiallyEligible && offer?.showModal && !modalDismissed(slug)) {
      setOpen(true);
      trackFirstPurchaseEvent(slug, 'VIEW');
    }
  }, [potentiallyEligible, offer?.showModal, slug]);

  useEffect(() => {
    if (forceOpen) setOpen(true);
  }, [forceOpen]);

  if (!offer?.active) return null;

  const close = () => {
    dismissModal(slug);
    setOpen(false);
    onForceClose?.();
  };
  const primary = () => {
    trackFirstPurchaseEvent(slug, 'CTA_CLICK');
    close();
    if (!loggedIn) onLogin?.();
  };

  return (
    <Dialog open={open} onClose={close} maxWidth="xs" fullWidth aria-labelledby="fp-offer-title" PaperProps={{ sx: { borderRadius: '24px', overflow: 'hidden' } }}>
      <IconButton aria-label="Fechar" onClick={close} sx={{ position: 'absolute', right: 8, top: 8, zIndex: 2, bgcolor: 'rgba(255,255,255,.9)', '&:hover': { bgcolor: '#fff' } }}>
        <X size={18} aria-hidden="true" />
      </IconButton>
      <FirstPurchaseOffer
        offer={offer}
        storeName={storeName}
        logoUrl={logoUrl}
        color={color}
        notice={loggedIn ? null : 'Informe seu WhatsApp para confirmar seu benefício na finalização do pedido.'}
        onPrimary={primary}
        onSecondary={close}
      />
    </Dialog>
  );
}
