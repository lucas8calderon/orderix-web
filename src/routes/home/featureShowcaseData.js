/**
 * Conteúdo do caminho do pedido e das áreas do sistema, na home.
 *
 * As telas são capturas do produto com dados fictícios da loja de demonstração
 * "Weper Burger" (painel web e delivery) e capturas do app Android do garçom.
 * Só entra aqui o que está pronto no produto (docs/weper-context/12).
 */
import { PATHS } from '../../services/accessControl';
import deliveryCardapio from '../../assets/images/landing/features/delivery-cardapio.webp';
import deliveryProduto from '../../assets/images/landing/features/delivery-produto.webp';
import deliveryCarrinho from '../../assets/images/landing/features/delivery-carrinho.webp';
import deliveryRecebido from '../../assets/images/landing/features/delivery-recebido.webp';
import deliveryAcompanhamento from '../../assets/images/landing/features/delivery-acompanhamento.webp';
import cozinhaAntes from '../../assets/images/landing/features/cozinha-antes.webp';
import cozinhaNovo from '../../assets/images/landing/features/cozinha-novo.webp';
import cozinhaProducao from '../../assets/images/landing/features/cozinha-producao.webp';
import salaoPdv from '../../assets/images/landing/features/salao-pdv.webp';
import salaoMesas from '../../assets/images/landing/features/salao-mesas.webp';
import salaoComandas from '../../assets/images/landing/features/salao-comandas.webp';
import gestaoDashboard from '../../assets/images/landing/features/gestao-dashboard.webp';
import gestaoEstoque from '../../assets/images/landing/features/gestao-estoque.webp';
import garcomMesas from '../../assets/images/landing/features/garcom-mesas.webp';
import garcomComandas from '../../assets/images/landing/features/garcom-comandas.webp';
import garcomAtendimento from '../../assets/images/landing/features/garcom-atendimento.webp';

const PHONE_WEB = { width: 640, height: 1313 };
const PHONE_ANDROID = { width: 640, height: 1367 };
const LAPTOP = { width: 1600, height: 1000 };
const TABLET = { width: 1500, height: 1040 };

const phoneCart = { src: deliveryCarrinho, alt: 'Delivery da loja no celular: carrinho com três itens, taxa de entrega e botão Finalizar pedido' };
const phoneReceived = { src: deliveryRecebido, alt: 'Acompanhamento do pedido no celular: pedido recebido pela loja' };
const phonePreparing = { src: deliveryAcompanhamento, alt: 'Acompanhamento do pedido no celular: pedido em preparação' };
const kitchenBefore = { src: cozinhaAntes, alt: 'Painel da cozinha com os pedidos do salão e do balcão por etapa' };
const kitchenNew = { src: cozinhaNovo, alt: 'Painel da cozinha: o pedido do delivery aparece na coluna Novo' };
const kitchenProducing = { src: cozinhaProducao, alt: 'Painel da cozinha: o pedido do delivery passou para Em Produção' };

/** Demonstração do caminho de um pedido, do celular do cliente até a cozinha. */
export const ORDER_FLOW = {
  id: 'cozinha',
  title: 'Acompanhe um pedido, do celular do cliente à cozinha',
  text: 'O pedido do delivery entra no mesmo painel que recebe o salão e o balcão. Ninguém precisa anotar de novo.',
  phoneSize: PHONE_WEB,
  tabletSize: TABLET,
  steps: [
    { label: 'O cliente pede pelo celular', detail: 'No cardápio da sua loja, sem app de terceiros.', focus: 'phone', phone: phoneCart, tablet: kitchenBefore },
    { label: 'O pedido chega à cozinha', detail: 'Entra na coluna Novo, com itens e observações.', focus: 'tablet', phone: phoneReceived, tablet: kitchenNew },
    { label: 'A equipe avança o preparo', detail: 'Novo, em produção, feito e entregue.', focus: 'tablet', phone: phoneReceived, tablet: kitchenProducing },
    { label: 'O cliente vê o status mudar', detail: 'O acompanhamento mostra cada etapa.', focus: 'phone', phone: phonePreparing, tablet: kitchenProducing },
  ],
  link: { label: 'Conhecer o painel da cozinha', to: PATHS.KITCHEN_LANDING },
};

/** Áreas do sistema. As de computador ocupam a linha inteira; as de celular dividem uma linha. */
export const SHOWCASE_BLOCKS = [
  {
    id: 'salao',
    name: 'salão e balcão',
    device: 'laptop',
    size: LAPTOP,
    title: 'No caixa: mesas, comandas e balcão',
    text: 'Quem está no caixa lança, acompanha e cobra sem trocar de sistema.',
    points: [
      'Venda de balcão com busca de produto',
      'Mesas e comandas livres ou em uso',
      'Abertura e fechamento de caixa, com sangria e suprimento',
    ],
    screens: [
      { label: 'Mesas', src: salaoMesas, alt: 'Atendimento: mesas livres e em uso, com as ações Lançar e Cobrar' },
      { label: 'Comandas', src: salaoComandas, alt: 'Atendimento: comandas disponíveis e em uso' },
      { label: 'Balcão', src: salaoPdv, alt: 'PDV do balcão: produtos por categoria e carrinho do pedido com total e botão Cobrar' },
    ],
    links: [],
  },
  {
    id: 'garcom',
    name: 'app do garçom',
    device: 'phone',
    size: PHONE_ANDROID,
    title: 'No salão: o app do garçom',
    text: 'O pedido é lançado ao lado do cliente e aparece na cozinha. Funciona em celulares Android.',
    points: [
      'Pedidos em mesas, comandas ou balcão',
      'Resumo dos pedidos ativos do turno',
    ],
    screens: [
      { label: 'Comandas', src: garcomComandas, alt: 'App do garçom no Android: comandas disponíveis e ocupadas' },
      { label: 'Mesas', src: garcomMesas, alt: 'App do garçom no Android: lista de mesas disponíveis e ocupadas' },
      { label: 'Turno', src: garcomAtendimento, alt: 'App do garçom no Android: pedidos ativos do turno em mesas, comandas e balcão' },
    ],
    links: [
      { label: 'App do garçom', to: PATHS.WAITER_LANDING },
      { label: 'Autoatendimento no tablet', to: PATHS.SELF_SERVICE_LANDING },
    ],
  },
  {
    id: 'delivery',
    name: 'delivery próprio',
    device: 'phone',
    size: PHONE_WEB,
    title: 'Em casa: o delivery da sua loja',
    text: 'O cliente pede pelo link da sua loja, com a sua marca. A Weper não cobra comissão por pedido.',
    points: [
      'Entrega ou retirada, com a sua taxa de entrega',
      'Pix e cartão online direto na conta da loja',
    ],
    screens: [
      { label: 'Cardápio', src: deliveryCardapio, alt: 'Cardápio do delivery no celular: capa da loja, categorias, destaque e produtos com preço' },
      { label: 'Produto', src: deliveryProduto, alt: 'Detalhe do produto no celular: foto, descrição, adicionais e botão de adicionar ao carrinho' },
    ],
    links: [{ label: 'Conhecer o delivery', to: PATHS.DELIVERY_LANDING, button: true }],
  },
  {
    id: 'gestao',
    name: 'gestão e estoque',
    device: 'laptop',
    size: LAPTOP,
    title: 'Na gestão: vendas e estoque',
    text: 'Cada venda atualiza os números do dia e o saldo dos produtos.',
    points: [
      'Faturamento, pedidos e ticket médio por período',
      'Vendas por horário e produtos mais vendidos',
      'Aviso quando o estoque está baixo',
    ],
    screens: [
      { label: 'Vendas', src: gestaoDashboard, alt: 'Dashboard: faturamento, pedidos, ticket médio, operação agora e gráficos de vendas' },
      { label: 'Estoque', src: gestaoEstoque, alt: 'Estoque: saldo de cada produto, estoque baixo, sem estoque e ações de entrada e saída' },
    ],
    links: [{ label: 'Controle de estoque', to: PATHS.INVENTORY_LANDING }],
  },
];
