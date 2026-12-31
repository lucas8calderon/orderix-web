import { mapKitchenOrder } from '../dashboard/kitchen/kitchenOrderMap';
import { scheduleBucket } from '../../services/orderSchedule';
import { formatOrderDisplayCode } from '../../services/salesChannel';

/**
 * Painel do motoboy (TV do balcão): só pedidos de entrega, em duas colunas.
 * Em preparo = cozinha em Novo ou Em Produção. Pronto = Feito, esperando o entregador.
 * Saiu para entrega, finalizado e cancelado saem da tela.
 */
export const COURIER_COLUMNS = {
  PREPARING: 'preparo',
  READY: 'pronto',
};

const MARKETPLACE_PICKUP = new Set(['PICKUP', 'TAKEOUT', 'INDOOR', 'DINE_IN', 'TOGO']);

/** Entrega do Delivery próprio, ou pedido de marketplace que não é retirada no balcão. */
export function isCourierDeliveryOrder(mapped, raw) {
  if (!mapped) return false;
  if (String(mapped.orderStatus || '').toUpperCase() === 'CANCELLED') return false;
  if (mapped.orderType === 'delivery') return mapped.fulfillment === 'entrega';
  if (mapped.marketplace) {
    const fulfillment = String(raw?.deliveryFulfillment || '').toUpperCase();
    return !MARKETPLACE_PICKUP.has(fulfillment);
  }
  return false;
}

function columnFor(mapped) {
  if (String(mapped.orderStatus || '').toUpperCase() !== 'ACTIVE') return null;
  if (mapped.status === 'novo' || mapped.status === 'em_producao') return COURIER_COLUMNS.PREPARING;
  if (mapped.status === 'feito') return COURIER_COLUMNS.READY;
  return null;
}

function time(value) {
  const ms = value instanceof Date ? value.getTime() : NaN;
  return Number.isFinite(ms) ? ms : null;
}

/** Só o que a TV mostra: número e marca do marketplace. Nada de nome, telefone, endereço ou bairro. */
export function toCourierBoardOrder(raw) {
  const mapped = mapKitchenOrder(raw);
  if (!isCourierDeliveryOrder(mapped, raw)) return null;
  // Encomenda de outro dia não é corrida de hoje.
  if (scheduleBucket(raw) === 'UPCOMING') return null;
  return {
    id: String(mapped.id),
    code: formatOrderDisplayCode(raw) || String(mapped.id),
    platform: mapped.marketplace ? mapped.orderType : 'weper',
    platformLabel: mapped.marketplace ? mapped.channelTag : 'Weper',
    column: columnFor(mapped),
    createdAt: time(mapped.createdAt),
    readyAt: time(mapped.kitchenReadyAt),
  };
}

/** Plataformas que a loja pode escolher mostrar na TV (todas ligadas por padrão). */
export const COURIER_PLATFORMS = [
  { id: 'weper', label: 'Weper' },
  { id: 'ifood', label: 'iFood' },
  { id: 'food99', label: '99Food' },
  { id: 'keeta', label: 'Keeta' },
];
export const ALL_PLATFORM_IDS = COURIER_PLATFORMS.map((p) => p.id);

/** Opções de tempo máximo em Pronto (minutos). 0 = não esconde. */
export const READY_LIMITS = [10, 20, 30, 0];
export const DEFAULT_READY_LIMIT = 20;

/**
 * Pronto há mais tempo que o limite sai só da TV (a loja esqueceu de dar baixa); o pedido
 * continua igual na cozinha. Sem readyAt, fica na tela.
 */
export function isStaleReady(order, readyLimitMin, nowMs) {
  if (!readyLimitMin || order.readyAt == null || !Number.isFinite(nowMs)) return false;
  return nowMs - order.readyAt > readyLimitMin * 60000;
}

export function buildCourierBoard(
  rawOrders,
  { readyLimitMin = 0, nowMs = Date.now(), platforms = ALL_PLATFORM_IDS } = {},
) {
  const enabled = new Set(platforms);
  const every = (Array.isArray(rawOrders) ? rawOrders : [])
    .map(toCourierBoardOrder)
    .filter(Boolean);
  const all = every.filter((o) => enabled.has(o.platform));
  const byOldest = (key) => (a, b) => (a[key] ?? a.createdAt ?? 0) - (b[key] ?? b.createdAt ?? 0);
  // readyAll (todas as plataformas, sem limite de tempo) alimenta o aviso de "novo pronto":
  // mudar o filtro ou o limite não pode reanunciar pedido antigo.
  const readyAll = every.filter((o) => o.column === COURIER_COLUMNS.READY).sort(byOldest('readyAt'));
  return {
    all,
    preparing: all.filter((o) => o.column === COURIER_COLUMNS.PREPARING).sort(byOldest('createdAt')),
    readyAll,
    ready: readyAll.filter((o) => enabled.has(o.platform) && !isStaleReady(o, readyLimitMin, nowMs)),
  };
}

/**
 * Pedidos que entraram em Pronto desde a última leitura. Na primeira leitura (seen = null)
 * só memoriza, para a TV não anunciar tudo o que já estava pronto quando foi ligada.
 */
export function detectNewlyReady(readyOrders, seen) {
  const ids = new Set((readyOrders || []).map((o) => o.id));
  if (seen == null) return { fresh: [], seen: ids };
  const fresh = (readyOrders || []).filter((o) => !seen.has(o.id));
  return { fresh, seen: ids };
}

/**
 * "Pedido 0, 4, 2, pronto!": número falado dígito a dígito, como na chamada de balcão.
 * Vários de uma vez (pico): "Pedidos 0, 4, 2; 0, 4, 3; prontos!".
 */
export function readySpeechText(codes) {
  const list = (Array.isArray(codes) ? codes : [codes]).filter((code) => code != null && code !== '');
  const spoken = list.map((code) => String(code).replace(/\s+/g, '').split('').join(', '));
  if (spoken.length > 1) return `Pedidos ${spoken.join('; ')}; prontos!`;
  return `Pedido ${spoken[0] || ''}, pronto!`;
}
