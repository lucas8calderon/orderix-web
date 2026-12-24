import { useRef } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';

/**
 * Aviso no centro da tela com o que impede o pedido. O checkout rola, então um erro no topo passa despercebido.
 * notice: { title, items: [{ message, section }] }. Ao fechar, onClosed recebe a primeira seção pendente.
 */
export default function CheckoutNotice({ notice, onClose, onClosed }) {
  // Mantém o texto durante a animação de saída.
  const last = useRef(notice);
  if (notice) last.current = notice;
  const { title, items = [] } = last.current || {};
  return (
    <Dialog
      open={Boolean(notice)}
      onClose={onClose}
      PaperProps={{ role: 'alertdialog' }}
      aria-labelledby="checkout-notice-title"
      aria-describedby="checkout-notice-text"
      maxWidth="xs"
      fullWidth
      className="delivery-checkout-notice"
      TransitionProps={{ onExited: () => onClosed?.(items.find((item) => item.section)?.section) }}
    >
      <DialogTitle id="checkout-notice-title" className="delivery-checkout-notice-title">
        <ErrorOutlineIcon aria-hidden="true" />
        {title}
      </DialogTitle>
      <DialogContent id="checkout-notice-text">
        {items.length === 1 ? <p>{items[0].message}</p> : (
          <ul>{items.map((item) => <li key={item.message}>{item.message}</li>)}</ul>
        )}
      </DialogContent>
      <DialogActions className="delivery-checkout-notice-actions">
        <Button variant="contained" fullWidth autoFocus onClick={onClose}>Entendi</Button>
      </DialogActions>
    </Dialog>
  );
}
