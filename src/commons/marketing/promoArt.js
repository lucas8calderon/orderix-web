/*
 * Artes promocionais do Weper Primeira Compra desenhadas em Canvas 2D (sem API paga nem serviço
 * externo). O PNG sai no tamanho exato do formato. Imagens do catálogo precisam permitir CORS para
 * entrar no PNG; quando não permitem, a arte sai sem a foto e o painel avisa.
 */
import { benefitHeadline, benefitRules } from './firstPurchaseCopy';

export const ART_FORMATS = [
  { key: 'feed', label: 'Instagram Feed', width: 1080, height: 1350 },
  { key: 'stories', label: 'Instagram Stories', width: 1080, height: 1920 },
  { key: 'square', label: 'Publicação quadrada', width: 1080, height: 1080 },
];

export const ART_TEMPLATES = [
  { key: 'launch', label: 'Lançamento do delivery' },
  { key: 'promo', label: 'Foco na promoção' },
  { key: 'product', label: 'Foco no produto' },
];

export function formatByKey(key) {
  return ART_FORMATS.find((f) => f.key === key) || ART_FORMATS[0];
}

export function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return { r: 37, g: 99, b: 235 };
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/** Fundo padrão das artes. A loja pode trocar por qualquer cor no painel. */
export const DEFAULT_ART_BACKGROUND = '#FFFFFF';

export function isLightColor(hex) {
  const { r, g, b } = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6;
}

export function contrastText(hex) {
  const { r, g, b } = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#111827' : '#ffffff';
}

/** Quebra o texto em linhas que cabem em maxWidth; reduz a fonte até caber em maxLines. */
export function fitText(ctx, text, { maxWidth, maxLines, size, minSize = 28, weight = 800, family = 'Inter, Roboto, Arial, sans-serif' }) {
  let current = size;
  while (current >= minSize) {
    ctx.font = `${weight} ${current}px ${family}`;
    const lines = wrap(ctx, text, maxWidth);
    if (lines.length <= maxLines) return { lines, size: current };
    current -= 4;
  }
  ctx.font = `${weight} ${minSize}px ${family}`;
  return { lines: wrap(ctx, text, maxWidth).slice(0, maxLines), size: minSize };
}

function wrap(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  words.forEach((word) => {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth || !line) line = test;
    else { lines.push(line); line = word; }
  });
  if (line) lines.push(line);
  return lines;
}

export function drawLines(ctx, fitted, x, y, { align = 'left', color, lineHeight = 1.12, weight = 800 }) {
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.font = `${weight} ${fitted.size}px Inter, Roboto, Arial, sans-serif`;
  fitted.lines.forEach((line, i) => ctx.fillText(line, x, y + i * fitted.size * lineHeight));
  return y + fitted.lines.length * fitted.size * lineHeight;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCover(ctx, img, x, y, w, h, radius) {
  if (!img) return;
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.save();
  roundRect(ctx, x, y, w, h, radius);
  ctx.clip();
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  ctx.restore();
}

/**
 * Desenha a arte. Retorna a lista de textos desenhados (usada nos testes para conferir dados).
 * images: HTMLImageElement[] já carregadas (podem faltar); logo e qr idem.
 */
export function drawPromoArt(canvas, {
  template, format, campaign, storeName, color, background = DEFAULT_ART_BACKGROUND, images = [], logo, qr, url,
}) {
  const { width, height } = formatByKey(format);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const brand = /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#2563EB';
  const bg = /^#[0-9a-f]{6}$/i.test(background || '') ? background : DEFAULT_ART_BACKGROUND;
  const lightBg = isLightColor(bg);
  // Texto comum: contraste com o fundo. Títulos usam a cor da loja quando ela aparece bem no fundo.
  const onBrand = contrastText(bg);
  const titleColor = lightBg && !isLightColor(brand) ? brand : onBrand;
  // Botão: cor da loja sobre fundo claro; sobre fundo escuro, botão claro com texto na cor do fundo.
  const ctaFill = lightBg ? brand : onBrand;
  const ctaText = lightBg ? contrastText(brand) : bg;
  const pad = 80;
  const drawn = [];
  const text = (value) => { drawn.push(value); return value; };

  // Fundo: cor escolhida com leve degradê (bem suave nas cores claras, para o branco seguir branco).
  const { r, g, b } = hexToRgb(bg);
  const shade = lightBg ? 0.96 : 0.72;
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, `rgb(${r},${g},${b})`);
  grad.addColorStop(1, `rgb(${Math.round(r * shade)},${Math.round(g * shade)},${Math.round(b * shade)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  let y = pad;
  // Cabeçalho: logo + nome da loja.
  if (logo) {
    drawCover(ctx, logo, pad, y, 120, 120, 28);
  }
  const nameFit = fitText(ctx, text(storeName || 'Nosso delivery'), { maxWidth: width - pad * 2 - (logo ? 150 : 0), maxLines: 2, size: 46, minSize: 30 });
  drawLines(ctx, nameFit, pad + (logo ? 150 : 0), y + (logo ? 60 - (nameFit.lines.length * nameFit.size * 1.12) / 2 : 0), { color: onBrand });
  y += 170;

  const headline = benefitHeadline(campaign);
  const rules = benefitRules(campaign);
  const footerH = 130;
  const qrSize = format === 'square' ? 0 : 230;

  if (template === 'launch') {
    const t1 = fitText(ctx, text('Nosso delivery está de cara nova!'), { maxWidth: width - pad * 2, maxLines: 3, size: 92, minSize: 56 });
    y = drawLines(ctx, t1, pad, y, { color: titleColor }) + 30;
    const sub = campaign?.rewardType === 'FREE_PRODUCT'
      ? `Ganhe ${campaign.rewardProductName || 'um brinde'} no seu primeiro pedido.`
      : `Ganhe ${headline} no seu primeiro pedido.`;
    const t2 = fitText(ctx, text(sub), { maxWidth: width - pad * 2, maxLines: 3, size: 58, minSize: 36, weight: 600 });
    y = drawLines(ctx, t2, pad, y, { color: onBrand, weight: 600 }) + 40;
  } else if (template === 'promo') {
    const big = fitText(ctx, text(headline), { maxWidth: width - pad * 2, maxLines: 2, size: format === 'square' ? 190 : 230, minSize: 90, weight: 900 });
    y = drawLines(ctx, big, pad, y, { color: titleColor, weight: 900, lineHeight: 1.0 }) + 20;
    const sub = fitText(ctx, text('Na sua primeira compra.'), { maxWidth: width - pad * 2, maxLines: 2, size: 66, minSize: 40, weight: 700 });
    y = drawLines(ctx, sub, pad, y, { color: onBrand, weight: 700 }) + 40;
  } else {
    const t = fitText(ctx, text(campaign?.rewardType === 'FREE_PRODUCT' ? `${campaign.rewardProductName || 'Brinde'} grátis` : `${headline} na primeira compra`),
      { maxWidth: width - pad * 2, maxLines: 2, size: 84, minSize: 50, weight: 900 });
    y = drawLines(ctx, t, pad, y, { color: titleColor, weight: 900 }) + 30;
  }

  // Imagens reais do catálogo (nunca fictícias). Área central restante.
  const imagesBottom = height - footerH - (qrSize ? qrSize + 60 : 0) - 150;
  const imgH = Math.max(0, imagesBottom - y);
  const usable = images.filter(Boolean);
  if (imgH > 160 && usable.length) {
    if (template === 'product' || usable.length === 1) {
      drawCover(ctx, usable[0], pad, y, width - pad * 2, imgH, 40);
    } else {
      const n = Math.min(3, usable.length);
      const gap = 24;
      const w = (width - pad * 2 - gap * (n - 1)) / n;
      for (let i = 0; i < n; i += 1) drawCover(ctx, usable[i], pad + i * (w + gap), y, w, imgH, 32);
    }
    y += imgH + 40;
  } else {
    y = Math.max(y, imagesBottom) + 40;
  }

  // Regras essenciais.
  const rulesLine = rules.filter((rule) => !rule.startsWith('Válido para a primeira')).join(' ');
  if (rulesLine) {
    const rf = fitText(ctx, text(rulesLine), { maxWidth: width - pad * 2 - (qrSize ? qrSize + 40 : 0), maxLines: 3, size: 32, minSize: 24, weight: 500 });
    drawLines(ctx, rf, pad, y, { color: onBrand, weight: 500, lineHeight: 1.25 });
  }

  // Chamada para ação + QR / link.
  const ctaY = height - footerH - (qrSize ? qrSize - 40 : 0) - 10;
  const ctaW = width - pad * 2 - (qrSize ? qrSize + 40 : 0);
  ctx.fillStyle = ctaFill;
  roundRect(ctx, pad, ctaY, ctaW, 110, 55);
  ctx.fill();
  const cta = fitText(ctx, text('Peça pelo nosso delivery'), { maxWidth: ctaW - 60, maxLines: 1, size: 44, minSize: 28 });
  drawLines(ctx, cta, pad + ctaW / 2, ctaY + (110 - cta.size) / 2, { color: ctaText, align: 'center' });
  if (qrSize && qr) {
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, width - pad - qrSize, ctaY - (qrSize - 110), qrSize, qrSize, 24);
    ctx.fill();
    if (lightBg) {
      ctx.strokeStyle = 'rgba(17,24,39,.14)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.drawImage(qr, width - pad - qrSize + 15, ctaY - (qrSize - 110) + 15, qrSize - 30, qrSize - 30);
  }
  if (!qrSize && url) {
    const host = url.replace(/^https?:\/\//, '').split('?')[0];
    const uf = fitText(ctx, text(host), { maxWidth: width - pad * 2, maxLines: 1, size: 30, minSize: 20, weight: 600 });
    drawLines(ctx, uf, width / 2, ctaY - 50, { color: onBrand, align: 'center', weight: 600 });
  }

  // Rodapé discreto.
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = onBrand;
  ctx.font = '500 26px Inter, Roboto, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text('Desenvolvido por Weper'), width / 2, height - 40);
  ctx.globalAlpha = 1;
  return drawn;
}

/** Carrega imagem com CORS. Resolve null se falhar (a arte sai sem ela). */
export function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) { resolve(null); return; }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
