import { formatCurrency } from '../services/accessControl';
import { formatOrderDisplayCode, kitchenLocationLabel, resolveSalesChannel, salesChannelLabel } from '../services/salesChannel';
import { isDeliveryReceiptAccount, RECEIPT_COPY } from '../printing/thermalPrint';

/**
 * Impressão automática e aviso de pedido novo da Weper Desktop.
 *
 * Fonte: GET /kitchen/orders, a mesma lista do KDS. Só entra pedido ACTIVE: pedido HELD
 * (aguardando pagamento ou confirmação) não está nessa lista, então não imprime antes da hora.
 * As regras de confirmação e pagamento continuam todas no backend.
 *
 * Duplicidade, em camadas:
 * 1. "fresco": só imprime pedido que apareceu depois que o motor começou a olhar
 *    (na primeira leitura, só os criados há menos de BASELINE_GRACE_MS);
 * 2. registro local em disco (desktop.print.check / enqueue), por loja, pedido e setor;
 * 3. reserva no servidor (POST /kitchen/print-claims): entre computadores da loja, um só imprime.
 */
export const BASELINE_GRACE_MS = 10 * 60 * 1000;

const MARKETPLACE_CHANNELS = { IFOOD: 'ifood', FOOD99: 'food99', KEETA: 'keeta' };
const MARKETPLACE_LABELS = { ifood: 'iFood', food99: '99Food', keeta: 'Keeta' };

/** iFood, 99Food ou Keeta pela origem do pedido; nulo para pedido da própria loja. */
export function marketplaceChannelOf(order) {
  const origin = String(order?.origin || '').toUpperCase();
  const source = String(order?.orderSource || '').toUpperCase();
  return MARKETPLACE_CHANNELS[origin] || MARKETPLACE_CHANNELS[source] || null;
}

export function desktopChannelOf(order) {
  if (String(order?.orderSource || '').toUpperCase() === 'TABLET_SELF_SERVICE') return 'autoatendimento';
  return marketplaceChannelOf(order) || resolveSalesChannel(order);
}

export function desktopChannelLabel(channel) {
  if (channel === 'autoatendimento') return 'Autoatendimento';
  if (MARKETPLACE_LABELS[channel]) return MARKETPLACE_LABELS[channel];
  return salesChannelLabel(channel);
}

export function isPrintableOrder(order) {
  return Boolean(order)
    && order.id != null
    && String(order.status || '').toUpperCase() === 'ACTIVE'
    && Array.isArray(order.products)
    && order.products.length > 0;
}

/** Setores que ESTE computador imprime sozinho para o canal (espelha o schema da Desktop). */
export function autoSectorsFor(printing, channel) {
  if (!printing?.auto?.enabled || printing.silent === false) return [];
  const wanted = printing.auto.channels?.[channel] || [];
  return wanted.filter((sector) => printing.auto.sectors?.[sector]);
}

/**
 * Qual via sai em cada setor. Cozinha: via de cozinha (sem endereço nem valores) na entrega,
 * comanda normal nos outros canais. Delivery: só pedidos de entrega, via do motoboy com QR.
 */
export function receiptPlanFor(order, sector) {
  // Marketplace: a comanda é a do próprio pedido (código do iFood, pagamento, endereço). Sem QR de rota da
  // Weper, que não existe para esse pedido; o setor Delivery é só do delivery próprio.
  if (marketplaceChannelOf(order)) return sector === 'delivery' ? null : { copy: null, needsQr: false };
  const delivery = isDeliveryReceiptAccount({ orders: [order] });
  if (sector === 'cozinha') return delivery ? { copy: RECEIPT_COPY.KITCHEN, needsQr: false } : { copy: null, needsQr: false };
  if (sector === 'delivery') return delivery ? { copy: RECEIPT_COPY.COURIER, needsQr: true } : null;
  if (sector === 'expedicao' || sector === 'caixa') return delivery ? { copy: RECEIPT_COPY.COURIER, needsQr: true } : { copy: null, needsQr: false };
  return null;
}

export function orderNoticeFor(storeId, order) {
  const channel = desktopChannelOf(order);
  const code = formatOrderDisplayCode(order);
  const total = Number(order?.totalAmount);
  return {
    storeId,
    orderId: String(order.id),
    code: code ? `#${code}` : '',
    channelLabel: desktopChannelLabel(channel),
    total: Number.isFinite(total) && total > 0 ? formatCurrency(total) : '',
  };
}

function createdAtMillis(order) {
  const time = Date.parse(order?.createdAt);
  return Number.isFinite(time) ? time : null;
}

/**
 * @param deps.desktop        ponte window.weperDesktop
 * @param deps.storeId        loja da sessão
 * @param deps.getPrinting    () => configurações de impressão desta loja neste computador
 * @param deps.fetchOrders    () => Promise<OrderDTO[]> (GET /kitchen/orders)
 * @param deps.claim          (orderId, sector) => Promise<'granted'|'denied'|'local'|'error'>
 * @param deps.buildHtml      (order, sector, plan, printing) => Promise<string>
 * @param deps.marketplacePrints () => Promise<{ifood?: boolean}> marketplaces que já imprimem sozinhos
 * @param deps.now            relógio (testes)
 */
export function createAutoPrintEngine({ desktop, storeId, getPrinting, fetchOrders, claim, buildHtml, marketplacePrints = async () => ({}), now = () => Date.now(), onError = () => {} }) {
  let primed = false;
  let running = null;
  const seen = new Set();
  const fresh = new Set();

  async function handleOrder(order, printing, summary, skipMarketplace) {
    const orderId = String(order.id);
    const channel = desktopChannelOf(order);
    // A loja avisou que o próprio marketplace já imprime (ex.: Gestor de Pedidos do iFood): não imprime de novo.
    const sectors = skipMarketplace[channel] === true ? [] : autoSectorsFor(printing, channel);
    let pending = false;
    for (const sector of sectors) {
      const plan = receiptPlanFor(order, sector);
      if (!plan) continue;
      // eslint-disable-next-line no-await-in-loop
      if (await desktop.print.check({ storeId, orderId, sector })) continue;
      // eslint-disable-next-line no-await-in-loop
      const verdict = await claim(orderId, sector);
      if (verdict === 'denied') {
        summary.remember.push({ storeId, orderId, sector });
        summary.claimedElsewhere += 1;
        continue;
      }
      if (verdict === 'error') {
        pending = true;
        continue;
      }
      try {
        // eslint-disable-next-line no-await-in-loop
        const html = await buildHtml(order, sector, plan, printing);
        // eslint-disable-next-line no-await-in-loop
        const result = await desktop.print.enqueue({
          kind: 'auto',
          storeId,
          orderId,
          sector,
          channel,
          html,
          paper: printing.paper,
          label: formatOrderDisplayCode(order),
        });
        if (result?.accepted) summary.queued += 1;
      } catch (error) {
        // Comanda não montou (ex.: QR da rota indisponível): tenta no próximo ciclo.
        pending = true;
        onError(error, { orderId, sector });
      }
    }
    return pending;
  }

  async function cycle() {
    const summary = { newOrders: [], queued: 0, claimedElsewhere: 0, remember: [] };
    const orders = await fetchOrders();
    const active = (Array.isArray(orders) ? orders : []).filter(isPrintableOrder);
    const firstLook = !primed;
    const time = now();

    active.forEach((order) => {
      const id = String(order.id);
      if (seen.has(id)) return;
      seen.add(id);
      if (firstLook) {
        const created = createdAtMillis(order);
        if (created != null && time - created <= BASELINE_GRACE_MS) fresh.add(id);
      } else {
        fresh.add(id);
        summary.newOrders.push(order);
      }
    });
    primed = true;

    const activeIds = new Set(active.map((order) => String(order.id)));
    [...fresh].forEach((id) => { if (!activeIds.has(id)) fresh.delete(id); });

    const printing = getPrinting();
    if (autoSectorsEnabled(printing)) {
      let skipMarketplace = {};
      try {
        skipMarketplace = (await marketplacePrints()) || {};
      } catch (error) {
        skipMarketplace = {};
      }
      for (const order of active) {
        const id = String(order.id);
        if (!fresh.has(id)) continue;
        // eslint-disable-next-line no-await-in-loop
        const pending = await handleOrder(order, printing, summary, skipMarketplace);
        if (!pending) fresh.delete(id);
      }
    } else {
      // Desligada: o pedido que chegou agora não fica guardado para sair quando ligarem depois.
      fresh.clear();
    }
    if (summary.remember.length) await desktop.print.remember(summary.remember);
    return summary;
  }

  return {
    /** Um ciclo por vez: ping do WebSocket e intervalo não rodam em paralelo. */
    run() {
      if (!running) {
        running = cycle().finally(() => { running = null; });
      }
      return running;
    },
    snapshot: () => ({ primed, seen: seen.size, fresh: fresh.size }),
  };
}

function autoSectorsEnabled(printing) {
  return Boolean(printing?.auto?.enabled) && printing.silent !== false
    && Object.values(printing.auto.sectors || {}).some(Boolean);
}

export function placeLabelFor(order) {
  return kitchenLocationLabel(order);
}
