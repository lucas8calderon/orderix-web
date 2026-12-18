import { Alert, Box, Collapse, InputAdornment, TextField, Typography } from '@mui/material';
import CreditCardOutlinedIcon from '@mui/icons-material/CreditCardOutlined';
import DeliveryDiningOutlinedIcon from '@mui/icons-material/DeliveryDiningOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import PhoneIphoneOutlinedIcon from '@mui/icons-material/PhoneIphoneOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import { formatCurrency } from '../../../services/accessControl';
import { formatCurrencyInput, parseCurrencyInput } from '../../../utils/currencyInput';
import { INFINITEPAY_ADDRESS_NOTICE } from '../infinitePayAddressNotice';
import './DeliveryPaymentGroups.css';

// Formas presenciais aceitas pelo backend (ON_DELIVERY_METHODS). Não há configuração por forma:
// a loja liga ou desliga o grupo inteiro (acceptPayOnDelivery / acceptPayOnPickup).
const ON_DELIVERY_OPTIONS = [
  { id: 'CASH', label: 'Dinheiro' },
  { id: 'PIX', label: 'Pix' },
  { id: 'CREDIT', label: 'Crédito' },
  { id: 'DEBIT', label: 'Débito' },
];

const ON_SPOT_COPY = {
  PICKUP: {
    title: 'Pagar na retirada',
    hint: 'Pague diretamente no estabelecimento.',
    descriptions: {
      CASH: 'Em espécie',
      PIX: 'No balcão',
      CREDIT: 'Na maquininha ao retirar',
      DEBIT: 'Na maquininha ao retirar',
    },
  },
  DELIVERY: {
    title: 'Pagar na entrega',
    hint: 'Pague quando receber seu pedido.',
    descriptions: {
      CASH: 'Em espécie',
      PIX: 'No momento da entrega',
      CREDIT: 'Na maquininha na entrega',
      DEBIT: 'Na maquininha na entrega',
    },
  },
};

const PREPAY_NO_ONLINE_MSG =
  'Esta loja exige pagamento antecipado e nenhum meio online (Pix ou cartão) está disponível no momento.';

export function cardOnlineLabel() {
  return 'Cartão de crédito';
}

/**
 * Arranjo dos cards pela quantidade de opções realmente disponíveis:
 * 1 → largura total; 2 → lado a lado; 3 → lista compacta; 4 ou mais → grade 2 × 2.
 */
export function paymentOptionsLayout(count) {
  if (count <= 1) return 'single';
  if (count === 3) return 'list';
  return 'grid';
}

function PixGlyph(props) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true" focusable="false" {...props}>
      <rect x="5" y="5" width="14" height="14" rx="3.2" transform="rotate(45 12 12)" />
      <rect x="9.6" y="9.6" width="4.8" height="4.8" rx="1" transform="rotate(45 12 12)" fill="#fff" />
    </svg>
  );
}

const ICONS = {
  PIX: { Icon: PixGlyph, tone: 'pix' },
  PIX_ONLINE: { Icon: PixGlyph, tone: 'pix' },
  MANUAL_PIX: { Icon: PixGlyph, tone: 'pix' },
  CARD_ONLINE: { Icon: CreditCardOutlinedIcon, tone: 'credit' },
  CASH: { Icon: PaymentsOutlinedIcon, tone: 'cash' },
  CREDIT: { Icon: CreditCardOutlinedIcon, tone: 'credit' },
  DEBIT: { Icon: CreditCardOutlinedIcon, tone: 'debit' },
};

function PaymentOptionCard({ value, label, description, accessibleName, checked, onSelect, disabled = false }) {
  const { Icon, tone } = ICONS[value] || ICONS.CASH;
  const descriptionId = `pay-option-${value}-desc`;
  return (
    <label className={`delivery-pay-card${checked ? ' is-checked' : ''}`}>
      <input
        type="radio"
        className="delivery-pay-card__input"
        name="delivery-payment-method"
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onSelect(value)}
        aria-label={accessibleName || label}
        aria-describedby={description ? descriptionId : undefined}
      />
      <span className={`delivery-pay-card__icon is-${tone}`} aria-hidden="true">
        <Icon fontSize="inherit" />
      </span>
      <span className="delivery-pay-card__text">
        <span className="delivery-pay-card__label">{label}</span>
        {description ? (
          <span className="delivery-pay-card__desc" id={descriptionId}>{description}</span>
        ) : null}
      </span>
      <span className="delivery-pay-card__check" aria-hidden="true" />
    </label>
  );
}

function SectionHeader({ id, icon: SectionIcon, title, hint }) {
  return (
    <div className="delivery-payment-group-head">
      <span className="delivery-payment-group-head__icon" aria-hidden="true">
        <SectionIcon fontSize="inherit" />
      </span>
      <span className="delivery-payment-group-head__text">
        <Typography id={id} className="delivery-payment-group-title" component="h3">
          {title}
        </Typography>
        {hint ? (
          <Typography className="delivery-payment-group-hint" component="p">
            {hint}
          </Typography>
        ) : null}
      </span>
    </div>
  );
}

function OptionsGrid({ count, labelledBy, children }) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className={`delivery-pay-grid is-${paymentOptionsLayout(count)}`}
    >
      {children}
    </div>
  );
}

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
  onSpotOptions = ON_DELIVERY_OPTIONS,
}) {
  const manualSelected = Boolean(manualPixEnabled && checkout.manualPix && !checkout.onlinePayment);
  const onlinePix = Boolean(!manualPixEnabled && onlinePixEnabled && checkout.onlinePayment && checkout.paymentMethod === 'PIX');
  const onlineCard = Boolean(!manualPixEnabled && onlineCardEnabled && checkout.onlinePayment && checkout.paymentMethod === 'CREDIT');
  const onlineSelected = onlinePix || onlineCard;
  const setField = (patch) => onChange((prev) => ({ ...prev, ...patch }));
  const showOnline = Boolean(!manualPixEnabled && acceptPrepaid && (onlinePixEnabled || onlineCardEnabled));
  const showManualPix = Boolean(manualPixEnabled);
  const spotOptions = Array.isArray(onSpotOptions) ? onSpotOptions : ON_DELIVERY_OPTIONS;
  const showOnFulfillment = acceptPayOnFulfillment !== false && spotOptions.length > 0;
  const copy = fulfillment === 'PICKUP' ? ON_SPOT_COPY.PICKUP : ON_SPOT_COPY.DELIVERY;
  const blocked = !showOnFulfillment && !showOnline && !showManualPix;
  const blockedMessage = acceptPrepaid
    ? PREPAY_NO_ONLINE_MSG
    : 'Este canal não tem uma forma de pagamento disponível.';
  const infinitePayCheckout = String(onlinePaymentProvider || '').toUpperCase() === 'INFINITEPAY' && showOnline;
  const prepaidShown = showOnline || showManualPix;
  const spotValue = onlineSelected || manualSelected ? '' : checkout.paymentMethod;
  const cashSelected = !onlineSelected && !manualSelected && !checkout.onlinePayment && checkout.paymentMethod === 'CASH';

  // Mesmos patches de estado de antes: só a apresentação mudou.
  const selectOnline = (value) => {
    if (value === 'CARD_ONLINE') {
      setField({ onlinePayment: true, manualPix: false, paymentMethod: 'CREDIT', changeFor: '' });
      return;
    }
    setField({ onlinePayment: true, manualPix: false, paymentMethod: 'PIX', changeFor: '' });
  };
  const selectManualPix = () => setField({ onlinePayment: false, manualPix: true, paymentMethod: 'PIX', changeFor: '' });
  const selectOnSpot = (value) => setField({
    onlinePayment: false,
    manualPix: false,
    paymentMethod: value,
    ...(value === 'CASH' ? {} : { changeFor: '' }),
  });

  const onlineCards = [
    onlinePixEnabled ? { value: 'PIX_ONLINE', label: 'Pix', description: 'Aprovação na hora', name: 'Pix online', checked: onlinePix } : null,
    onlineCardEnabled ? { value: 'CARD_ONLINE', label: cardOnlineLabel(onlinePaymentProvider), description: 'Pagamento online', name: 'Cartão de crédito online', checked: onlineCard } : null,
  ].filter(Boolean);

  return (
    <Box className="delivery-payment-groups" component="section" aria-labelledby="delivery-payment-heading">
      <div className="delivery-payment-heading">
        <Typography id="delivery-payment-heading" component="h2" className="delivery-payment-heading__title">
          Forma de pagamento
        </Typography>
        {showOnline ? (
          <span className="delivery-payment-secure">
            <VerifiedUserOutlinedIcon fontSize="inherit" aria-hidden="true" />
            Pagamento seguro
          </span>
        ) : null}
      </div>

      {infinitePayCheckout ? (
        <Alert severity="info" className="delivery-payment-infinitepay-notice">
          {INFINITEPAY_ADDRESS_NOTICE}
        </Alert>
      ) : null}
      {blocked ? (
        <Typography variant="body2" color="error" role="alert">
          {blockedMessage}
        </Typography>
      ) : null}

      {showManualPix ? (
        <section className="delivery-payment-group" aria-labelledby="pay-manual-pix-title">
          <SectionHeader
            id="pay-manual-pix-title"
            icon={PhoneIphoneOutlinedIcon}
            title="Pagar agora"
            hint="Pague diretamente pelo aplicativo do seu banco."
          />
          <OptionsGrid count={1} labelledBy="pay-manual-pix-title">
            <PaymentOptionCard
              value="MANUAL_PIX"
              label="Pix"
              description="Pelo app do seu banco"
              accessibleName="Pix pelo app do banco"
              checked={manualSelected}
              onSelect={selectManualPix}
            />
          </OptionsGrid>
          <Typography className="delivery-payment-group-note" component="p">
            Pagamento sujeito à confirmação pelo estabelecimento.
          </Typography>
        </section>
      ) : null}

      {showOnline ? (
        <section className="delivery-payment-group" aria-labelledby="pay-online-title">
          <SectionHeader
            id="pay-online-title"
            icon={PhoneIphoneOutlinedIcon}
            title="Pagar online"
            hint="Pague agora com aprovação rápida."
          />
          <OptionsGrid count={onlineCards.length} labelledBy="pay-online-title">
            {onlineCards.map((card) => (
              <PaymentOptionCard
                key={card.value}
                value={card.value}
                label={card.label}
                description={card.description}
                accessibleName={card.name}
                checked={card.checked}
                onSelect={selectOnline}
              />
            ))}
          </OptionsGrid>
        </section>
      ) : null}

      {prepaidShown && showOnFulfillment ? (
        <div className="delivery-payment-divider" role="separator" aria-label="ou">
          <span>ou</span>
        </div>
      ) : null}

      {showOnFulfillment ? (
        <section className="delivery-payment-group" aria-labelledby="pay-on-delivery-title">
          <SectionHeader
            id="pay-on-delivery-title"
            icon={fulfillment === 'PICKUP' ? StorefrontOutlinedIcon : DeliveryDiningOutlinedIcon}
            title={copy.title}
            hint={copy.hint}
          />
          <OptionsGrid count={spotOptions.length} labelledBy="pay-on-delivery-title">
            {spotOptions.map((option) => (
              <PaymentOptionCard
                key={option.id}
                value={option.id}
                label={option.label}
                description={copy.descriptions[option.id]}
                checked={spotValue === option.id}
                onSelect={selectOnSpot}
              />
            ))}
          </OptionsGrid>
          <Collapse in={cashSelected} timeout={180} unmountOnExit>
            <TextField
              className="delivery-pay-change"
              fullWidth
              size="small"
              label="Precisa de troco para quanto?"
              placeholder="Ex.: 50,00"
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
          </Collapse>
        </section>
      ) : null}
    </Box>
  );
}

export { PREPAY_NO_ONLINE_MSG, ON_DELIVERY_OPTIONS };
