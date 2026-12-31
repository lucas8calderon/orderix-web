import { applyRemotePlans } from '../../config/pricingTiers';
import { setConsent } from '../../analytics/analyticsConsent';
import { calculateSavings, maskMoney, parseMoney, parsePercent, salesBand } from './savings';
import { EXPERIMENTS, resolveExperiment } from './experiments';
import { CAMPAIGN_IDS, buildFaqs, controlPoints, deliveryOptions, resolveCampaign, resolveSegment, whatsappPoints } from './salesContent';
import { SALES_FEATURES, channelNames } from './salesFeatures';
import { backToSalesUrl, leadSource, signupUrl } from './salesUrl';

const OFF = { food99: 'off', keeta: 'off', gatilhos: 'off', dre: 'off', entregadorParceiro: 'off' };
const ON = { food99: 'on', keeta: 'on', gatilhos: 'on', dre: 'on', entregadorParceiro: 'on' };

beforeEach(() => { window.localStorage.clear(); window.sessionStorage.clear(); });

describe('calculadora', () => {
  test('confere com o exemplo da proposta', () => {
    const result = calculateSavings({ appSales: 10000, commission: 15, migration: 30 });
    expect(result).toMatchObject({ currentCommission: 1500, gross: 450, grossYear: 5400, net: 380.1 });
    expect(result.plan.code).toBe('PLAN_02');
  });
  test('desconta módulo, tarifa e entrega, e usa o faturamento total para o plano', () => {
    const result = calculateSavings({ appSales: 10000, commission: 15, migration: 30, totalRevenue: 20000, connectPrice: 19.99, paymentFee: 1, deliveryCost: 100 });
    expect(result.plan.code).toBe('PLAN_04');
    expect(result.paymentCost).toBe(30);
    expect(result.net).toBe(170.11);
  });
  test('mostra prejuízo e aguenta campos vazios ou absurdos', () => {
    expect(calculateSavings({ appSales: 1000, commission: 10, migration: 10 }).net).toBe(-29.9);
    expect(calculateSavings({}).net).toBe(-39.9);
    expect(calculateSavings({ appSales: 1000, commission: 900, migration: 900 }).gross).toBe(1000);
    expect(calculateSavings({ appSales: 20000, totalRevenue: 100 }).plan.code).toBe('PLAN_04');
  });
  test('segue o preço do servidor', () => {
    applyRemotePlans([{ code: 'PLAN_01', name: 'Inicial', minRevenue: 0, maxRevenue: 50000, monthlyPrice: 50 }]);
    expect(calculateSavings({ appSales: 10000, commission: 15, migration: 30 }).net).toBe(400);
  });
  test('lê valores em português e envia só a faixa', () => {
    expect(parseMoney('R$ 10.000,50')).toBe(10000.5);
    expect(maskMoney('0010000')).toBe('10.000');
    expect(maskMoney('')).toBe('');
    expect(parsePercent('15,5')).toBe(15.5);
    expect(parsePercent('250')).toBe(100);
    expect([4000, 15000, 50000, 50001].map(salesBand)).toEqual(['ate_4_mil', '4_a_15_mil', '15_a_50_mil', 'acima_de_50_mil']);
  });
});

describe('campanhas e disponibilidade', () => {
  test('cada campanha tem título próprio e todas as seções; desconhecida abre a geral', () => {
    const base = [...resolveCampaign('').order].sort();
    const titles = CAMPAIGN_IDS.map((id) => {
      const campaign = resolveCampaign(`?campanha=${id}`);
      expect(campaign.id).toBe(id);
      expect([...campaign.order].sort()).toEqual(base);
      expect(campaign.video.file).toBeTruthy();
      return campaign.title;
    });
    expect(new Set(titles).size).toBe(CAMPAIGN_IDS.length);
    ['?campanha=xyz', '?campanha=constructor', ''].forEach((search) => expect(resolveCampaign(search).id).toBe('geral'));
    expect(resolveSegment('?segmento=toString').image).toBe('');
    expect(resolveSegment('?segmento=pizzaria').main).toBe('a pizza');
  });
  test('99Food, Keeta e gatilhos aparecem com aviso; DRE e entregador parceiro não aparecem', () => {
    expect(channelNames()).toBe('iFood, 99Food e Keeta');
    expect(resolveCampaign('?campanha=integracoes').videoNote).toMatch(/liberação da própria plataforma/);
    expect(resolveCampaign('?campanha=whatsapp').videoNote).toMatch(/liberados loja a loja/);
    const text = JSON.stringify([buildFaqs('R$ 19,99'), controlPoints(), deliveryOptions(), whatsappPoints()]);
    expect(text).toMatch(/99Food e Keeta dependem da liberação/);
    expect(text).not.toMatch(/margem|entregador parceiro/);
    expect(SALES_FEATURES).toMatchObject({ dre: 'off', entregadorParceiro: 'off' });
  });
  test('as chaves ligam e desligam texto, vídeo e pergunta', () => {
    expect(channelNames(OFF)).toBe('iFood');
    expect(resolveCampaign('?campanha=integracoes', OFF).title).toBe('iFood, salão e delivery próprio na mesma cozinha');
    expect(resolveCampaign('?campanha=integracoes', OFF).video.file).toBe('operacao-completa');
    expect(JSON.stringify([buildFaqs('', OFF), whatsappPoints(OFF)])).not.toMatch(/99Food|Keeta|30 dias/);
    expect(resolveCampaign('?campanha=integracoes', ON).videoNote).toBe('');
    expect(JSON.stringify([controlPoints(ON), deliveryOptions(ON)])).toMatch(/margem.*entregador parceiro/);
  });
});

describe('origem e testes A/B', () => {
  test('a contratação recebe plano, módulo, campanha, UTMs e parceiro, sem lixo da URL', () => {
    const url = new URL(signupUrl({
      planCode: 'PLAN_02', leadToken: 'tok', connect: true,
      search: '?campanha=delivery&utm_source=instagram&utm_medium=paid_social&utm_campaign=x&utm_content=a@b.com&fbclid=1&ref=ANA10',
    }), 'https://x');
    expect(url.pathname).toBe('/contratar');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      plan: 'PLAN_02', lead: 'tok', connect: '1', campanha: 'delivery', utm_source: 'instagram', utm_medium: 'paid_social', utm_campaign: 'x', de: 'vendas', ref: 'ANA10',
    });
    expect(backToSalesUrl(url.searchParams)).toBe('/vendas?utm_source=instagram&utm_medium=paid_social&utm_campaign=x&campanha=delivery#plans');
  });
  test('a origem cabe no campo do CRM', () => {
    expect(leadSource('delivery', { id: '', variant: 'a' })).toBe('vendas:delivery:a');
    CAMPAIGN_IDS.forEach((id) => EXPERIMENTS.forEach((item) => expect(leadSource(id, { id: item.id, variant: 'b' })).toBe(`vendas:${id}:${item.id}-b`)));
  });
  test('desligados no início; ligado, fixa a versão do visitante; conferência manual não conta', () => {
    expect(EXPERIMENTS.some((item) => item.active)).toBe(false);
    expect(resolveExperiment('')).toEqual({ id: '', variant: 'a', counts: false });
    expect(resolveExperiment('?teste=titulo&variante=b')).toEqual({ id: 'titulo', variant: 'b', counts: false });
    const running = [{ id: 'titulo', active: true, variants: ['a', 'b'] }];
    expect(resolveExperiment('', running, () => 0.9).variant).toBe('b');
    expect(resolveExperiment('', running, () => 0).variant).toBe('b');
    expect(window.localStorage.length).toBe(0);
    setConsent('accepted');
    resolveExperiment('', running, () => 0);
    expect(window.localStorage.getItem('weper.vendas.teste.titulo')).toBe('b');
  });
});
