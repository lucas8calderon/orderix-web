/** Dinheiro pago na entrega ou na retirada. Pix, cartão e pagamento online não pedem troco. */
export function isCashOnFulfillment(checkout) {
  if (!checkout || checkout.onlinePayment || checkout.manualPix) return false;
  return String(checkout.paymentMethod || '').trim().toUpperCase() === 'CASH';
}

/** Vazio ou zero não é anotação. Um valor positivo é o quanto o cliente vai entregar. */
function positiveChange(raw) {
  if (raw === '' || raw == null) return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

export function deliveryChangeForPayload(checkout) {
  if (!isCashOnFulfillment(checkout)) return null;
  return positiveChange(checkout.changeFor);
}

export function deliveryChangeForError(checkout, total) {
  const value = deliveryChangeForPayload(checkout);
  if (value == null) return '';
  if (!(value > Number(total))) return 'O troco precisa ser maior que o total.';
  return '';
}
