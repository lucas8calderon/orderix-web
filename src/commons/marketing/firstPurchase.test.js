import { benefitHeadline, benefitRules, buildCaption, campaignLinks, simulateCampaign } from './firstPurchaseCopy';
import { ART_FORMATS, drawPromoArt, fitText } from './promoArt';


const pct = {
  rewardType: 'PERCENTAGE_DISCOUNT', discountPercentage: 10, maximumDiscountAmount: 15, minimumOrderAmount: 30, automaticApplication: true,
};

function fakeCanvas() {
  const texts = [];
  const stops = [];
  const fills = [];
  const ctx = {
    font: '16px x',
    createLinearGradient: () => ({ addColorStop(_, value) { stops.push(value); } }),
    fillRect() {}, beginPath() {}, moveTo() {}, arcTo() {}, closePath() {}, save() {}, restore() {}, clip() {}, drawImage() {}, stroke() {},
    fill() { fills.push(this.fillStyle); },
    measureText(text) { const size = Number(/(\d+)px/.exec(this.font)?.[1] || 16); return { width: String(text).length * size * 0.55 }; },
    fillText(text) { texts.push({ text, color: this.fillStyle }); },
  };
  return { canvas: { width: 0, height: 0, getContext: () => ctx }, texts, stops, fills };
}

describe('Primeira compra — textos', () => {
  it('destaque por tipo de benefício', () => {
    expect(benefitHeadline(pct)).toBe('10% OFF');
    expect(benefitHeadline({ rewardType: 'FIXED_DISCOUNT', fixedDiscountAmount: 5 })).toMatch(/R\$\s?5,00 OFF/);
    expect(benefitHeadline({ rewardType: 'FREE_DELIVERY' })).toBe('Entrega grátis');
    expect(benefitHeadline({ rewardType: 'FREE_DELIVERY', deliveryFeeCap: 5 })).toMatch(/R\$\s?5,00 OFF na entrega/);
  });

  it('regras mostram só o que está configurado', () => {
    const rules = benefitRules(pct);
    expect(rules.join(' ')).toMatch(/a partir de R\$\s?30,00/);
    expect(rules.join(' ')).toMatch(/Desconto máximo de R\$\s?15,00/);
    const noMin = benefitRules({ rewardType: 'FIXED_DISCOUNT', fixedDiscountAmount: 5, minimumOrderAmount: 0 });
    expect(noMin.join(' ')).not.toMatch(/a partir de/);
    expect(noMin.join(' ')).not.toMatch(/Desconto máximo/);
  });

  it('legenda automática se adapta ao tipo e inclui o link', () => {
    const url = 'https://www.weper.com.br/delivery/loja?campaign=primeira-compra&utm_source=instagram&utm_medium=social';
    const caption = buildCaption(pct, { storeName: 'Weper Burger', url });
    expect(caption).toContain('10% DE DESCONTO NA SUA PRIMEIRA COMPRA');
    expect(caption).toContain(url);
    expect(caption).toContain('aplicado automaticamente');
    expect(caption).toMatch(/desconto máximo de R\$\s?15,00/i);
    const gift = buildCaption({ rewardType: 'FREE_PRODUCT', rewardProductName: 'Batata frita', minimumOrderAmount: 0, automaticApplication: false }, {});
    expect(gift).toContain('BATATA FRITA GRÁTIS');
    expect(gift).not.toMatch(/a partir de/);
    expect(gift).toContain('ativar o benefício no carrinho');
    expect(buildCaption({ rewardType: 'FREE_DELIVERY', minimumOrderAmount: 0 }, {})).toContain('ENTREGA GRÁTIS');
  });

  it('links por canal com utm, sem nenhum parâmetro de desconto', () => {
    const links = campaignLinks('https://x.com/delivery/loja');
    expect(links.map((l) => l.key)).toEqual(['instagram', 'facebook', 'tiktok', 'qrcode', 'generic']);
    expect(links[0].url).toBe('https://x.com/delivery/loja?campaign=primeira-compra&utm_source=instagram&utm_medium=social');
    links.forEach((l) => expect(l.url).not.toMatch(/discount|cupom|coupon/));
  });

  it('simulador do exemplo e alerta de orçamento', () => {
    const r = simulateCampaign({ customers: 50, averageTicket: 45, marginPercent: 30 }, { ...pct, budgetLimit: 200 });
    expect(r.gross).toBe(2250);
    expect(r.investment).toBe(225);
    expect(r.net).toBe(2025);
    expect(r.perCustomer).toBe(4.5);
    expect(r.overBudget).toBe(true);
    expect(r.coveredCustomers).toBe(44);
    expect(simulateCampaign({ customers: 10, averageTicket: 300 }, pct).perCustomer).toBe(15);
    expect(simulateCampaign({ customers: 10, averageTicket: 20 }, pct).investment).toBe(0);
  });
});

describe('Primeira compra — artes', () => {
  it.each(ART_FORMATS.map((f) => [f.key, f.width, f.height]))('formato %s sai em %ix%i', (key, w, h) => {
    const { canvas } = fakeCanvas();
    drawPromoArt(canvas, { template: 'promo', format: key, campaign: pct, storeName: 'Weper Burger', color: '#FACC15' });
    expect(canvas.width).toBe(w);
    expect(canvas.height).toBe(h);
  });

  it('cada modelo traz loja, benefício, chamada e rodapé', () => {
    ['launch', 'promo', 'product'].forEach((template) => {
      const { canvas, texts } = fakeCanvas();
      const drawn = drawPromoArt(canvas, { template, format: 'feed', campaign: pct, storeName: 'Weper Burger', color: '#FACC15' });
      expect(drawn).toContain('Weper Burger');
      expect(drawn.join(' ')).toMatch(/10% OFF/);
      expect(drawn).toContain('Peça pelo nosso delivery');
      expect(drawn).toContain('Desenvolvido por Weper');
      expect(texts.length).toBeGreaterThan(4);
    });
  });

  it('fundo é branco por padrão, com botão na cor da loja e textos legíveis', () => {
    const { canvas, stops, fills, texts } = fakeCanvas();
    drawPromoArt(canvas, { template: 'promo', format: 'feed', campaign: pct, storeName: 'Weper Burger', color: '#2563EB' });
    expect(stops[0]).toBe('rgb(255,255,255)');
    expect(fills).toContain('#2563EB');
    expect(texts.find((t) => t.text === 'Peça pelo nosso delivery').color).toBe('#ffffff');
    expect(texts.find((t) => t.text === 'Weper Burger').color).toBe('#111827');
  });

  it('a loja pode escolher outra cor de fundo', () => {
    const { canvas, stops, texts } = fakeCanvas();
    drawPromoArt(canvas, { template: 'launch', format: 'square', campaign: pct, storeName: 'Weper Burger', color: '#2563EB', background: '#0F172A' });
    expect(stops[0]).toBe('rgb(15,23,42)');
    expect(texts.find((t) => t.text === 'Weper Burger').color).toBe('#ffffff');
    expect(texts.find((t) => t.text === 'Peça pelo nosso delivery').color).toBe('#0F172A');
  });

  it('texto longo reduz a fonte até caber, sem passar da largura', () => {
    const { canvas } = fakeCanvas();
    const ctx = canvas.getContext();
    const fitted = fitText(ctx, 'Nosso delivery está de cara nova e cheio de novidades para você', { maxWidth: 900, maxLines: 2, size: 120, minSize: 40 });
    expect(fitted.lines.length).toBeLessThanOrEqual(2);
    fitted.lines.forEach((line) => expect(line.length * fitted.size * 0.55).toBeLessThanOrEqual(900));
  });
});
