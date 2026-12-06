import { Alert, Box, FormControl, FormControlLabel, Radio, RadioGroup, TextField, Typography, InputAdornment } from '@mui/material';
import { formatCurrency } from '../../../services/accessControl';
import { formatCurrencyInput, parseCurrencyInput } from '../../../utils/currencyInput';
import { INFINITEPAY_ADDRESS_NOTICE } from '../infinitePayAddressNotice';
import './DeliveryPaymentGroups.css';

const ON_DELIVERY_OPTIONS = [
  { id: 'CASH', label: 'Dinheiro' },
  { id: 'PIX', label: 'Pix' },
  { id: 'CREDIT', label: 'Crédito' },
  { id: 'DEBIT', label: 'Débito' },
];

const PREPAY_NO_ONLINE_MSG =
  'Esta loja exige pagamento antecipado e nenhum meio online (Pix ou cartão) está disponível no momento.';

export function cardOnlineLabel() {
  return 'Cartão de crédito';
}

const paymentLabelSx = {
  '& .MuiFormControlLabel-label': { color: 'var(--color-text-primary)' },
};

const paymentRadioSx = {
  color: 'var(--color-text-secondary)',
  '&.Mui-checked': { color: 'var(--color-primary)' },
};

export default function DeliveryPaymentGroups({
  checkout,
  onChange,
  onlinePixEnabled,
  onlineCardEnabled,
  onlinePaymentProvider = 'MERCADOPAGO',
  acceptPayOnFulfillment = true,
  acceptPrepaid = true,
  fulfillment = 'DELIVERY',
  total,
  manualPixEnabled = false,
}) {
  const manualSelected = Boolean(manualPixEnabled && checkout.manualPix && !checkout.onlinePayment);
  const onlinePix = Boolean(!manualPixEnabled && onlinePixEnabled && checkout.onlinePayment && checkout.paymentMethod === 'PIX');
  const onlineCard = Boolean(!manualPixEnabled && onlineCardEnabled && checkout.onlinePayment && checkout.paymentMethod === 'CREDIT');
  const onlineSelected = onlinePix || onlineCard;
  const onlineValue = onlineCard ? 'CARD_ONLINE' : onlinePix ? 'PIX_ONLINE' : '';
  const setField = (patch) => onChange((prev) => ({ ...prev, ...patch }));
  const showOnline = Boolean(!manualPixEnabled && acceptPrepaid && (onlinePixEnabled || onlineCardEnabled));
  const showManualPix = Boolean(manualPixEnabled);
  const showOnFulfillment = acceptPayOnFulfillment !== false;
  const onSpotTitle = fulfillment === 'PICKUP' ? 'Pague na retirada' : 'Pague na entrega';
  const blocked = !showOnFulfillment && !showOnline && !showManualPix;
  const blockedMessage = acceptPrepaid
    ? PREPAY_NO_ONLINE_MSG
    : 'Este canal não tem uma forma de pagamento disponível.';
  const infinitePayCheckout = String(onlinePaymentProvider || '').toUpperCase() === 'INFINITEPAY' && showOnline;

  return (
    <Box className="delivery-payment-groups">
      {infinitePayCheckout ? (
        <Alert severity="info" className="delivery-payment-infinitepay-notice">
          {INFINITEPAY_ADDRESS_NOTICE}
        </Alert>
      ) : null}
      {blocked ? (
        <Typography variant="body2" color="error" role="alert" sx={{ mb: 1 }}>
          {blockedMessage}
        </Typography>
      ) : null}

      {showManualPix ? (
        <section className="delivery-payment-group" aria-labelledby="pay-manual-pix-title">
          <Typography id="pay-manual-pix-title" className="delivery-payment-group-title" variant="subtitle2" component="h3">
            Pix
          </Typography>
          <Typography className="delivery-payment-group-hint" variant="body2">
            Pague diretamente pelo aplicativo do seu banco.
          </Typography>
          <RadioGroup
            className="delivery-pay-list"
            value={manualSelected ? 'MANUAL_PIX' : ''}
            onChange={() => setField({ onlinePayment: false, manualPix: true, paymentMethod: 'PIX', changeFor: '' })}
          >
            <FormControlLabel
              className="delivery-pay-option"
              value="MANUAL_PIX"
              control={<Radio sx={paymentRadioSx} />}
              label="Pix"
              sx={paymentLabelSx}
            />
          </RadioGroup>
          <Typography className="delivery-payment-group-hint" variant="caption" component="p">
            Pagamento sujeito à confirmação pelo estabelecimento.
          </Typography>
        </section>
      ) : null}

      {showOnline ? (
        <section className="delivery-payment-group" aria-labelledby="pay-online-title">
          <Typography id="pay-online-title" className="delivery-payment-group-title" variant="subtitle2" component="h3">
            Pague online
          </Typography>
          <Typography className="delivery-payment-group-hint" variant="body2">
            Aprovação na hora.
          </Typography>
          <FormControl>
            <RadioGroup
              className="delivery-pay-list"
              value={onlineValue}
              onChange={(e) => {
                if (e.target.value === 'CARD_ONLINE') {
                  setField({ onlinePayment: true, manualPix: false, paymentMethod: 'CREDIT', changeFor: '' });
                  return;
                }
                setField({ onlinePayment: true, manualPix: false, paymentMethod: 'PIX', changeFor: '' });
              }}
            >
              {onlinePixEnabled ? (
                <FormControlLabel
                  className="delivery-pay-option"
                  value="PIX_ONLINE"
                  control={<Radio sx={paymentRadioSx} />}
                  label="Pix — aprovação rápida"
                  sx={paymentLabelSx}
                />
              ) : null}
              {onlineCardEnabled ? (
                <FormControlLabel
                  className="delivery-pay-option"
                  value="CARD_ONLINE"
                  control={<Radio sx={paymentRadioSx} />}
                  label={cardOnlineLabel(onlinePaymentProvider)}
                  sx={paymentLabelSx}
                />
              ) : null}
            </RadioGroup>
          </FormControl>
        </section>
      ) : null}

      {showOnFulfillment ? (
        <section className="delivery-payment-group" aria-labelledby="pay-on-delivery-title">
          <Typography id="pay-on-delivery-title" className="delivery-payment-group-title" variant="subtitle2" component="h3">
            {onSpotTitle}
          </Typography>
          <Typography className="delivery-payment-group-hint" variant="body2">
            {fulfillment === 'PICKUP' ? 'Você paga ao retirar.' : 'Você paga ao receber.'}
          </Typography>
          <RadioGroup
            className="delivery-pay-list"
            value={onlineSelected || manualSelected ? '' : checkout.paymentMethod}
            onChange={(e) => setField({
              onlinePayment: false,
              manualPix: false,
              paymentMethod: e.target.value,
              ...(e.target.value === 'CASH' ? {} : { changeFor: '' }),
            })}
          >
            {ON_DELIVERY_OPTIONS.map((option) => {
              const cashSelected = option.id === 'CASH'
                && !onlineSelected
                && !manualSelected
                && !checkout.onlinePayment
                && checkout.paymentMethod === 'CASH';
              return (
                <Box key={option.id} className={option.id === 'CASH' ? 'delivery-pay-cash' : undefined}>
                  <FormControlLabel
                    className="delivery-pay-option"
                    value={option.id}
                    control={<Radio sx={paymentRadioSx} />}
                    label={option.label}
                    sx={paymentLabelSx}
                  />
                  {cashSelected ? (
                    <TextField
                      className="delivery-pay-change"
                      fullWidth
                      label="Precisa de troco para quanto?"
                      placeholder="0,00"
                      value={formatCurrencyInput(checkout.changeFor)}
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        e.stopPropagation();
                        const parsed = parseCurrencyInput(e.target.value);
                        setField({ changeFor: parsed === '' ? '' : parsed });
                      }}
                      autoComplete="off"
                      InputProps={{
                        startAdornment: <InputAdornment position="start">R$</InputAdornment>,
                      }}
                      inputProps={{
                        inputMode: 'numeric',
                        'aria-label': 'Precisa de troco para quanto?',
                      }}
                      helperText={`Total ${formatCurrency(total)}`}
                    />
                  ) : null}
                </Box>
              );
            })}
          </RadioGroup>
        </section>
      ) : null}
    </Box>
  );
}

export { PREPAY_NO_ONLINE_MSG };
