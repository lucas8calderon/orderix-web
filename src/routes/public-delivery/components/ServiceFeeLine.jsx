import { useId, useState } from 'react';
import { Box, Collapse, IconButton } from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { formatCurrency } from '../../../services/accessControl';

export const SERVICE_FEE_HELP =
  'Taxa referente ao serviço de processamento do pedido e pagamento online pela plataforma Weper.';

/** Linha da taxa no resumo. A explicação abre no toque, porque dica por hover não existe no celular. */
export default function ServiceFeeLine({ amount, label = 'Taxa de serviço' }) {
  const [open, setOpen] = useState(false);
  const helpId = useId();
  return (
    <>
      <Box className="delivery-line">
        <span>
          {label}
          <IconButton
            size="small"
            aria-label="O que é a taxa de serviço?"
            aria-expanded={open}
            aria-controls={helpId}
            onClick={() => setOpen((value) => !value)}
            sx={{ p: 0.5, my: -0.5, ml: 0.25, color: 'inherit' }}
          >
            <InfoOutlinedIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </span>
        <span>{formatCurrency(amount)}</span>
      </Box>
      <Collapse in={open} id={helpId}>
        <p className="delivery-fee-help">{SERVICE_FEE_HELP}</p>
      </Collapse>
    </>
  );
}
