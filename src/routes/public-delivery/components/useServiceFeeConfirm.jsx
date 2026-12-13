import { useCallback, useRef, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { formatCurrency } from '../../../services/accessControl';

/**
 * Confirmação do novo total antes da cobrança. `confirm(adjustment)` resolve com true ou false.
 * `adjustment` vem de serviceFeeAdjustment, em deliveryPaymentService.
 */
export function useServiceFeeConfirm() {
  const [pending, setPending] = useState(null);
  const resolveRef = useRef(null);

  const confirm = useCallback((adjustment) => new Promise((resolve) => {
    resolveRef.current = resolve;
    setPending({ ...adjustment, open: true });
  }), []);

  const answer = (accepted) => {
    // Mantém o conteúdo durante a animação de saída.
    setPending((current) => (current ? { ...current, open: false } : current));
    const resolve = resolveRef.current;
    resolveRef.current = null;
    if (resolve) resolve(accepted);
  };

  const dialog = (
    <Dialog
      open={Boolean(pending?.open)}
      onClose={() => answer(false)}
      fullWidth
      maxWidth="xs"
      aria-labelledby="service-fee-confirm-title"
    >
      <DialogTitle id="service-fee-confirm-title">Confira o novo total</DialogTitle>
      <DialogContent>
        <Typography variant="body1">{pending?.message}</Typography>
        <div className="delivery-fee-confirm">
          {pending?.feeAmount > 0 ? (
            <>
              <div className="delivery-line"><span>Pedido</span><span>{formatCurrency(pending.storeAmount)}</span></div>
              <div className="delivery-line"><span>Taxa de serviço</span><span>{formatCurrency(pending.feeAmount)}</span></div>
            </>
          ) : null}
          <div className="delivery-checkout-total-main">
            <span>Novo total</span>
            <strong>{formatCurrency(pending?.total)}</strong>
          </div>
        </div>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={() => answer(false)}>Cancelar</Button>
        <Button variant="contained" onClick={() => answer(true)} autoFocus>Continuar</Button>
      </DialogActions>
    </Dialog>
  );

  return [confirm, dialog];
}
