import axios from 'axios';
import { API_BASE_URL, SETTINGS_SAVE_TIMEOUT_MS } from './apiConfig';
import { CLEARED_STORE_PHONE, formatStoreWhatsAppInput, normalizeStoreWhatsApp } from '../utils/phoneInput';
import { deliveryEstimateForSave } from '../routes/public-delivery/utils/deliveryEstimate';

export {
  deliveryEstimateForSave,
  formatDeliveryEstimateLabel,
  formatStoreEstimateSummary,
  readDeliveryEstimateRange,
} from '../routes/public-delivery/utils/deliveryEstimate';

const SETTINGS_URL = `${API_BASE_URL}/stores/me/delivery`;

export function getDeliverySettings() {
  return axios.get(SETTINGS_URL, { timeout: 60000 });
}

export function updateDeliverySettings(payload) {
  return axios.put(SETTINGS_URL, payload, { timeout: SETTINGS_SAVE_TIMEOUT_MS });
}

export function getDeliveryCatalog(slug) {
  return axios.get(`${API_BASE_URL}/api/public/delivery/${encodeURIComponent(slug)}`);
}

export function createDeliveryOrder(slug, payload, idempotencyKey) {
  return axios.post(
    `${API_BASE_URL}/api/public/delivery/${encodeURIComponent(slug)}/orders`,
    payload,
    { headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {} }
  );
}

export function getDeliveryOrder(publicToken) {
  return axios.get(`${API_BASE_URL}/api/public/delivery/orders/${encodeURIComponent(publicToken)}`);
}

export function buildDeliveryUrl(slug, origin = typeof window !== 'undefined' ? window.location.origin : '') {
  if (!slug) return '';
  const base = (origin || '').replace(/\/$/, '');
  return `${base}/delivery/${encodeURIComponent(slug)}`;
}

function flagOr(value, fallback) {
  if (value == null) return fallback;
  return Boolean(value);
}

function paymentOptionsFromApi(data = {}) {
  const legacyPayOn = data.acceptPaymentOnDelivery == null
    ? true
    : Boolean(data.acceptPaymentOnDelivery);
  const acceptPayOnDelivery = flagOr(data.acceptPayOnDelivery, legacyPayOn);
  const acceptPayOnPickup = flagOr(data.acceptPayOnPickup, legacyPayOn);
  const acceptPrepaidDelivery = flagOr(data.acceptPrepaidDelivery, true);
  const acceptPrepaidPickup = flagOr(data.acceptPrepaidPickup, true);
  return {
    acceptPayOnDelivery,
    acceptPrepaidDelivery,
    acceptPayOnPickup,
    acceptPrepaidPickup,
    acceptPaymentOnDelivery: acceptPayOnDelivery || acceptPayOnPickup,
  };
}

function estimateFieldsFromApi(data = {}) {
  const blank = (value) => value == null || String(value).trim() === '';
  const legacy = blank(data.estimatedMinutes) ? '' : data.estimatedMinutes;
  const min = blank(data.estimatedMinutesMin) ? legacy : data.estimatedMinutesMin;
  const max = blank(data.estimatedMinutesMax) ? min : data.estimatedMinutesMax;
  return {
    deliveryEstimatedMinutes: min,
    deliveryEstimatedMinutesMin: min,
    deliveryEstimatedMinutesMax: max,
    slaMonitoringEnabled: data.slaMonitoringEnabled !== false,
    slaBorderEnabled: data.slaBorderEnabled !== false,
    slaSoundEnabled: data.slaSoundEnabled === true,
    slaPrioritizeEnabled: data.slaPrioritizeEnabled === true,
    slaOverdueAnimationEnabled: data.slaOverdueAnimationEnabled === true,
  };
}

export function toDeliverySettingsUi(data = {}) {
  return {
    deliveryEnabled: Boolean(data.enabled),
    offersDelivery: data.offersDelivery == null ? true : Boolean(data.offersDelivery),
    offersPickup: data.offersPickup == null ? true : Boolean(data.offersPickup),
    ...paymentOptionsFromApi(data),
    deliveryFee: Number(data.deliveryFee || 0),
    deliveryFeeMode: data.feeMode || 'PER_NEIGHBORHOOD',
    deliveryAllNeighborhoodsFee: Number(data.allNeighborhoodsFee || 0),
    storePhone: formatStoreWhatsAppInput(data.phone),
    ...estimateFieldsFromApi(data),
    deliveryMinOrder: Number(data.minOrder || 0),
    deliveryFreeFromEnabled: data.freeFromEnabled === true,
    deliveryFreeFromAmount: Number(data.freeFromAmount || 0),
    slug: data.slug || '',
    storeName: data.storeName || '',
    storeAddress: data.address || '',
    deliveryPublicPath: data.publicPath || '',
    deliveryLogoUrl: data.logoUrl || '',
    deliveryCoverUrl: data.coverUrl || '',
    deliveryPricingMethod: data.pricingMethod || 'NEIGHBORHOOD',
    deliveryMaxDistanceKm: data.maxDistanceKm ?? '',
    deliveryPricePerKm: data.pricePerKm ?? '',
    deliveryMinimumFee: data.minimumDeliveryFee ?? '',
    deliveryRoundingMode: data.roundingMode || 'PROPORTIONAL',
    originPostalCode: data.originPostalCode || '',
    originStreet: data.originStreet || '',
    originNumber: data.originNumber || '',
    originComplement: data.originComplement || '',
    originNeighborhood: data.originNeighborhood || '',
    originCity: data.originCity || '',
    originState: data.originState || '',
    originValidated: Boolean(data.originValidated),
  };
}

export function quoteDeliveryDistance(slug, payload, signal) {
  return axios.post(
    `${API_BASE_URL}/api/public/delivery/${encodeURIComponent(slug)}/quote`,
    payload,
    { signal, timeout: 20000 }
  );
}

export function simulateDeliveryDistance(payload) {
  return axios.post(`${API_BASE_URL}/stores/me/delivery/distance/simulate`, payload, { timeout: 20000 });
}

/** Marca remoção explícita. Campo vazio no estado não apaga o que já está no servidor. */
export const CLEARED_BRANDING_IMAGE = '__cleared_branding__';

export function isBrandingImage(value) {
  const trimmed = String(value || '').trim();
  return Boolean(trimmed) && trimmed !== CLEARED_BRANDING_IMAGE;
}

function brandingField(value) {
  if (value === CLEARED_BRANDING_IMAGE) return '';
  const trimmed = String(value || '').trim();
  return trimmed || null;
}

/**
 * Logo/banner iguais aos que já estão no servidor não entram no PUT.
 * String vazia vira null (mantém). A marca de remoção continua apagando.
 */
export function brandingValueForSave(current, saved) {
  if (current === CLEARED_BRANDING_IMAGE) return CLEARED_BRANDING_IMAGE;
  const next = String(current ?? '').trim();
  const previous = String(saved ?? '').trim();
  if (next === previous) return '';
  return current;
}

export function toDeliverySettingsPayload(ui = {}) {
  const eta = deliveryEstimateForSave(ui);
  if (eta.error) {
    throw new Error(eta.error);
  }
  // Sem o campo na tela, o backend mantém a regra atual.
  const freeFrom = {};
  if (ui.deliveryFreeFromEnabled != null) {
    freeFrom.freeFromEnabled = ui.deliveryFreeFromEnabled === true;
    freeFrom.freeFromAmount = Number(ui.deliveryFreeFromAmount || 0);
    if (freeFrom.freeFromEnabled && !(freeFrom.freeFromAmount > 0)) {
      throw new Error('Informe um valor maior que zero para o frete grátis.');
    }
  }
  const address = (ui.storeAddress || '').trim();
  const offersDelivery = ui.offersDelivery == null ? true : Boolean(ui.offersDelivery);
  const offersPickup = ui.offersPickup == null ? true : Boolean(ui.offersPickup);
  const acceptPayOnDelivery = ui.acceptPayOnDelivery == null ? true : Boolean(ui.acceptPayOnDelivery);
  const acceptPrepaidDelivery = ui.acceptPrepaidDelivery == null ? true : Boolean(ui.acceptPrepaidDelivery);
  const acceptPayOnPickup = ui.acceptPayOnPickup == null ? true : Boolean(ui.acceptPayOnPickup);
  const acceptPrepaidPickup = ui.acceptPrepaidPickup == null ? true : Boolean(ui.acceptPrepaidPickup);
  const payload = {
    enabled: Boolean(ui.deliveryEnabled),
    offersDelivery,
    offersPickup,
    acceptPayOnDelivery,
    acceptPrepaidDelivery,
    acceptPayOnPickup,
    acceptPrepaidPickup,
    acceptPaymentOnDelivery: acceptPayOnDelivery || acceptPayOnPickup,
    deliveryFee: Number(ui.deliveryFee || 0),
    feeMode: ui.deliveryFeeMode || 'PER_NEIGHBORHOOD',
    allNeighborhoodsFee: Number(ui.deliveryAllNeighborhoodsFee || 0),
    minOrder: Number(ui.deliveryMinOrder || 0),
    ...freeFrom,
    estimatedMinutes: eta.estimatedMinutes ?? null,
    estimatedMinutesMin: eta.estimatedMinutesMin ?? null,
    estimatedMinutesMax: eta.estimatedMinutesMax ?? null,
    slaMonitoringEnabled: ui.slaMonitoringEnabled !== false,
    slaBorderEnabled: ui.slaBorderEnabled !== false,
    slaSoundEnabled: ui.slaSoundEnabled === true,
    slaPrioritizeEnabled: ui.slaPrioritizeEnabled === true,
    slaOverdueAnimationEnabled: ui.slaOverdueAnimationEnabled === true,
    address: address || null,
    logoUrl: brandingField(ui.deliveryLogoUrl),
    coverUrl: brandingField(ui.deliveryCoverUrl),
  };
  if (ui.storePhone === CLEARED_STORE_PHONE) {
    payload.phone = '';
  } else {
    const phone = normalizeStoreWhatsApp(ui.storePhone);
    if (phone) payload.phone = phone;
  }
  if (ui.deliveryPricingMethod) {
    payload.pricingMethod = ui.deliveryPricingMethod;
    payload.roundingMode = ui.deliveryRoundingMode || 'PROPORTIONAL';
    payload.maxDistanceKm = ui.deliveryMaxDistanceKm === '' || ui.deliveryMaxDistanceKm == null
      ? null
      : Number(ui.deliveryMaxDistanceKm);
    payload.pricePerKm = ui.deliveryPricePerKm === '' || ui.deliveryPricePerKm == null
      ? null
      : Number(ui.deliveryPricePerKm);
    if (ui.deliveryMinimumFee === '' || ui.deliveryMinimumFee == null) {
      payload.clearMinimumDeliveryFee = true;
    } else {
      payload.minimumDeliveryFee = Number(ui.deliveryMinimumFee);
    }
    payload.originPostalCode = ui.originPostalCode || '';
    payload.originStreet = ui.originStreet || '';
    payload.originNumber = ui.originNumber || '';
    payload.originComplement = ui.originComplement || '';
    payload.originNeighborhood = ui.originNeighborhood || '';
    payload.originCity = ui.originCity || '';
    payload.originState = ui.originState || '';
  }
  return payload;
}
