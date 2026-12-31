import baconWeper from '../../../assets/images/connect-offer-bacon-weper.webp';
import batatas from '../../../assets/images/connect-offer-batatas.webp';
import smashCheddar from '../../../assets/images/connect-offer-smash-cheddar.webp';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined';
import ChatOutlinedIcon from '@mui/icons-material/ChatOutlined';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import EventRepeatOutlinedIcon from '@mui/icons-material/EventRepeatOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined';
import SoupKitchenOutlinedIcon from '@mui/icons-material/SoupKitchenOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import UpdateOutlinedIcon from '@mui/icons-material/UpdateOutlined';

export const CHANNELS = [
  { id: 'whatsapp', name: 'WhatsApp', feature: 'WhatsApp automatizado' },
  { id: 'ifood', name: 'iFood', feature: 'Integração com iFood' },
  { id: 'food99', name: '99Food', feature: 'Integração com 99Food' },
  { id: 'keeta', name: 'Keeta', feature: 'Integração com Keeta' },
];

export const WHATSAPP_BENEFITS = [
  {
    icon: ChatOutlinedIcon,
    title: 'Atendimento automático',
    lead: 'Responda seus clientes sem interromper sua operação.',
    text: 'Quem chama no WhatsApp recebe uma resposta personalizada com o link do seu cardápio digital. Menos tempo com perguntas repetidas, mais pedidos no delivery próprio.',
  },
  {
    icon: UpdateOutlinedIcon,
    title: 'Atualizações automáticas dos pedidos',
    lead: 'Seus clientes informados em cada etapa.',
    text: 'Pedido recebido, em produção, saiu para entrega e entregue: cada avanço chega sozinho no WhatsApp do cliente.',
  },
  {
    icon: EventRepeatOutlinedIcon,
    title: 'Recuperação de clientes',
    lead: 'Transforme clientes antigos em novas vendas.',
    text: 'Gatilhos para quem está há 7, 14 ou 30 dias sem comprar, sempre respeitando quem autorizou receber ofertas.',
  },
  {
    icon: CampaignOutlinedIcon,
    title: 'Campanhas e promoções',
    lead: 'Mantenha sua loja presente na rotina dos seus clientes.',
    text: 'Divulgue combos, novidades, ofertas e datas comemorativas para quem aceitou receber.',
  },
  {
    icon: AccessTimeOutlinedIcon,
    title: 'Economia de tempo',
    lead: 'Menos tarefas repetitivas. Mais tempo para crescer.',
    text: 'Sua equipe deixa de digitar as mesmas respostas e se concentra na produção, no atendimento e na qualidade.',
  },
];

/** Loja de demonstração da Weper. */
export const DEMO_STORE = {
  name: 'Weper Burger',
  initials: 'WB',
  subtitle: 'Cardápio digital e delivery',
  url: 'weper.com.br/delivery/\nweper-burger',
};

/** Produtos e preços fictícios do carrossel de ofertas. */
export const DEMO_OFFERS = [
  { name: 'Smash cheddar', image: smashCheddar, from: 32.9, to: 24.9 },
  { name: 'Bacon Weper', image: baconWeper, from: 36.9, to: 28.9 },
  { name: 'Batatas Weper', image: batatas, from: 18.9, to: 12.9 },
];

export const CONVERSATIONS = [
  {
    id: 'reply',
    title: 'Atendimento automático',
    text: 'Responda seus clientes mesmo durante os horários de maior movimento.',
    time: '19:40',
    messages: [
      { from: 'client', text: 'Olá! Vocês têm cardápio?', time: '19:32' },
      {
        from: 'store',
        text: 'Olá! Seja bem-vindo à nossa loja! 😍\nConfira nosso cardápio digital e faça seu pedido de forma rápida e prática.',
        link: true,
        time: '19:32',
      },
      { from: 'client', text: 'Que prático! Já fiz meu pedido 😋', time: '19:40' },
      { from: 'store', text: '✅ Recebemos seu pedido!', time: '19:40' },
    ],
  },
  {
    id: 'status',
    title: 'Acompanhamento de pedidos',
    text: 'Mantenha seus clientes informados automaticamente.',
    time: '20:41',
    note: 'Pedido 0148 feito pelo delivery da loja',
    messages: [
      { from: 'store', text: '✅ Recebemos seu pedido!', time: '19:58' },
      { from: 'store', text: '👨‍🍳 Seu pedido está em produção.', time: '20:03' },
      { from: 'store', text: '🛵 Seu pedido saiu para entrega!', time: '20:24' },
      { from: 'store', text: '💙 Pedido entregue! Obrigado pela preferência.', time: '20:41' },
    ],
  },
  {
    id: 'recovery',
    title: 'Recupere seus clientes',
    text: 'Incentive novas compras com gatilhos de 7, 14 e 30 dias.',
    time: '18:22',
    note: 'Gatilho automático: 14 dias sem comprar',
    messages: [
      {
        from: 'store',
        text: 'Olá! Estamos com saudades de você! 😍\nQue tal aproveitar o dia para pedir seu lanche favorito novamente?',
        link: true,
        time: '18:15',
      },
      { from: 'client', text: 'Boa ideia! Acabei de pedir 😋', time: '18:22' },
      { from: 'store', text: '✅ Recebemos seu pedido!', time: '18:22' },
    ],
  },
  {
    id: 'campaign',
    title: 'Campanhas e promoções',
    text: 'Divulgue ofertas e crie novas oportunidades de venda.',
    time: '17:38',
    messages: [
      {
        from: 'store',
        text: '🔥 Hoje tem promoção especial!\nConfira as ofertas do nosso delivery:',
        offers: true,
        hold: 7800,
        time: '17:30',
      },
      { from: 'client', text: 'Adorei! Pedi o Smash cheddar 🤩', time: '17:38' },
      { from: 'store', text: '✅ Recebemos seu pedido!', time: '17:38' },
    ],
  },
];

export const MARKETPLACE_BENEFITS = [
  {
    icon: DashboardOutlinedIcon,
    title: 'Central de pedidos unificada',
    lead: 'Todos os pedidos em um único painel.',
    text: 'Pedidos das plataformas conectadas e do delivery próprio na mesma tela, sem alternar entre sistemas.',
  },
  {
    icon: NotificationsActiveOutlinedIcon,
    title: 'Pedidos em tempo real',
    lead: 'Receba seus pedidos sem perder tempo.',
    text: 'Cada pedido novo aparece direto no painel da Weper e a produção começa mais cedo.',
  },
  {
    icon: UpdateOutlinedIcon,
    title: 'Notificações e ocorrências',
    lead: 'Não perca informações importantes da operação.',
    text: 'Novos pedidos, solicitações de cancelamento, ocorrências e atualizações, conforme os recursos de cada integração.',
  },
  {
    icon: FactCheckOutlinedIcon,
    title: 'Redução de erros operacionais',
    lead: 'Menos retrabalho, mais produtividade.',
    text: 'Sem redigitar pedidos, diminuem as falhas de comunicação entre atendimento e cozinha.',
  },
  {
    icon: SoupKitchenOutlinedIcon,
    title: 'Organização da cozinha',
    lead: 'Uma operação preparada para os horários de pico.',
    text: 'Pedidos de canais diferentes seguem o mesmo fluxo de produção, fácil de acompanhar pela equipe.',
  },
  {
    icon: StorefrontOutlinedIcon,
    title: 'Ampliação dos canais de venda',
    lead: 'Alcance novos clientes sem complicar sua operação.',
    text: 'Esteja presente em outras plataformas e mantenha o gerenciamento centralizado na Weper.',
  },
];

export const DELIVERY_BENEFITS = [
  'Incentive pedidos pelo seu delivery próprio.',
  'Reduza a dependência das comissões dos marketplaces.',
  'Tenha mais controle sobre os custos da operação.',
  'Preserve o relacionamento direto com seus clientes.',
  'Utilize serviços de entregadores sob demanda, quando disponíveis.',
];

export const DELIVERY_STEPS = [
  { icon: ChatOutlinedIcon, label: 'Cliente faz o pedido' },
  { icon: StorefrontOutlinedIcon, label: 'Delivery próprio Weper' },
  { icon: SoupKitchenOutlinedIcon, label: 'Sua loja prepara' },
  { icon: LocalShippingOutlinedIcon, label: 'Entregador leva' },
  { icon: FactCheckOutlinedIcon, label: 'Cliente recebe' },
];

export const VALUE_POINTS = [
  'Mais oportunidades de venda',
  'Mais fidelização',
  'Mais produtividade',
  'Mais controle',
  'Menos tarefas manuais',
  'Menos dependência de diferentes sistemas',
];
