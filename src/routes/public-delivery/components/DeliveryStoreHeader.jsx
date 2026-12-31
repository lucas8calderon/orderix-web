import { useState } from 'react';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import { formatCurrency } from '../../../services/accessControl';
import { formatDeliveryEstimateLabel } from '../utils/deliveryEstimate';
import { formatTodayHours } from '../../../services/storeHoursService';
import { resolveDeliveryImage, storeInitials } from '../utils/resolveDeliveryImage';
import { offersDelivery, offersPickup } from '../utils/fulfillmentModes';
import { allNeighborhoodsFee, servesAllNeighborhoods } from '../utils/neighborhoodPlace';
import { storeTypeLabel } from '../utils/catalogHighlights';

export default function DeliveryStoreHeader({
  catalog,
  fulfillmentModes = ['DELIVERY', 'PICKUP'],
  accountSlot,
  account = null,
}) {
  const [addressOpen, setAddressOpen] = useState(false);
  if (!catalog) return null;

  const coverSrc = catalog.coverImage || catalog.coverUrl || catalog.bannerImage;
  const logoSrc = catalog.logoUrl || catalog.logo || catalog.storeLogo;
  const hasAddress = Boolean(catalog.storeAddress && String(catalog.storeAddress).trim());
  const open = Boolean(catalog.open);
  const typeLabel = storeTypeLabel(catalog);
  const openArea = servesAllNeighborhoods(catalog);
  const fee = openArea ? allNeighborhoodsFee(catalog) : Number(catalog.deliveryFee || 0);
  const distancePricing = catalog.pricingMethod === 'BY_RADIUS' || catalog.ifoodFreight === true;
  const showFee = offersDelivery(fulfillmentModes)
    && !distancePricing
    && !catalog.usesNeighborhoodPricing
    && (openArea || fee > 0);
  const freeOpenArea = openArea && fee === 0;
  const freeFrom = offersDelivery(fulfillmentModes) && !freeOpenArea ? Number(catalog.freeDeliveryFrom || 0) : 0;
  const accountNode = accountSlot || account;
  const addressHint = hasAddress
    ? (offersPickup(fulfillmentModes) && !offersDelivery(fulfillmentModes) ? 'Retirada' : 'Endereço')
    : '';
  const todayHours = formatTodayHours(catalog.schedule, new Date(), catalog.timezone);
  // Loja só de encomendas não tem previsão em minutos: quem manda é a data escolhida.
  const estimateLabel = catalog.scheduling?.mode === 'SCHEDULED_ONLY' ? '' : formatDeliveryEstimateLabel(catalog);

  return (
    <header className="delivery-store-header">
      <div
        className={`delivery-store-cover${coverSrc ? '' : ' is-fallback'}`}
        style={coverSrc ? { backgroundImage: `url(${resolveDeliveryImage(coverSrc)})` } : undefined}
        aria-hidden="true"
      />
      {accountNode ? <div className="delivery-store-toolbar">{accountNode}</div> : null}

      <div className="delivery-store-header-inner">
        <div className="delivery-store-identity">
          <div className="delivery-store-logo" aria-hidden={!logoSrc}>
            {logoSrc ? (
              <img src={resolveDeliveryImage(logoSrc)} alt="" loading="lazy" />
            ) : (
              <span>{storeInitials(catalog.storeName)}</span>
            )}
          </div>
          <div className="delivery-store-brand-text">
            <h1 className="delivery-store-title">{catalog.storeName}</h1>
            <div className="delivery-store-meta-line">
              {typeLabel ? <span className="delivery-store-type">{typeLabel}</span> : null}
              <span
                className={`delivery-store-status ${open ? 'is-open' : 'is-closed'}`}
                data-testid="delivery-open-badge"
              >
                <span className="delivery-store-status-dot" aria-hidden="true" />
                {open ? 'Aberto agora' : 'Fechado'}
              </span>
            </div>
          </div>
        </div>

        <div className="delivery-store-info" role="region" aria-label="Informações da loja">
          {freeFrom > 0 ? (
            <span className="delivery-store-info-item" data-testid="delivery-free-from">
              <LocalShippingOutlinedIcon fontSize="inherit" />
              <span><strong>Frete grátis</strong>a partir de {formatCurrency(freeFrom)}</span>
            </span>
          ) : null}
          {hasAddress ? (
            <button
              type="button"
              className="delivery-store-info-item delivery-store-address-btn"
              onClick={() => setAddressOpen((prev) => !prev)}
              aria-expanded={addressOpen}
              aria-label={addressOpen ? 'Ocultar endereço' : 'Ver endereço'}
            >
              <PlaceOutlinedIcon fontSize="inherit" />
              <span>
                <strong>{addressHint}</strong>
                {addressOpen ? catalog.storeAddress : String(catalog.storeAddress).split(',')[0]}
              </span>
            </button>
          ) : null}
          {todayHours ? (
            <span className="delivery-store-info-item delivery-store-hours" data-testid="delivery-today-hours">
              <CalendarTodayOutlinedIcon fontSize="inherit" />
              <span>
                <strong>{todayHours.label}</strong>
                {todayHours.value}
              </span>
            </span>
          ) : null}
          {estimateLabel ? (
            <span className="delivery-store-info-item" data-testid="delivery-estimate">
              <AccessTimeIcon fontSize="inherit" />
              <span>{estimateLabel}</span>
            </span>
          ) : null}
          {distancePricing && offersDelivery(fulfillmentModes) ? (
            <span className="delivery-store-info-item">
              <LocalShippingOutlinedIcon fontSize="inherit" />
              <span><strong>Taxa</strong>por distância</span>
            </span>
          ) : null}
          {showFee ? (
            <span className="delivery-store-info-item">
              <LocalShippingOutlinedIcon fontSize="inherit" />
              <span>
                <strong>{freeOpenArea ? 'Entrega' : 'Taxa'}</strong>
                {freeOpenArea ? 'Grátis' : formatCurrency(fee)}
              </span>
            </span>
          ) : null}
        </div>
      </div>
    </header>
  );
}
