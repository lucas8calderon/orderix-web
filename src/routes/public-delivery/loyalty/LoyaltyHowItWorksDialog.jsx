import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { formatCurrency } from '../../../services/accessControl';

export default function LoyaltyHowItWorksDialog({ open, onClose, program, storeName }) {
  const required = Number(program?.requiredStamps) || 10;
  const minimum = Number(program?.minimumOrderAmount) || 0;
  const redeem = Number(program?.minimumRedemptionAmount) || 0;
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Como funciona o {program?.name || 'Clube de Fidelidade'}</DialogTitle>
      <DialogContent>
        {program?.description ? <Typography sx={{ mb: 2 }}>{program.description}</Typography> : null}
        <Typography component="ol" sx={{ pl: 2.5, m: 0, '& li': { mb: 1 } }}>
          <li>Faça pedidos pelo delivery de {storeName || 'nossa loja'} com a sua conta.</li>
          <li>
            Cada pedido finalizado vale 1 selo
            {minimum > 0 ? `, a partir de ${formatCurrency(minimum)} em produtos (sem a taxa de entrega)` : ''}.
          </li>
          <li>
            {program?.rewardMode === 'RANDOM_DRAW'
              ? `Com ${required} selos, você gira a roleta e ganha um dos brindes da loja. Todos têm a mesma chance e você sempre ganha um.`
              : `Com ${required} selos, você escolhe um brinde do cardápio. O brinde é garantido, sem sorteio.`}
          </li>
          <li>
            O brinde fica salvo na sua conta por {program?.rewardValidityDays || 30} dias. Use no carrinho da próxima compra
            {redeem > 0 ? ` (pedido a partir de ${formatCurrency(redeem)} em produtos)` : ''}.
          </li>
          <li>Selos e brindes valem só nesta loja. Pedidos cancelados ou estornados não contam.</li>
        </Typography>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Entendi</Button></DialogActions>
    </Dialog>
  );
}
