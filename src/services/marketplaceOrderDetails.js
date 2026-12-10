// Dados do pedido de marketplace que a homologação do iFood exige mostrar à loja: bandeira, troco,
// cupom e quem paga, código de coleta, CPF/CNPJ na nota e endereço da entrega própria.
// Aceita o pedido do painel Connect (cardBrand…) e o do KDS/impressão (externalCardBrand…).

function text(value) {
  const result = String(value ?? '').trim();
  return result;
}

function amount(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function brl(value) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/ /g, ' ');
}

const BRANDS = {
  VISA: 'Visa',
  MASTERCARD: 'Mastercard',
  MASTER: 'Mastercard',
  ELO: 'Elo',
  AMEX: 'Amex',
  AMERICAN_EXPRESS: 'Amex',
  HIPERCARD: 'Hipercard',
  DINERS: 'Diners',
};

export function cardBrandLabel(brand) {
  const raw = text(brand);
  if (!raw) return '';
  const known = BRANDS[raw.toUpperCase().replace(/\s+/g, '_')];
  if (known) return known;
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}

export function formatDocument(value) {
  const digits = text(value).replace(/\D/g, '');
  if (digits.length === 11) return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (digits.length === 14) return digits.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  return text(value);
}

/** Entrega feita por entregador da plataforma: o papel vai com ele, sem CPF nem endereço. */
export function deliveredByPlatform(order) {
  if (order?.deliveryMode === 'PLATFORM') return true;
  const by = text(order?.externalDeliveredBy).toUpperCase();
  return Boolean(by) && by !== 'MERCHANT';
}

/**
 * Linhas {key, label, value}. Com `forCourierPaper`, o CPF/CNPJ e o endereço ficam de fora quando
 * quem entrega é a plataforma (regra do iFood para documento que acompanha o entregador parceiro).
 */
export function marketplaceDetailLines(order, { forCourierPaper = false } = {}) {
  if (!order) return [];
  const lines = [];
  const brand = cardBrandLabel(order.cardBrand ?? order.externalCardBrand);
  if (brand) lines.push({ key: 'cardBrand', label: 'Bandeira', value: brand });

  const changeFor = amount(order.changeFor ?? order.externalChangeFor);
  if (changeFor && changeFor > 0) {
    const total = amount(order.total ?? order.totalAmount);
    const back = total !== null && changeFor > total ? ` (devolver ${brl(changeFor - total)})` : '';
    lines.push({ key: 'changeFor', label: 'Troco para', value: `${brl(changeFor)}${back}` });
  }

  const benefits = text(order.benefits ?? order.externalBenefits);
  if (benefits) lines.push({ key: 'benefits', label: 'Cupom', value: benefits });

  const pickupCode = text(order.pickupCode ?? order.externalPickupCode);
  if (pickupCode) lines.push({ key: 'pickupCode', label: 'Código de coleta', value: pickupCode });

  const hidePersonal = forCourierPaper && deliveredByPlatform(order);
  const document = text(order.customerDocument ?? order.externalCustomerDocument);
  if (document && !hidePersonal) {
    lines.push({ key: 'customerDocument', label: 'CPF/CNPJ na nota', value: formatDocument(document) });
  }
  const address = text(order.deliveryAddress ?? order.externalDeliveryAddress);
  if (address && !hidePersonal) lines.push({ key: 'deliveryAddress', label: 'Endereço', value: address });
  return lines;
}
