import { contrastText, drawLines, fitText, formatByKey, hexToRgb, isLightColor, roundRect } from '../../../commons/marketing/promoArt';
import { formatMoney } from '../../billing/subscriptionBillingModel';
import { formatPercent, monthName } from './growthCopy';
import { dayInWords, shortDay, timeWithWeper } from './recapCopy';

export const MAX_INDICATORS = 4;
export const ART_COLOR = '#1D4ED8';
export const THANKS = 'Obrigado por fazer parte da nossa história!';
const DEFAULTS = 3;

const plain = (value) => Number(value).toLocaleString('pt-BR');
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * O que a loja pode pôr na arte. "sensitive" nasce desmarcado: dinheiro, ticket, crescimento e metas só entram
 * quando a loja escolhe. Dado de cliente nunca está aqui, só contagens.
 */
export function artIndicators({ recap }) {
  const { product, customers, bestDay, bestMonth, peak, achievements, goal, goals } = recap;
  return [
    { key: 'orders', label: 'Pedidos', value: plain(recap.orders), text: recap.orders === 1 ? 'pedido preparado com carinho' : 'pedidos preparados com carinho' },
    product && { key: 'product', label: 'Produto mais vendido', value: plain(product.quantity), text: `${product.quantity === 1 ? 'unidade vendida' : 'unidades vendidas'} de ${product.name}` },
    customers?.returning > 0 && { key: 'returning', label: 'Clientes que voltaram', value: plain(customers.returning), text: customers.returning === 1 ? 'cliente que voltou para mais' : 'clientes que voltaram para mais' },
    customers?.fresh > 0 && { key: 'fresh', label: 'Clientes novos', value: plain(customers.fresh), text: customers.fresh === 1 ? 'cliente novo por aqui' : 'clientes novos por aqui' },
    bestMonth && { key: 'bestMonth', label: 'Melhor mês', value: capital(monthName(bestMonth.month)), text: 'foi o nosso melhor mês' },
    bestDay && { key: 'bestDay', label: 'Melhor dia', value: dayInWords(bestDay.date), text: 'foi o nosso melhor dia' },
    peak && { key: 'peak', label: 'Horário favorito', value: `${peak.fromHour}h às ${peak.toHour}h`, text: 'o horário favorito dos nossos clientes' },
    achievements?.length > 0 && { key: 'achievements', label: 'Conquistas', value: plain(achievements.length), text: achievements.length === 1 ? 'conquista desbloqueada' : 'conquistas desbloqueadas' },
    Number(recap.revenue) > 0 && { key: 'revenue', label: 'Faturamento', value: formatMoney(recap.revenue), text: 'em vendas', sensitive: true },
    recap.averageTicket && { key: 'averageTicket', label: 'Ticket médio', value: formatMoney(recap.averageTicket), text: 'de ticket médio', sensitive: true },
    Number(recap.change) > 0 && { key: 'change', label: 'Crescimento', value: `+${formatPercent(recap.change)}`, text: 'de crescimento em vendas', sensitive: true },
    goal && { key: 'goal', label: 'Meta mensal', value: formatPercent(goal.percent), text: 'da nossa meta mensal', sensitive: true },
    goals?.reached > 0 && { key: 'goals', label: 'Metas alcançadas', value: plain(goals.reached), text: goals.reached === 1 ? 'meta alcançada' : 'metas alcançadas', sensitive: true },
  ].filter(Boolean);
}

export function defaultIndicators(rows) {
  return rows.filter((row) => !row.sensitive).slice(0, DEFAULTS).map((row) => row.key);
}

export function artTitle({ kind, recap }) {
  if (kind === 'WEEK') return ['Nossa semana', `${shortDay(recap.from)} a ${shortDay(recap.to)}`];
  if (kind === 'YEAR') return ['Nosso ano', recap.from.slice(0, 4)];
  if (kind === 'ANNIVERSARY') return ['Estamos em festa!', `${timeWithWeper(recap.anniversary)} com a Weper`];
  return ['Nossa retrospectiva', `${capital(monthName(recap.from))} de ${recap.from.slice(0, 4)}`];
}

/** Medidas de cada formato. Nos stories, o topo e a base ficam sob os botões do aplicativo. */
const LAYOUT = {
  stories: { top: 250, bottom: 250, logo: 170, name: 38, title: 92, period: 44, hero: 300, heroText: 46, value: 84, text: 34, thanks: 38, confetti: 34 },
  feed: { top: 100, bottom: 84, logo: 130, name: 34, title: 76, period: 38, hero: 230, heroText: 40, value: 68, text: 31, thanks: 34, confetti: 26 },
  square: { top: 64, bottom: 56, logo: 100, name: 30, title: 60, period: 32, hero: 160, heroText: 34, value: 54, text: 28, thanks: 30, confetti: 22 },
};
const YELLOW = '#FBBF24';
const SIGNATURE = 'Weper · Do pedido ao resultado · www.weper.com.br';

/** Quebra em linhas de largura parecida, para não sobrar uma palavra sozinha embaixo. */
function balanced(ctx, text, options) {
  let best = fitText(ctx, text, options);
  if (best.lines.length < 2) return best;
  for (let maxWidth = options.maxWidth - 16; maxWidth > options.maxWidth / 2; maxWidth -= 16) {
    const next = fitText(ctx, text, { ...options, maxWidth, size: best.size, maxLines: 99 });
    if (next.lines.length > best.lines.length || next.lines.some((row) => ctx.measureText(row).width > maxWidth)) break;
    best = next;
  }
  return best;
}

/** Cores do confete: sempre as da própria arte, mais o amarelo quando ele aparece no fundo. */
function confettiColors(background, accent) {
  if (!isLightColor(background)) return ['#ffffff', YELLOW, 'rgba(255,255,255,0.4)'];
  const { r, g, b } = hexToRgb(background);
  if (Math.min(r, g, b) < 225) return ['#ffffff', contrastText(background), 'rgba(255,255,255,0.6)'];
  const main = isLightColor(accent) ? ART_COLOR : accent;
  const rgb = hexToRgb(main);
  return [main, YELLOW, `rgba(${rgb.r},${rgb.g},${rgb.b},0.3)`];
}

/**
 * Confete nas bordas, mais denso no topo. O sorteio é fixo por formato (a prévia não muda a cada clique)
 * e nenhuma peça encosta em texto ou logo.
 */
function drawConfetti(ctx, { width, height, amount, boxes, colors }) {
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const placed = [];
  for (let tries = 0; tries < 1500 && placed.length < amount; tries += 1) {
    const x = random() * width;
    const y = random() ** 1.7 * height;
    const size = 16 + random() * 16;
    const turn = random() * Math.PI;
    const edge = Math.abs(x - width / 2) / (width / 2);
    const middle = y > height * 0.2 && y < height * 0.86;
    const free = !boxes.some((box) => x > box.left - 48 && x < box.right + 48 && y > box.top - 48 && y < box.bottom + 48)
      && !placed.some((other) => Math.hypot(other.x - x, other.y - y) < 92);
    if (free && edge > (middle ? 0.86 : 0.3)) {
      const kind = placed.length % 3;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.fillStyle = colors[Math.floor(placed.length / 3 + kind) % colors.length];
      ctx.strokeStyle = ctx.fillStyle;
      if (kind === 0) {
        roundRect(ctx, -size / 2, -size / 4, size, size / 2, 3);
        ctx.fill();
      } else if (kind === 1) {
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.32, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-size, 0);
        ctx.bezierCurveTo(-size / 2, -size, size / 2, size, size, 0);
        ctx.stroke();
      }
      ctx.restore();
      placed.push({ x, y });
    }
  }
}

/** Logo inteira, sem corte, sobre um cartão branco: funciona com fundo transparente e com qualquer cor. */
function drawLogo(ctx, logo, centerX, y, size) {
  const width = Math.min(size * 2, size * Math.max(1, logo.width / logo.height));
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, centerX - width / 2, y, width, size, size * 0.2);
  ctx.fill();
  const inner = size * 0.82;
  const scale = Math.min((width - size + inner) / logo.width, inner / logo.height);
  const w = logo.width * scale;
  const h = logo.height * scale;
  ctx.drawImage(logo, centerX - w / 2, y + (size - h) / 2, w, h);
  return { left: centerX - width / 2, right: centerX + width / 2, top: y, bottom: y + size };
}

/**
 * Desenha a arte no tamanho exato do formato e devolve os textos, na ordem, para a descrição da prévia.
 * O primeiro indicador é o destaque; os outros ficam em colunas abaixo dele.
 */
export function drawRecapArt(canvas, { view, format, indicators, storeName, logo, background = ART_COLOR, accent = ART_COLOR }) {
  const { width, height } = formatByKey(format);
  const size = LAYOUT[format];
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const ink = contrastText(background);
  const center = width / 2;
  const full = width - 160;
  const drawn = [];
  const boxes = [];
  const line = (value, y, { size: fontSize, x = center, maxWidth = full, maxLines = 1, minSize = 24, weight = 700, lineHeight = 1.2, alpha = 1 }) => {
    drawn.push(value);
    const fitted = balanced(ctx, value, { maxWidth, maxLines, size: fontSize, minSize, weight });
    const half = Math.max(0, ...fitted.lines.map((row) => ctx.measureText(row).width)) / 2;
    ctx.globalAlpha = alpha;
    const next = drawLines(ctx, fitted, x, y, { align: 'center', color: ink, weight, lineHeight });
    ctx.globalAlpha = 1;
    boxes.push({ left: x - half, right: x + half, top: y, bottom: next });
    return next;
  };

  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  let y = indicators.length === 0 ? height * 0.3 : size.top;
  if (logo) {
    boxes.push(drawLogo(ctx, logo, center, y, size.logo));
    y += size.logo + size.name * 0.6;
  }
  const [title, period] = artTitle(view);
  y = line(storeName, y, { size: size.name, maxLines: 2, weight: 600, alpha: 0.8 }) + size.name * 0.5;
  y = line(title, y, { size: size.title, lineHeight: 1.1 });
  y = line(period, y, { size: size.period, weight: 500, alpha: 0.8 });

  const signature = height - size.bottom - 24;
  const thanks = signature - size.thanks * 1.9;
  const [hero, ...others] = indicators;
  if (hero) {
    const gap = 32;
    const column = (full - gap * (others.length - 1)) / Math.max(1, others.length);
    // Um tamanho só para todas as colunas: o do valor mais comprido.
    const value = Math.min(size.value, ...others.map((row) => fitText(ctx, row.value, { maxWidth: column, maxLines: 1, size: size.value, minSize: 28, weight: 700 }).size));
    const heroSize = fitText(ctx, hero.value, { maxWidth: full, maxLines: 1, size: size.hero, minSize: 60, weight: 700 }).size;
    const below = others.length ? size.heroText * 1.6 + value * 1.15 + size.text * 1.2 * 3 : 0;
    const block = heroSize + size.heroText * 1.3 + below;
    let top = y + Math.max(size.period * 0.5, (thanks - y - block) / 2);
    top = line(hero.value, top, { size: heroSize, minSize: 60, lineHeight: 1 });
    top = line(hero.text, top, { size: size.heroText, weight: 500 }) + size.heroText * 1.5;
    others.forEach((row, index) => {
      const x = 80 + column / 2 + index * (column + gap);
      const next = line(row.value, top, { size: value, x, maxWidth: column, lineHeight: 1.15 });
      line(row.text, next, { size: size.text, x, maxWidth: Math.min(column, 400), maxLines: 3, minSize: 22, weight: 500, alpha: 0.85 });
    });
  }

  line(THANKS, thanks, { size: size.thanks, weight: 600 });
  line(SIGNATURE, signature, { size: 24, weight: 500, alpha: 0.7 });
  drawConfetti(ctx, { width, height, amount: size.confetti, boxes, colors: confettiColors(background, accent) });
  return drawn;
}
