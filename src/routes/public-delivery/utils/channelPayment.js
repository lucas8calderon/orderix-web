const isPickup = (fulfillment) => String(fulfillment || '').toUpperCase() === 'PICKUP';

function flag(value, fallback) {
  if (value == null) return fallback;
  return value !== false;
}

export function channelPaymentOptions(catalog, fulfillment) {
  const pickup = isPickup(fulfillment);
  const legacyPayOn = catalog?.acceptPaymentOnDelivery !== false;
  const payOnFulfillment = pickup
    ? flag(catalog?.acceptPayOnPickup, legacyPayOn)
    : flag(catalog?.acceptPayOnDelivery, legacyPayOn);
  const prepaid = pickup
    ? flag(catalog?.acceptPrepaidPickup, true)
    : flag(catalog?.acceptPrepaidDelivery, true);
  const onlinePix = Boolean(catalog?.onlinePixEnabled);
  const onlineCard = Boolean(catalog?.onlineCardEnabled);
  const manualPix = Boolean(catalog?.manualPixEnabled);
  return {
    pickup,
    payOnFulfillment,
    prepaid,
    onlinePix,
    onlineCard,
    manualPix,
    showPayOnFulfillment: payOnFulfillment,
    showOnline: prepaid && (onlinePix || onlineCard) && !manualPix,
  };
}

export function defaultCheckoutPayment(catalog, fulfillment) {
  const options = channelPaymentOptions(catalog, fulfillment);
  if (options.manualPix) {
    return { onlinePayment: false, manualPix: true, paymentMethod: 'PIX', needsChange: false };
  }
  if (options.showOnline && options.onlinePix) {
    return { onlinePayment: true, manualPix: false, paymentMethod: 'PIX', needsChange: false };
  }
  if (options.showOnline && options.onlineCard) {
    return { onlinePayment: true, manualPix: false, paymentMethod: 'CREDIT', needsChange: false };
  }
  return { onlinePayment: false, manualPix: false, paymentMethod: 'PIX', needsChange: false };
}

export function checkoutPaymentStillValid(catalog, fulfillment, checkout) {
  const options = channelPaymentOptions(catalog, fulfillment);
  if (options.manualPix && checkout?.manualPix == null && !checkout?.onlinePayment) {
    return false;
  }
  if (checkout?.manualPix) return options.manualPix;
  if (checkout?.onlinePayment) {
    if (options.manualPix) return false;
    if (checkout.paymentMethod === 'PIX') return options.showOnline && options.onlinePix;
    if (checkout.paymentMethod === 'CREDIT') return options.showOnline && options.onlineCard;
    return false;
  }
  return options.showPayOnFulfillment;
}
