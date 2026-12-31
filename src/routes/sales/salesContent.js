/**
 * Textos da página de vendas, por campanha e por segmento.
 * Origem e regras: docs/landing-conversao/ESTRATEGIA.md. Preço nunca entra aqui: vem do servidor.
 */
import { SITE_VIDEOS } from '../home/components/SiteVideo';
import { CHANNEL_NOTE } from '../billing/addons/weperConnectModel';
import imgCashier from '../../assets/images/landing/features/salao-pdv.webp';
import imgKitchen from '../../assets/images/landing/features/cozinha-novo.webp';
import imgDashboard from '../../assets/images/landing/features/gestao-dashboard.webp';
import { SALES_FEATURES, channelNames, channelsNeedNotice, isShown, needsNotice } from './salesFeatures';

export const WINBACK_NOTE = 'Os lembretes são liberados loja a loja e só vão para quem autorizou receber ofertas.';

const SCREENS = {
  cashier: { src: imgCashier, width: 1600, height: 1000, alt: 'Tela do caixa da Weper: produtos do balcão e o pedido pronto para cobrar' },
  kitchen: { src: imgKitchen, width: 1500, height: 1040, alt: 'Painel da cozinha da Weper com pedidos do salão, da comanda e do delivery' },
  dashboard: { src: imgDashboard, width: 1600, height: 1000, alt: 'Painel da Weper com faturamento, número de pedidos, ticket médio e vendas por horário. Valores de exemplo' },
};

export const DEFAULT_CTA = 'Quero aumentar minhas vendas';

const BASE_ORDER = ['pains', 'calculator', 'growth', 'connect', 'delivery', 'control', 'compare', 'onboarding', 'proof'];

const CAMPAIGNS = {
  geral: {
    hook: '',
    title: 'Venda mais, pague menos comissão e tenha o controle do seu restaurante',
    titleB: 'Pare de deixar parte de cada venda no aplicativo',
    text: 'Tenha seu próprio delivery, receba os pedidos do salão e do iFood na mesma cozinha e acompanhe suas vendas em um só sistema.',
    cta: DEFAULT_CTA,
    ctaB: 'Ver planos e preços',
    video: 'operacao',
    screen: 'cashier',
    order: BASE_ORDER,
  },
  delivery: {
    hook: 'Cansado de pagar comissões?',
    title: 'Venda direto para o seu cliente, sem comissão por pedido',
    titleB: 'Quanto da sua venda fica no aplicativo todo mês?',
    text: 'O cliente abre o link da sua loja, escolhe e paga. O pedido entra na sua cozinha e o dinheiro vai para a conta da loja.',
    cta: 'Quero meu delivery próprio',
    ctaB: 'Ver planos e preços',
    video: 'pedido',
    screen: 'kitchen',
    order: ['calculator', 'growth', 'delivery', 'pains', 'connect', 'control', 'compare', 'onboarding', 'proof'],
  },
  whatsapp: {
    hook: 'Seus clientes deixaram de comprar?',
    title: 'Responda na hora e dê um motivo para o cliente voltar',
    titleB: 'Seu WhatsApp responde enquanto você cozinha',
    text: 'Quem chama recebe o link do seu cardápio. Quem pede é avisado em cada etapa e junta selos para ganhar um brinde.',
    cta: 'Quero vender pelo WhatsApp',
    ctaB: 'Ver planos e preços',
    video: 'whatsapp',
    screen: 'kitchen',
    withConnect: true,
    order: ['connect', 'growth', 'pains', 'calculator', 'delivery', 'control', 'compare', 'onboarding', 'proof'],
  },
  integracoes: {
    hook: 'Vários aplicativos abertos ao mesmo tempo?',
    title: (channels) => `${channels}, salão e delivery próprio na mesma cozinha`,
    titleB: 'Todos os pedidos em uma tela só',
    text: 'O pedido do aplicativo entra ao lado do seu delivery, das mesas e do balcão. Ninguém precisa digitar de novo.',
    cta: 'Quero juntar meus pedidos',
    ctaB: 'Ver planos e preços',
    video: 'multicanal',
    screen: 'kitchen',
    withConnect: true,
    ordersFirst: true,
    order: ['connect', 'compare', 'pains', 'calculator', 'growth', 'delivery', 'control', 'onboarding', 'proof'],
  },
  gestao: {
    hook: 'Você sabe como está o seu mês?',
    title: 'Saiba quanto vendeu, o que mais saiu e quanto falta para a meta',
    titleB: 'Saiba como está o mês antes de ele acabar',
    text: 'Cada venda do salão, do balcão e do delivery entra no mesmo painel, sem planilha para somar no fim do dia.',
    cta: 'Quero ter o controle',
    ctaB: 'Ver planos e preços',
    video: 'meta',
    screen: 'dashboard',
    order: ['control', 'compare', 'pains', 'growth', 'calculator', 'connect', 'delivery', 'onboarding', 'proof'],
  },
};

export const CAMPAIGN_IDS = Object.keys(CAMPAIGNS);

/** Vídeos que mostram funções ainda em liberação. Função desligada: entra o vídeo geral no lugar. */
const VIDEO_FEATURES = { whatsapp: ['gatilhos'], multicanal: ['food99', 'keeta'] };

function videoFor(name, features) {
  const needed = VIDEO_FEATURES[name] || [];
  if (needed.some((feature) => !isShown(feature, features))) return { video: SITE_VIDEOS.operacao, videoNote: '' };
  const pending = needed.some((feature) => needsNotice(feature, features));
  const note = name === 'multicanal' ? CHANNEL_NOTE : WINBACK_NOTE;
  return { video: SITE_VIDEOS[name], videoNote: pending ? note : '' };
}

/** Campanha desconhecida ou ausente abre a versão geral. */
export function resolveCampaign(search = '', features = SALES_FEATURES) {
  const requested = (new URLSearchParams(search).get('campanha') || '').trim().toLowerCase();
  const id = Object.prototype.hasOwnProperty.call(CAMPAIGNS, requested) ? requested : 'geral';
  const campaign = CAMPAIGNS[id];
  const title = typeof campaign.title === 'function' ? campaign.title(channelNames(features)) : campaign.title;
  return { ...campaign, ...videoFor(campaign.video, features), id, title, screen: SCREENS[campaign.screen] };
}

export const DASHBOARD_SCREEN = SCREENS.dashboard;

/** Troca só o exemplo e a foto. Sem segmento na URL, vale a hamburgueria, igual às telas. */
const SEGMENTS = {
  hamburgueria: { photo: 'hamburguerias', main: 'o hambúrguer', extra: 'a batata' },
  pizzaria: { photo: 'pizzarias', main: 'a pizza', extra: 'o refrigerante' },
  marmitaria: { photo: 'marmitarias', main: 'a marmita', extra: 'o suco' },
  acaiteria: { photo: 'acaiterias', main: 'o açaí', extra: 'o adicional de frutas' },
  japones: { photo: 'japones', main: 'o combinado', extra: 'o temaki' },
  lanchonete: { photo: 'lanchonetes', main: 'o lanche', extra: 'a bebida' },
  pastelaria: { photo: 'pastelarias', main: 'o pastel', extra: 'o caldo de cana' },
  confeitaria: { photo: 'confeitarias', main: 'o bolo', extra: 'os docinhos' },
  bar: { photo: 'bares', main: 'a porção', extra: 'a bebida' },
  restaurante: { photo: 'restaurantes', main: 'o prato', extra: 'a sobremesa' },
};

export function resolveSegment(search = '') {
  const requested = (new URLSearchParams(search).get('segmento') || '').trim().toLowerCase();
  const known = Object.prototype.hasOwnProperty.call(SEGMENTS, requested);
  const segment = SEGMENTS[known ? requested : 'hamburgueria'];
  return { ...segment, id: known ? requested : '', image: known ? `/images/segments/${segment.photo}.webp` : '' };
}

export const PAINS = [
  'Você vende bem, mas parte de cada pedido fica com o aplicativo?',
  'O cliente elogia, some e você não sabe como trazê-lo de volta?',
  'O WhatsApp enche justo quando a cozinha está cheia?',
  'Os pedidos chegam em telas diferentes e alguém precisa digitar tudo de novo?',
  'O mês acaba e você não sabe o que mais vendeu?',
];

export const GROWTH = [
  ['Desconto na primeira compra', 'Você define o valor e divulga com a arte pronta.'],
  ['Selos de fidelidade', 'Cada pedido aproxima o cliente de um brinde.'],
  ['Frete grátis por valor', 'O cliente vê quanto falta para ganhar.'],
  ['Encomendas', 'Ele escolhe o dia e você se organiza antes.'],
];

export function whatsappPoints(features = SALES_FEATURES) {
  return [
    'Quem chama recebe uma resposta com o link do seu cardápio',
    'O cliente é avisado em cada etapa do pedido',
    'Quem recebeu o link e não pediu ganha um lembrete depois de 15 minutos',
    isShown('gatilhos', features) && 'Quem está há 7, 14 ou 30 dias sem comprar recebe um convite para voltar',
  ].filter(Boolean);
}

export const ORDER_POINTS = [
  'Pedidos do aplicativo e do seu delivery na mesma cozinha',
  'As mesmas etapas de preparo para todos os canais',
  'Impressão no mesmo sistema',
];

export function deliveryOptions(features = SALES_FEATURES) {
  return [
    ['Você tem motoboy', 'Envie os pedidos para ele e acompanhe a entrega.'],
    ['Você chama um entregador conhecido', 'Defina a taxa por bairro e combine o valor com ele.'],
    ['Você está sem entregador', 'Receba pedidos para retirada e comece a vender assim mesmo.'],
    isShown('entregadorParceiro', features) && ['Você precisa de um entregador agora', 'Chame um entregador parceiro pelo painel.'],
  ].filter(Boolean);
}

export function controlPoints(features = SALES_FEATURES) {
  return [
    ['Meta do mês', 'Numa meta de R$ 30.000 com R$ 21.000 vendidos, o painel mostra que faltam R$ 9.000. Valores de exemplo.'],
    ['Horários e produtos', 'Veja quando a loja mais vende e o que mais sai.'],
    ['Estoque', 'Baixa a cada venda, nos itens com controle ligado.'],
    isShown('dre', features) && ['Resultado do mês', 'Custos, despesas e margem em um relatório só.'],
  ].filter(Boolean);
}

export const COMPARISON = [
  ['Pedidos em várias telas', 'Salão, balcão e delivery na mesma cozinha'],
  ['Conta da mesa no papel', 'O pedido já nasce na mesa ou na comanda'],
  ['Fidelidade no cartãozinho', 'Selos registrados a cada pedido do delivery'],
  ['Vendas somadas na planilha', 'Faturamento e mais vendidos no painel'],
  ['Estoque conferido depois', 'Baixa a cada venda, nos itens com controle ligado'],
];

export const ONBOARDING = [
  ['Escolha o plano e pague', 'Com cartão ou Pix, aqui pelo site.'],
  ['Receba o acesso', 'O convite chega por e-mail depois da confirmação do pagamento.'],
  ['Envie seu cardápio', 'Fotos, arquivo ou o link do cardápio atual.'],
  ['Monte a loja com a equipe', 'Produtos, mesas e delivery configurados com a nossa ajuda.'],
  ['Divulgue seu link', 'E comece a vender, com suporte 24 horas.'],
];

export const DEMOS = [
  { slug: 'weper-burger', name: 'Weper Burger', type: 'Hamburgueria', cover: '/images/demo/burger/cover.jpg' },
  { slug: 'weper-pizza', name: 'Weper Pizza', type: 'Pizzaria', cover: '/images/demo/pizza/cover.jpg' },
  { slug: 'weper-pastel', name: 'Weper Pastel', type: 'Pastelaria', cover: '/images/demo/pastel/cover.jpg' },
];

/** connectPrice: texto já formatado, ou vazio enquanto a oferta não chega do servidor. */
export function buildFaqs(connectPrice, features = SALES_FEATURES) {
  const module = connectPrice ? `${connectPrice} por mês` : 'cobrado à parte';
  const pending = [needsNotice('food99', features) && '99Food', needsNotice('keeta', features) && 'Keeta'].filter(Boolean).join(' e ');
  return [
    ['Preciso abandonar o iFood?', 'Não. Continue nele para ser encontrado e use o seu delivery com quem já conhece a loja.'],
    ['Preciso ter motoboy próprio?', isShown('entregadorParceiro', features)
      ? 'Não. Você pode trabalhar com retirada, com um entregador da sua confiança ou chamar um entregador parceiro pelo painel.'
      : 'Não para começar. Você pode trabalhar com retirada ou com um entregador da sua confiança. A Weper não fornece o entregador.'],
    ['Preciso cadastrar todos os produtos sozinho?', 'Não. A montagem do cardápio com a nossa equipe faz parte de todos os planos.'],
    ['A Weper cobra comissão?', 'Não. Você paga a mensalidade.'],
    ['Existem outras taxas?', 'Pix e cartão online têm as tarifas do seu provedor de pagamento. Em algumas lojas, o pedido pago online inclui uma taxa de serviço de R$ 0,50, paga pelo cliente final.'],
    ['Como funcionam os planos?', 'Todos têm os mesmos recursos. Você escolhe pela faixa de faturamento mensal, e passar da faixa não bloqueia os pedidos.'],
    ['O Weper Connect está incluso?', `Não. É um módulo opcional, ${module}, com WhatsApp automático e integração com aplicativos de entrega.`],
    pending && ['Quais aplicativos de entrega já funcionam?', `O iFood já entra no painel. ${pending} ${pending.includes(' e ') ? 'dependem' : 'depende'} da liberação de cada plataforma. Se a sua loja precisa disso para começar, fale com a nossa equipe antes de contratar.`],
    needsNotice('gatilhos', features) && ['Os convites de 7, 14 e 30 dias já funcionam?', `${WINBACK_NOTE} A resposta com o link, os avisos do pedido e o lembrete de 15 minutos já funcionam.`],
    ['Posso usar pelo celular?', 'Sim. O painel abre no navegador e o garçom usa o aplicativo Android.'],
    ['Como funciona a contratação?', 'Pelo site, com cartão ou Pix. O acesso chega por e-mail depois da confirmação do pagamento.'],
    ['Posso cancelar?', 'Sim. Você cancela a renovação no painel e usa até o fim do período pago.'],
    ['Posso migrar de outro sistema?', 'Sim. Envie o cardápio atual e a nossa equipe ajuda a montar. O histórico de vendas não é transferido.'],
    ['Como funciona o suporte?', 'Pessoas atendem pelo WhatsApp, 24 horas.'],
  ].filter(Boolean);
}

export { channelNames, channelsNeedNotice, isShown, needsNotice, CHANNEL_NOTE };

export const SALES_SEO = {
  title: 'Weper | Delivery próprio, salão e cozinha em um só sistema',
  description: 'Delivery próprio sem comissão por pedido, salão, cozinha, estoque e vendas em um só sistema para o seu restaurante.',
  canonical: 'https://www.weper.com.br/vendas',
  robots: 'noindex, follow',
};
