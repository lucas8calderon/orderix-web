import { parseApiDateTime } from '../services/apiDateTime';
import { deliveryForecastText, receiptClockParts } from './deliveryForecast';
import { orderSchedule } from '../services/orderSchedule';
import { getCurrentUser } from '../services/session';
import { formatCurrency } from '../services/accessControl';
import { orderNumberLabel } from '../services/salesChannel';
import { isFood99Order } from '../services/food99Connect';
import { isIfoodOrder } from '../services/ifoodConnect';
import { isKeetaOrder } from '../services/keetaConnect';
import { marketplaceDetailLines } from '../services/marketplaceOrderDetails';
import { productLineTotal, resolveMandatorySelections } from '../routes/dashboard/atendimento/utils/accountTotals';
import { apiErrorMessage, ensureDeliveryReceiptRoute } from '../services/deliveryRouteApi';
import { ensureDeliveryRunLink, isSafeDeliveryRunUrl, regenerateDeliveryRunLink } from '../services/deliveryRunApi';
import { desktopSilentPrint, getDesktop, isDesktop } from '../desktop/desktopBridge';

export const PRINT_VERSION = 'usb-browser-80mm-v1';

/** Bobina de 80 mm (KP-IM609). É o padrão: quem já imprime não muda até escolher a outra. */
export const THERMAL_PAPER_80 = '80';
/** Bobina de 58 mm da impressora portátil (DI VIDA, USB ou Bluetooth). A página continua 58 mm; o miolo cabe na faixa que o mecanismo imprime. */
export const THERMAL_PAPER_58 = '58';
/**
 * A bobina mede 58 mm, mas a cabeça costuma imprimir só ~48 mm e come a direita.
 * 12 mm à direita deixam o texto em ~44 mm, dentro dessa faixa. A página não vira 48 mm.
 */
const NARROW_PADDING = '1.5mm 12mm 1.5mm 2mm';
const PAPER_STORAGE_KEY = 'weper.thermal.paper';

export function readThermalPaper() {
  try {
    return window.localStorage.getItem(PAPER_STORAGE_KEY) === THERMAL_PAPER_58
      ? THERMAL_PAPER_58
      : THERMAL_PAPER_80;
  } catch {
    return THERMAL_PAPER_80;
  }
}

export function writeThermalPaper(value) {
  const paper = value === THERMAL_PAPER_58 ? THERMAL_PAPER_58 : THERMAL_PAPER_80;
  try { window.localStorage.setItem(PAPER_STORAGE_KEY, paper); } catch { /* a tela ainda usa o valor devolvido */ }
  return paper;
}

/** `58`/`80` explícitos vencem o que está gravado. Vazio ou desconhecido lê este navegador. */
export function resolveThermalPaper(value) {
  if (value === THERMAL_PAPER_58 || value === '58mm') return THERMAL_PAPER_58;
  if (value === THERMAL_PAPER_80 || value === '80mm') return THERMAL_PAPER_80;
  return readThermalPaper();
}

export function thermalPageWidth(paper) {
  return resolveThermalPaper(paper) === THERMAL_PAPER_58 ? '58mm' : '80mm';
}

export function thermalEnabled(user = getCurrentUser(), scope = process.env.REACT_APP_THERMAL_PRINT_SCOPE || '') {
  const id = user?.storeId;
  if (id == null || id === '') return false;
  // Na Weper Desktop a impressão é nativa: vale para toda loja, sem depender da lista do build web.
  if (isDesktop()) return true;
  const normalized = String(scope ?? '').trim();
  if (!normalized) return false;
  if (normalized.toLowerCase() === 'all') return true;
  return normalized.split(',').map((item) => item.trim()).filter(Boolean).includes(String(id));
}

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const text = value => String(value ?? '').trim();
const money = value => formatCurrency(value);

function filled(value) {
  const normalized = text(value);
  if (!normalized || normalized === '-' || normalized === '—' || normalized === '–') return '';
  return normalized;
}

function formatQty(value) {
  const number = Number(value);
  const qty = Number.isFinite(number) && number > 0 ? number : 1;
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format(qty);
}

export const TEST_ACCOUNT = { orders: [{ id: 'TESTE', customerName: 'Cliente de teste', products: [
  { name: 'Hambúrguer com queijo e descrição longa para conferir a quebra de linha', quantity: 2, value: 25.5, observation: 'Sem cebola. Acentos: ação, pão, açúcar, café.', extras: [{ name: 'Bacon', quantity: 1, price: 3 }] },
  { name: 'Água mineral', quantity: 1, value: 5 },
], observation: 'Comanda de teste — não preparar.' }] };

function orderHeading(order) {
  const customer = text(order?.customerName);
  // O número que a loja lê na comanda é o do dia (displayCode). O id interno só aparece quando não há código.
  const number = orderNumberLabel(order);
  const title = `${number ? `Pedido #${number}` : 'Pedido'}${customer ? ` · ${customer}` : ''}`;
  return { title, codeLine: '' };
}

function fulfillmentMode(order) {
  const explicit = String(order?.deliveryFulfillment || '').trim().toUpperCase();
  if (explicit === 'DELIVERY' || explicit === 'PICKUP') return explicit;
  const source = String(order?.orderSource || '').trim().toUpperCase();
  if (source === 'PICKUP') return 'PICKUP';
  if (source === 'DELIVERY') return 'DELIVERY';
  return '';
}

function formatDeliveryAddress(order) {
  const street = [filled(order?.deliveryStreet), filled(order?.deliveryNumber)].filter(Boolean).join(', ');
  const city = [filled(order?.deliveryCity), filled(order?.deliveryState)].filter(Boolean).join('/');
  return [street, filled(order?.deliveryNeighborhood), city].filter(Boolean).join(' · ');
}

function streetLine(order) {
  return [filled(order?.deliveryStreet), filled(order?.deliveryNumber)].filter(Boolean).join(', ');
}

function cityLine(order) {
  const neighborhood = filled(order?.deliveryNeighborhood);
  const city = [filled(order?.deliveryCity), filled(order?.deliveryState)].filter(Boolean).join('/');
  if (neighborhood && city) return `${neighborhood} - ${city}`;
  return neighborhood || city;
}

function formatReceiptWhen(value) {
  const date = parseApiDateTime(value);
  if (!date) return '';
  const parts = receiptClockParts(date);
  const part = (type) => parts.find((item) => item.type === type)?.value || '';
  if (!part('day') || !part('hour')) return '';
  return `${part('day')}/${part('month')}/${part('year')} - ${part('hour')}:${part('minute')}`;
}

/** Vias da comanda de entrega. Sem `copy`, sai a do motoboy, que era a única antes. */
export const RECEIPT_COPY = { KITCHEN: 'kitchen', COURIER: 'courier' };

function isKitchenCopy(options) {
  return options?.copy === RECEIPT_COPY.KITCHEN;
}

export function isDeliveryReceiptAccount(account) {
  const orders = account?.orders || [];
  if (orders.some((order) => isIfoodOrder(order) || isFood99Order(order) || isKeetaOrder(order))) return false;
  return orders.length > 0 && orders.every((order) => fulfillmentMode(order) === 'DELIVERY');
}

// Só o SVG que o `qrcode.toString` gera entra cru no HTML da comanda.
const QR_SVG_PATTERN = /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" (?:width="\d+" height="\d+" )?viewBox="0 0 \d+ \d+" shape-rendering="crispEdges">(?:<path fill="#[0-9a-fA-F]{6}"(?: fill-opacity="\.\d+")? d="[0-9MmHhVvZz .]+"\/>)?<path stroke="#[0-9a-fA-F]{6}"(?: stroke-opacity="\.\d+")? d="[0-9MmHhVvZz .]*"\/><\/svg>$/;

export function safeQrSvg(value) {
  const svg = String(value ?? '').trim();
  return QR_SVG_PATTERN.test(svg) ? svg : '';
}

function ifoodReceiptLines(order) {
  if (Array.isArray(order?.items) && order.items.length) {
    return order.items.map((item) => ({
      name: item?.name,
      quantity: item?.quantity,
      observation: item?.observation,
      optionsText: item?.optionsText,
      totalPrice: item?.totalPrice,
    }));
  }
  return (order?.products || []).map((product) => ({
    name: product?.name,
    quantity: product?.quantity,
    observation: product?.observation,
    optionsText: text(product?.optionsText) || (product?.extras || []).map((extra) => text(extra?.name)).filter(Boolean).join(', '),
    totalPrice: product?.totalPrice ?? product?.value,
  }));
}

function ifoodPaymentLine(order) {
  const label = text(order?.paymentLabel);
  if (label) return label;
  if (order?.paymentSituation === 'PAID_ONLINE') return 'Pago online';
  if (order?.paymentSituation === 'PAY_ON_DELIVERY') return 'Pagamento na entrega';
  return '';
}

function ifoodDeliveryLine(order) {
  const label = text(order?.deliveryLabel);
  if (label) return label;
  if (order?.deliveryMode === 'PLATFORM') return 'Entrega pela plataforma';
  if (order?.deliveryMode === 'MERCHANT') return 'Entrega da loja';
  if (order?.deliveryMode === 'PICKUP') return 'Retirada';
  return '';
}

function ifoodDisplayCode(order) {
  return text(order?.externalDisplayCode) || text(order?.displayCode) || text(orderNumberLabel(order));
}

function ifoodOrderBlock(order) {
  const code = ifoodDisplayCode(order);
  const lines = ifoodReceiptLines(order);
  const payment = ifoodPaymentLine(order);
  const delivery = ifoodDeliveryLine(order);
  const total = order?.total != null && order.total !== '' ? order.total : order?.totalAmount;
  const title = isKeetaOrder(order) ? 'PEDIDO KEETA' : isFood99Order(order) ? 'PEDIDO 99FOOD' : 'PEDIDO IFOOD';
  return `<section>
    <h2>${title}</h2>
    ${code ? `<p>#${escape(code)}</p>` : ''}
    ${order?.simulated === true ? '<p><strong>PEDIDO SIMULADO — SEM VALOR COMERCIAL</strong></p>' : ''}
    ${lines.map((item) => {
      const name = text(item.name) || 'Item';
      const price = item.totalPrice != null && item.totalPrice !== '' ? `<span>${escape(money(item.totalPrice))}</span>` : '';
      const complement = text(item.optionsText);
      const observation = text(item.observation);
      return `<article><div class="line"><strong>${escape(formatQty(item.quantity))}x ${escape(name)}</strong>${price}</div>
        ${complement ? `<p>Complemento: ${escape(complement)}</p>` : ''}
        ${observation ? `<p>Obs.: ${escape(observation)}</p>` : ''}</article>`;
    }).join('')}
    ${text(order?.notes) ? `<p><strong>Observação do pedido:</strong> ${escape(order.notes)}</p>` : ''}
    ${payment ? `<p>Pagamento: ${escape(payment)}</p>` : ''}
    ${delivery ? `<p>Entrega: ${escape(delivery)}</p>` : ''}
    ${marketplaceDetailLines(order, { forCourierPaper: true }).map((detail) => (
      detail.key === 'pickupCode' || detail.key === 'locator'
        ? `<p><strong>${escape(detail.label)}: ${escape(detail.value)}</strong></p>`
        : `<p>${escape(detail.label)}: ${escape(detail.value)}</p>`
    )).join('')}
    <div class="line"><strong>TOTAL</strong><span>${escape(money(total))}</span></div>
    </section>`;
}

function ifoodReceiptHtml(account) {
  const orders = account?.orders || [];
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Comanda</title>${CLASSIC_STYLE}</head><body>
    ${orders.map((order) => ifoodOrderBlock(order)).join('')}
    </body></html>`;
}

function routeQrFor(order, options) {
  const map = options?.routeQrByOrderId || {};
  if (order?.id == null) return '';
  return safeQrSvg(map[order.id] || map[String(order.id)]);
}

/** QR do entregador (/entrega/{token}) quando "Atualizar entrega pelo QR Code" está ligado. */
export const QR_MODE = { ROUTE: 'route', DELIVERY_RUN: 'delivery-run' };

function qrModeFor(order, options) {
  const map = options?.qrModeByOrderId || {};
  if (order?.id == null) return QR_MODE.ROUTE;
  const mode = map[order.id] || map[String(order.id)];
  return mode === QR_MODE.DELIVERY_RUN ? QR_MODE.DELIVERY_RUN : QR_MODE.ROUTE;
}

function qrBlock(order, options, qr) {
  if (!qr) return '';
  if (qrModeFor(order, options) === QR_MODE.DELIVERY_RUN) {
    return `<h3 class="center route-title">INICIAR ENTREGA</h3>
    <div class="qr" role="img" aria-label="QR Code para iniciar a entrega">${qr}</div>
    <p class="center">Escaneie para iniciar a entrega e acessar a rota do cliente.</p>`;
  }
  return `<h3 class="center route-title">ROTA DE ENTREGA</h3>
    <div class="qr" role="img" aria-label="QR Code da rota">${qr}</div>
    <p class="center">Escaneie para abrir a rota</p>`;
}

function productArticles(order, { prices = true } = {}) {
  return (order.products || []).map((product) => {
    const extras = product.extras || [];
    const selections = resolveMandatorySelections(product);
    const name = text(product?.name) || 'Item';
    return `<article><div class="line"><strong>${escape(formatQty(product?.quantity))}x ${escape(name)}</strong>${prices ? `<span>${escape(money(productLineTotal(product)))}</span>` : ''}</div>
      ${selections.map((selection) => `<p>${escape(selection.groupName)}: ${Number(selection.quantity) > 1 ? `${escape(formatQty(selection.quantity))}x ` : ''}${escape(selection.itemName)}${prices && selection.price > 0 ? ` (+${escape(money(selection.price))})` : ''}</p>`).join('')}
      ${extras.map((extra) => {
        const extraName = text(extra?.name) || 'Adicional';
        const price = prices && Number(extra?.price) > 0 ? ` (+${escape(money(extra.price))})` : '';
        return `<p>Extra: ${escape(formatQty(extra?.quantity))}x ${escape(extraName)}${price}</p>`;
      }).join('')}
      ${text(product?.observation) ? `<p><strong>Obs.:</strong> ${escape(product.observation)}</p>` : ''}</article>`;
  }).join('');
}

/** Cabeçalho da encomenda. Vazio em pedido imediato, que imprime como sempre. */
function scheduleBlock(order) {
  const schedule = orderSchedule(order);
  if (!schedule) return '';
  const mode = fulfillmentMode(order) === 'PICKUP' ? 'Retirada' : 'Entrega';
  return `<p style="text-align:center;font-size:14pt;border:2px solid #000;padding:1mm"><strong>PEDIDO AGENDADO</strong></p>
    <p><strong>DATA AGENDADA: ${escape(schedule.date)}</strong></p>
    <p><strong>HORÁRIO: ${escape(schedule.time)}</strong></p>
    <p><strong>MODALIDADE: ${mode}</strong></p>`;
}

function fulfillmentBlock(order) {
  const mode = fulfillmentMode(order);
  if (mode === 'PICKUP') {
    return `<p><strong>RETIRADA NA LOJA</strong></p><p>O pedido será retirado na loja.</p>`;
  }
  if (mode !== 'DELIVERY') return '';
  const address = formatDeliveryAddress(order);
  const complement = filled(order?.deliveryComplement);
  const reference = filled(order?.deliveryReference);
  return [
    address ? `<p>Entrega: ${escape(address)}</p>` : '',
    complement ? `<p>Complemento: ${escape(complement)}</p>` : '',
    reference ? `<p>Referência: ${escape(reference)}</p>` : '',
  ].join('');
}

function placeRepeatsOrder(place, orders) {
  const normalized = text(place).replace(/\s+/g, ' ').toLowerCase();
  if (!normalized) return false;
  return (orders || []).some((order) => {
    const id = order?.id == null || order.id === '' ? '' : String(order.id).trim();
    return [id, orderNumberLabel(order)].filter(Boolean)
      .some((value) => normalized === `pedido ${value}`.toLowerCase() || normalized === `pedido #${value}`.toLowerCase());
  });
}

function orderPrintTotal(order) {
  const raw = order?.totalAmount;
  if (raw != null && raw !== '') {
    const value = Number(raw);
    if (Number.isFinite(value)) return value;
  }
  return (order?.products || []).reduce((sum, product) => sum + productLineTotal(product), 0);
}

function accountPrintTotal(orders) {
  return (orders || []).reduce((sum, order) => sum + orderPrintTotal(order), 0);
}

function deliveryFeeAmount(order) {
  const fee = Number(order?.deliveryFee);
  return Number.isFinite(fee) && fee > 0 ? fee : 0;
}

const RECEIPT_PAYMENT_LABELS = {
  PIX: 'Pix',
  CASH: 'Dinheiro',
  CREDIT: 'Cartão de crédito',
  DEBIT: 'Cartão de débito',
  VOUCHER: 'Vale',
  OTHER: 'Outro',
};

function isSettledCoverage(status) {
  const raw = String(status || '').toUpperCase();
  return raw === 'APPROVED' || raw === 'PAID' || raw === 'PAID_EXTERNALLY';
}

function receiptPaymentLabel(order) {
  const key = String(order?.paymentMethod || '').trim().toUpperCase();
  return RECEIPT_PAYMENT_LABELS[key] || '';
}

/** Cobertura quitada no ledger, ou a cobrança combinada na entrega/retirada. A forma escolhida sozinha não quita. */
function paymentReceiptHtml(order) {
  const method = receiptPaymentLabel(order);
  if (isSettledCoverage(order?.paymentStatus)) {
    const title = method ? `Pago · ${method}` : 'Pago';
    return `<p class="pay"><strong>${escape(title)}</strong></p>`;
  }
  const collectOnFulfillment = order?.onlinePayment !== true;
  const moment = collectOnFulfillment ? fulfillmentMode(order) : '';
  const title = moment === 'DELIVERY'
    ? 'A receber na entrega'
    : moment === 'PICKUP'
      ? 'A receber na retirada'
      : 'Não pago';
  return `<p class="pay"><strong>${escape(title)}</strong></p>${method ? `<p class="pay">${escape(method)}</p>` : ''}`;
}

/** Dinheiro na entrega com valor preenchido. Vazio ou zero não gera linha. */
function cashOnDeliveryChangeAmount(order) {
  if (fulfillmentMode(order) !== 'DELIVERY') return null;
  if (order?.onlinePayment === true) return null;
  if (String(order?.paymentMethod || '').trim().toUpperCase() !== 'CASH') return null;
  const raw = order?.deliveryChangeFor != null && order?.deliveryChangeFor !== ''
    ? order.deliveryChangeFor
    : order?.changeFor;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

function cashChangeNoteHtml(order) {
  const amount = cashOnDeliveryChangeAmount(order);
  if (amount == null) return '';
  const sentence = `O cliente escolheu o pagamento na entrega e precisa de troco para ${money(amount)}.`;
  return `<p class="change-note"><strong>${escape(sentence)}</strong></p>`;
}

function forecastLineHtml(order, options) {
  const forecast = deliveryForecastText(order, options);
  if (!forecast) return '';
  return `<p class="center forecast"><strong>${escape(forecast)}</strong></p>`;
}

function deliveryOrderBlock(order, options) {
  const number = orderNumberLabel(order);
  const when = formatReceiptWhen(order?.createdAt);
  const forecast = forecastLineHtml(order, options);
  const customer = text(order?.customerName);
  const street = streetLine(order);
  const city = cityLine(order);
  const complement = filled(order?.deliveryComplement);
  const reference = filled(order?.deliveryReference);
  const cancelled = String(order?.status || '').toUpperCase() === 'CANCELLED';
  const reason = text(order?.cancelReason);
  const qr = routeQrFor(order, options);
  const fee = deliveryFeeAmount(order);
  return `<section class="delivery-order">${scheduleBlock(order)}
    <h2>PEDIDO ${number ? `#${escape(number)}` : ''}</h2>
    ${when ? `<p class="center">${escape(when)}</p>` : ''}
    ${forecast}
    ${cancelled ? `<strong>Cancelado${reason ? `: ${escape(reason)}` : ''}</strong>` : ''}
    ${productArticles(order)}
    ${text(order?.observation) ? `<p><strong>Observação do pedido:</strong> ${escape(order.observation)}</p>` : ''}
    ${Number(order?.promoDiscountAmount) > 0 ? `<div class="line"><span>Desconto ${escape(order?.promoLabel || 'promocional').toLowerCase()}</span><span>- ${escape(money(order.promoDiscountAmount))}</span></div>` : ''}
    ${Number(order?.promoDeliveryDiscount) > 0 ? `<div class="line"><span>Desconto na entrega</span><span>- ${escape(money(order.promoDeliveryDiscount))}</span></div>` : ''}
    <div class="line"><span>Taxa entrega</span><span>${escape(money(fee))}</span></div>
    <div class="line"><strong>TOTAL</strong><span>${escape(money(orderPrintTotal(order)))}</span></div>
    ${order?.promoLabel ? `<p class="center"><strong>${escape(String(order.promoLabel).toUpperCase())}</strong></p>` : ''}
    ${paymentReceiptHtml(order)}
    ${cashChangeNoteHtml(order)}
    ${qrBlock(order, options, qr)}
    <div class="delivery-info">
    <h3>ENTREGA</h3>
    <p>Cliente: ${escape(customer || 'Cliente')}</p>
    ${street ? `<p>${escape(street)}</p>` : ''}
    ${city ? `<p>${escape(city)}</p>` : ''}
    ${complement ? `<p>Compl.: ${escape(complement)}</p>` : ''}
    ${reference ? `<p>Ref.: ${escape(reference)}</p>` : ''}
    </div>
    </section>`;
}

/** Via da cozinha: identifica o pedido e o preparo, sem endereço, rota, valores ou pagamento. Troco em dinheiro na entrega é a exceção. */
function kitchenOrderBlock(order, options) {
  const number = orderNumberLabel(order);
  const when = formatReceiptWhen(order?.createdAt);
  const forecast = forecastLineHtml(order, options);
  const customer = text(order?.customerName);
  const cancelled = String(order?.status || '').toUpperCase() === 'CANCELLED';
  const reason = text(order?.cancelReason);
  return `<section class="delivery-order">
    <p class="center"><strong>VIA COZINHA</strong></p>${scheduleBlock(order)}
    <h2>PEDIDO ${number ? `#${escape(number)}` : ''}</h2>
    ${when ? `<p class="center">${escape(when)}</p>` : ''}
    ${forecast}
    <p>Cliente: ${escape(customer || 'Cliente')}</p>
    ${cancelled ? `<strong>Cancelado${reason ? `: ${escape(reason)}` : ''}</strong>` : ''}
    ${productArticles(order, { prices: false })}
    ${text(order?.observation) ? `<p><strong>Observação do pedido:</strong> ${escape(order.observation)}</p>` : ''}
    ${cashChangeNoteHtml(order)}
    </section>`;
}

const CLASSIC_STYLE = `<style>
    @page { margin: 0; } * { box-sizing: border-box; }
    html, body { width: 80mm; margin: 0; } body { padding: 4mm; color: #000; background: #fff; font: 12pt/1.35 monospace; overflow-wrap: anywhere; }
    h1 { font-size: 16pt; } h2 { font-size: 13pt; } p { margin: 2mm 0; white-space: pre-wrap; overflow-wrap: anywhere; } section { border-top: 1px dashed; padding-top: 2mm; } article { margin: 3mm 0; }
    .line { display: flex; align-items: flex-start; gap: 2mm; justify-content: space-between; } .line strong { flex: 1 1 0; min-width: 0; overflow-wrap: anywhere; } .line span { flex: 0 0 auto; white-space: nowrap; }
    p.pay { margin: 2mm 0 0; text-align: center; } p.pay + p.pay { margin-top: 0; }
    </style>`;

const DELIVERY_STYLE = `<style>
    @page { margin: 0; } * { box-sizing: border-box; }
    html, body { width: 80mm; margin: 0; } body { padding: 4mm; color: #000; background: #fff; font: 12pt/1.35 monospace; overflow-wrap: anywhere; }
    h1.store { font-size: 16pt; text-align: center; margin: 0 0 2mm; }
    h2 { font-size: 13pt; text-align: center; margin: 1mm 0; }
    h3 { font-size: 12pt; margin: 3mm 0 1mm; }
    p { margin: 2mm 0; white-space: pre-wrap; overflow-wrap: anywhere; }
    .center { text-align: center; }
    p.forecast { font-size: 16pt; font-weight: 700; }
    section { border-top: 1px dashed; padding-top: 2mm; margin-top: 2mm; }
    article { margin: 3mm 0; }
    .line { display: flex; align-items: flex-start; gap: 2mm; justify-content: space-between; }
    .line strong, .line span:first-child { flex: 1 1 0; min-width: 0; overflow-wrap: anywhere; }
    .line span:last-child { flex: 0 0 auto; white-space: nowrap; }
    .qr { display: block; width: 48mm; height: 48mm; max-width: 100%; margin: 4mm auto; page-break-inside: avoid; break-inside: avoid; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .qr svg { display: block; width: 100%; height: 100%; }
    .delivery-info { border-top: 1px dashed; margin-top: 3mm; padding-top: 1mm; }
    p.pay { margin: 2mm 0 0; text-align: center; } p.pay + p.pay { margin-top: 0; }
    p.change-note { margin: 2mm 0; text-align: center; }
    </style>`;

function deliveryStyle(paper) {
  if (paper !== THERMAL_PAPER_58) return DELIVERY_STYLE;
  return `<style>
    @page { size: 58mm auto; margin: 0; } * { box-sizing: border-box; }
    html, body { width: 58mm; height: auto; margin: 0; }
    body { padding: ${NARROW_PADDING}; color: #000; background: #fff; font: 11pt/1.35 monospace; overflow-wrap: break-word; word-break: normal; hyphens: manual; }
    h1.store { font-size: 14pt; text-align: center; margin: 0 0 2mm; }
    h2 { font-size: 12pt; text-align: center; margin: 1mm 0; }
    h3 { font-size: 11pt; margin: 2mm 0 1mm; }
    p, h1, h2, h3, strong { overflow-wrap: break-word; word-break: normal; }
    p { margin: 1.5mm 0; white-space: pre-wrap; }
    .center { text-align: center; }
    p.forecast { font-size: 14pt; font-weight: 700; }
    section { border-top: 1px dashed; padding-top: 1.5mm; margin-top: 1.5mm; }
    article { margin: 2mm 0; }
    .line { display: block; }
    .line strong, .line > span:not(:last-child) { display: block; text-align: left; overflow-wrap: break-word; word-break: normal; white-space: normal; }
    .line > span:last-child { display: block; margin-top: 0.4mm; text-align: right; white-space: nowrap; }
    .qr { display: block; width: 40mm; height: 40mm; max-width: 100%; margin: 2mm auto; page-break-inside: avoid; break-inside: avoid; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .qr svg { display: block; width: 100%; height: 100%; }
    .delivery-info { border-top: 1px dashed; margin-top: 2mm; padding-top: 1mm; }
    p.pay { margin: 1.5mm 0 0; text-align: center; } p.pay + p.pay { margin-top: 0; }
    p.change-note { margin: 1.5mm 0; text-align: center; }
    </style>`;
}

function classicStyle(paper) {
  if (paper !== THERMAL_PAPER_58) return CLASSIC_STYLE;
  return `<style>
    @page { size: 58mm auto; margin: 0; } * { box-sizing: border-box; }
    html, body { width: 58mm; height: auto; margin: 0; }
    body { padding: ${NARROW_PADDING}; color: #000; background: #fff; font: 11pt/1.35 monospace; overflow-wrap: break-word; word-break: normal; hyphens: manual; }
    h1 { font-size: 14pt; } h2 { font-size: 12pt; }
    p, h1, h2, strong { overflow-wrap: break-word; word-break: normal; }
    p { margin: 1.5mm 0; white-space: pre-wrap; }
    section { border-top: 1px dashed; padding-top: 1.5mm; }
    article { margin: 2mm 0; }
    .line { display: block; }
    .line strong, .line > span:not(:last-child) { display: block; text-align: left; overflow-wrap: break-word; word-break: normal; white-space: normal; }
    .line > span:last-child { display: block; margin-top: 0.4mm; text-align: right; white-space: nowrap; }
    p.pay { margin: 1.5mm 0 0; text-align: center; } p.pay + p.pay { margin-top: 0; }
    </style>`;
}

function deliveryReceiptHtml(account, options) {
  const orders = account?.orders || [];
  const storeName = text(options.storeName) || text(getCurrentUser()?.storeName);
  const kitchen = isKitchenCopy(options);
  const paper = resolveThermalPaper(options.paper);
  const body = orders.map((order) => (kitchen ? kitchenOrderBlock(order, options) : deliveryOrderBlock(order, options))).join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Comanda</title>${deliveryStyle(paper)}</head><body>
    ${storeName ? `<h1 class="store">${escape(storeName.toLocaleUpperCase('pt-BR'))}</h1>` : ''}
    ${body}
    </body></html>`;
}

function isSafeRouteUrl(value) {
  try {
    const url = new URL(value, 'https://www.weper.com.br');
    if (url.username || url.password) return false;
    if (url.search || url.hash) return false;
    return /^\/rotas\/[^/]+$/.test(url.pathname);
  } catch {
    return false;
  }
}

/**
 * Link do QR de uma entrega. Com o QR do entregador ligado na loja, usa /entrega/{token}
 * (a reimpressão devolve o mesmo link). Desligado, ou num backend sem o recurso, segue com /rotas.
 */
async function resolveOrderQrLink(orderId, { regenerate = false } = {}) {
  let run = null;
  try {
    const response = regenerate ? await regenerateDeliveryRunLink(orderId) : await ensureDeliveryRunLink(orderId);
    run = response?.data || null;
  } catch (error) {
    const status = error?.response?.status;
    if (regenerate || (status !== 404 && status !== 405)) {
      throw new Error(apiErrorMessage(error, 'Não foi possível gerar o QR da entrega.'));
    }
  }
  if (run?.enabled) {
    const publicUrl = text(run.publicUrl);
    if (!isSafeDeliveryRunUrl(publicUrl)) {
      throw new Error('Não foi possível gerar o QR da entrega.');
    }
    return { mode: QR_MODE.DELIVERY_RUN, publicUrl, storeName: text(run.storeName) };
  }
  let response;
  try {
    response = await ensureDeliveryReceiptRoute(orderId);
  } catch (error) {
    throw new Error(apiErrorMessage(error, 'Não foi possível gerar o QR da rota.'));
  }
  const publicUrl = text(response?.data?.publicUrl);
  if (!isSafeRouteUrl(publicUrl)) {
    throw new Error('Não foi possível gerar o QR da rota.');
  }
  return { mode: QR_MODE.ROUTE, publicUrl, storeName: text(response?.data?.storeName) };
}

/** Link relativo (backend sem PUBLIC_WEB_BASE_URL) vira absoluto na origem da web. */
function absoluteUrl(publicUrl) {
  try {
    const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : 'https://www.weper.com.br';
    return new URL(publicUrl, origin).toString();
  } catch {
    return publicUrl;
  }
}

export async function loadDeliveryReceiptOptions(account, { regenerate = false } = {}) {
  const orders = (account?.orders || []).filter((order) => fulfillmentMode(order) === 'DELIVERY');
  if (!orders.length) return {};
  const QRCode = (await import('qrcode')).default;
  const routeQrByOrderId = {};
  const qrModeByOrderId = {};
  let storeName = '';
  for (const order of orders) {
    const link = await resolveOrderQrLink(order.id, { regenerate });
    if (!storeName) storeName = link.storeName;
    qrModeByOrderId[order.id] = link.mode;
    // SVG inline já está desenhado quando o iframe chama print(); um <img> com data URL ainda não estava.
    const target = link.mode === QR_MODE.DELIVERY_RUN ? absoluteUrl(link.publicUrl) : link.publicUrl;
    routeQrByOrderId[order.id] = await QRCode.toString(target, {
      type: 'svg',
      margin: 2,
      errorCorrectionLevel: 'M',
    });
  }
  return { storeName, routeQrByOrderId, qrModeByOrderId };
}

export function receiptHtml(account, options = {}) {
  const { test = false, placeLabel = '' } = options;
  const orders = account?.orders || [];
  if (orders.length > 0 && orders.every((order) => isIfoodOrder(order) || isFood99Order(order) || isKeetaOrder(order))) {
    if (!orders.some((order) => ifoodReceiptLines(order).length > 0)) {
      throw new Error('Não há itens carregados para imprimir.');
    }
    return ifoodReceiptHtml(account);
  }
  if (!orders.length || !orders.some(o => o.products?.length)) throw new Error('Não há itens carregados para imprimir.');
  if (isDeliveryReceiptAccount(account)) return deliveryReceiptHtml(account, options);
  const paper = resolveThermalPaper(options.paper);
  const place = text(placeLabel);
  const showPlace = place && !placeRepeatsOrder(place, orders);
  const body = orders.map(order => {
    const heading = orderHeading(order);
    const cancelled = String(order?.status || '').toUpperCase() === 'CANCELLED';
    const reason = text(order?.cancelReason);
    return `<section>${scheduleBlock(order)}<h2>${escape(heading.title)}</h2>
    ${heading.codeLine ? `<p>${escape(heading.codeLine)}</p>` : ''}
    ${fulfillmentBlock(order)}
    ${cancelled ? `<strong>Cancelado${reason ? `: ${escape(reason)}` : ''}</strong>` : ''}
    ${productArticles(order)}
    ${text(order?.observation) ? `<p><strong>Observação do pedido:</strong> ${escape(order.observation)}</p>` : ''}</section>`;
  }).join('');
  const total = accountPrintTotal(orders);
  const payment = orders
    .filter((order) => fulfillmentMode(order))
    .map((order) => paymentReceiptHtml(order))
    .join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Comanda</title>${classicStyle(paper)}</head><body>
    <p><strong>COMANDA</strong>${test ? ' — TESTE' : ''}</p>
    ${showPlace ? `<p>${escape(place)}</p>` : ''}
    ${body}
    <div class="line"><strong>TOTAL</strong><span>${escape(money(total))}</span></div>
    ${payment}
    <p>Fim da comanda${test ? ' · Confira se todas as linhas saíram.' : ''}</p></body></html>`;
}

function removeFrame(frame) {
  try { frame.remove(); } catch { /* o iframe já saiu do documento */ }
}

/** O iframe nasce alto para caber o cupom; na bobina de 58 mm a página impressa acompanha o conteúdo. */
export function fitNarrowPrintFrame(frame, doc, paper) {
  if (resolveThermalPaper(paper) !== THERMAL_PAPER_58 || !frame || !doc?.body) return;
  let height = 0;
  try {
    const body = doc.body;
    height = Math.ceil(Math.max(body.getBoundingClientRect?.().height || 0, body.scrollHeight || 0, body.offsetHeight || 0));
  } catch { /* segue com a altura inicial do iframe */ }
  if (height > 0) frame.style.height = `${height}px`;
}

/**
 * Chrome e Edge sempre abrem o diálogo em print() numa janela normal.
 * Não há API web para escolher a impressora USB. O trabalho sai num iframe
 * desta página, sem aba nova. Com o Chrome iniciado em --kiosk-printing,
 * o mesmo print() vai direto para a impressora padrão.
 */
export function openThermalPrint(account, options = {}) {
  if (!thermalEnabled()) throw new Error('Impressão térmica desativada para esta loja.');
  if (isDeliveryReceiptAccount(account) && !isKitchenCopy(options)) {
    const missing = (account?.orders || []).some((order) => !routeQrFor(order, options));
    if (missing) throw new Error('Não foi possível gerar o QR da rota.');
  }
  const paper = resolveThermalPaper(options.paper);
  const html = receiptHtml(account, { ...options, paper });
  if (desktopSilentPrint()) return sendToDesktopPrinter(account, html, paper, options);
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.setAttribute('title', 'Comanda');
  const frameHeight = isDeliveryReceiptAccount(account) ? '600mm' : '200mm';
  frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${thermalPageWidth(paper)};height:${frameHeight};border:0;`;
  document.body.appendChild(frame);
  const win = frame.contentWindow;
  const doc = frame.contentDocument || win?.document;
  if (!win || !doc) {
    removeFrame(frame);
    throw new Error('Não foi possível imprimir neste navegador.');
  }
  try {
    doc.open();
    doc.write(html);
    doc.close();
    fitNarrowPrintFrame(frame, doc, paper);
  } catch {
    removeFrame(frame);
    throw new Error('Não foi possível preparar a comanda. Tente novamente.');
  }
  if (typeof win.print !== 'function') {
    removeFrame(frame);
    throw new Error('Não foi possível imprimir neste navegador.');
  }
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    removeFrame(frame);
  };
  try { win.addEventListener('afterprint', finish); } catch { /* o diálogo ainda pode abrir */ }
  try {
    win.print();
  } catch {
    finish();
    throw new Error('Não foi possível enviar a comanda para a impressora.');
  }
  frame.dataset.printed = '1';
  return { version: PRINT_VERSION, time: new Date().toISOString(), state: 'print_requested' };
}

/** Setor da Weper Desktop para a impressão manual: define a impressora e o número de vias. */
export function desktopSectorFor(account, options = {}) {
  if (options.sector) return options.sector;
  if (isDeliveryReceiptAccount(account)) return isKitchenCopy(options) ? 'cozinha' : 'delivery';
  return 'caixa';
}

/**
 * Weper Desktop: a mesma comanda (mesmo HTML) vai para a fila nativa, que imprime sem o diálogo
 * do Windows na impressora do setor. O retorno chega depois em `job`.
 */
function sendToDesktopPrinter(account, html, paper, options) {
  const order = account?.orders?.[0];
  const test = Boolean(options.test);
  const job = Promise.resolve(getDesktop().print.enqueue({
    kind: test ? 'test' : 'manual',
    storeId: getCurrentUser()?.storeId,
    orderId: test ? null : order?.id ?? null,
    sector: desktopSectorFor(account, options),
    html,
    paper,
    label: test ? 'Teste' : orderNumberLabel(order),
  }));
  return { version: PRINT_VERSION, time: new Date().toISOString(), state: 'desktop_queued', job };
}

export function diagnosticReport({ result, notes, attempt, paper } = {}) {
  const resolved = resolveThermalPaper(paper);
  return JSON.stringify({ version: PRINT_VERSION, time: new Date().toISOString(), browser: navigator.userAgent, paper: resolved === THERMAL_PAPER_58 ? '58mm' : '80mm', transport: 'browser-windows-driver', attempt: attempt || null, result, notes: String(notes || '').slice(0, 1500), physicalPrintVerified: false }, null, 2);
}
