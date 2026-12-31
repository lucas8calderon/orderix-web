import { PATHS } from '../../../services/accessControl';
import { isDesktop } from '../../../desktop/desktopBridge';

/** Grupos do hub. Formulários continuam nas rotas já existentes. */
export const SETTINGS_GROUPS = [
  { id: 'geral', label: 'Visão Geral', shortLabel: 'Geral' },
  { id: 'operacao', label: 'Operação', shortLabel: 'Operação' },
  { id: 'vendas', label: 'Vendas e Pagamentos', shortLabel: 'Pagamentos' },
  { id: 'canais', label: 'Canais e Delivery', shortLabel: 'Canais' },
  { id: 'cardapio', label: 'Cardápio e Produtos', shortLabel: 'Cardápio' },
  { id: 'equipe', label: 'Equipe', shortLabel: 'Equipe' },
  { id: 'empresa', label: 'Empresa', shortLabel: 'Empresa' },
];

/** Rotas editáveis e atalhos. URLs antigas continuam válidas. */
export const SETTINGS_SECTIONS = [
  { id: 'geral', label: 'Visão Geral', shortLabel: 'Geral' },
  { id: 'operacao', label: 'Operação', shortLabel: 'Operação' },
  { id: 'horarios', label: 'Horários', shortLabel: 'Horários' },
  { id: 'encomendas', label: 'Encomendas e agendamentos', shortLabel: 'Encomendas' },
  { id: 'taxas', label: 'Taxas e Regras', shortLabel: 'Taxas' },
  { id: 'cozinha', label: 'Cozinha (KDS)', shortLabel: 'Cozinha' },
  { id: 'vendas', label: 'Vendas e Pagamentos', shortLabel: 'Pagamentos' },
  { id: 'pagamentos', label: 'Pedidos e pagamentos', shortLabel: 'Pagamentos' },
  { id: 'canais', label: 'Canais e Delivery', shortLabel: 'Canais' },
  { id: 'delivery', label: 'Delivery', shortLabel: 'Delivery' },
  { id: 'automacao', label: 'Automação de pedidos', shortLabel: 'Automação' },
  { id: 'venda-adicional', label: 'Venda adicional', shortLabel: 'Venda adicional' },
  { id: 'cardapio', label: 'Cardápio e Estoque', shortLabel: 'Cardápio' },
  { id: 'cardapio-digital', label: 'Cardápio Digital (QR)', shortLabel: 'Cardápio' },
  { id: 'equipe', label: 'Equipe', shortLabel: 'Equipe' },
  { id: 'permissoes', label: 'Equipe e Permissões', shortLabel: 'Equipe' },
  { id: 'empresa', label: 'Empresa', shortLabel: 'Empresa' },
  { id: 'integracoes', label: 'Integrações', shortLabel: 'Integrações' },
  { id: 'aparencia', label: 'Aparência', shortLabel: 'Aparência' },
];

/** Atalhos da sidebar. Só aparece com Configurações aberto. */
export const SETTINGS_SIDEBAR = [
  { id: 'geral', label: 'Visão Geral' },
  { id: 'horarios', label: 'Horários' },
  { id: 'encomendas', label: 'Encomendas' },
  { id: 'pagamentos', label: 'Pagamentos' },
  { id: 'delivery', label: 'Delivery' },
  { id: 'automacao', label: 'Automação de pedidos' },
  { id: 'venda-adicional', label: 'Venda adicional' },
  { id: 'cardapio-digital', label: 'Cardápio Digital' },
  { id: 'taxas', label: 'Taxas e Regras' },
  { id: 'permissoes', label: 'Equipe e Permissões' },
  { id: 'empresa', label: 'Empresa' },
  { id: 'integracoes', label: 'Integrações' },
  { id: 'aparencia', label: 'Aparência' },
];

const GROUP_BY_SECTION = {
  geral: 'geral',
  operacao: 'operacao',
  horarios: 'operacao',
  encomendas: 'operacao',
  taxas: 'operacao',
  cozinha: 'operacao',
  vendas: 'vendas',
  pagamentos: 'vendas',
  canais: 'canais',
  delivery: 'canais',
  automacao: 'canais',
  'venda-adicional': 'canais',
  cardapio: 'cardapio',
  'cardapio-digital': 'cardapio',
  equipe: 'equipe',
  permissoes: 'equipe',
  empresa: 'empresa',
  integracoes: 'vendas',
  aparencia: 'empresa',
  desktop: 'operacao',
  sobre: 'sobre',
};

export function sectionGroup(sectionId) {
  return GROUP_BY_SECTION[sectionId] || DEFAULT_SETTINGS_SECTION;
}

export const DEFAULT_SETTINGS_SECTION = 'geral';

export const SETTINGS_SEARCH = [
  { id: 'pix', title: 'Formas de pagamento', hint: 'Pix, débito, crédito e dinheiro', section: 'vendas', terms: ['pix', 'pagamento', 'dinheiro', 'cartao', 'cartão', 'debito', 'débito', 'credito', 'crédito', 'vale'] },
  { id: 'mp', title: 'Mercado Pago', hint: 'Pix e cartão online do Delivery', section: 'delivery', terms: ['mercado pago', 'mercadopago', 'webhook', 'access token', 'pix online', 'cartão online', 'cartao online'] },
  { id: 'pagbank', title: 'PagBank', hint: 'Token da conta no Delivery', section: 'delivery', terms: ['pagbank', 'pagseguro', 'token', 'pix online', 'cartão online', 'cartao online'] },
  { id: 'infinite', title: 'InfinitePay', hint: 'Pagamento integrado no salão', section: 'vendas', terms: ['infinitepay', 'infinite', 'maquininha'] },
  { id: 'ifood', title: 'iFood', hint: 'Receba os pedidos na Weper', section: 'integracoes', terms: ['ifood', 'integracao', 'integração', 'simulador', 'pedido externo'] },
  { id: 'food99', title: '99Food', hint: 'Em breve', section: 'integracoes', terms: ['99food', '99 food', 'food99', 'integracao', 'integração', 'simulador'] },
  { id: 'keeta', title: 'Keeta', hint: 'Em breve', section: 'integracoes', terms: ['keeta', 'integracao', 'integração', 'simulador'] },
  { id: 'horarios', title: 'Horários de funcionamento', hint: 'Dias e turnos da loja', section: 'horarios', terms: ['horario', 'horário', 'aberto', 'fechado', 'turno'] },
  { id: 'encomendas', title: 'Encomendas e agendamentos', hint: 'Prazo, dias e horários de encomendas', section: 'encomendas', terms: ['encomenda', 'agendamento', 'agendar', 'sob encomenda', 'pronta entrega', 'antecedencia', 'antecedência', 'data bloqueada'] },
  { id: 'cobranca', title: 'Regras de cobrança', hint: 'Balcão, mesa e comanda', section: 'vendas', terms: ['balcao', 'balcão', 'mesa', 'comanda', 'cozinha', 'cobranca', 'cobrança'] },
  { id: 'kds', title: 'Visualização dos pedidos', hint: 'Cards compactos ou detalhados no KDS', section: 'cozinha', terms: ['kds', 'cozinha', 'card', 'compacto', 'detalhado', 'visualização', 'visualizacao'] },
  { id: 'taxa-servico', title: 'Taxa de serviço', hint: 'Percentual do salão', section: 'operacao', terms: ['taxa de servico', 'taxa de serviço', 'serviço', 'servico', '10%'] },
  { id: 'delivery', title: 'Delivery', hint: 'Entrega, retirada, taxa e pedido mínimo', section: 'delivery', terms: ['delivery', 'entrega', 'retirada', 'taxa entrega', 'pedido minimo', 'pedido mínimo'] },
  { id: 'automacao', title: 'Automação de pedidos', hint: 'Aceite automático e entrega pelo QR Code', section: 'automacao', terms: ['automacao', 'automação', 'aceite automatico', 'aceite automático', 'aceitar pedido', 'qr code entrega', 'entregador', 'motoboy', 'em rota'] },
  { id: 'venda-adicional', title: 'Venda adicional', hint: 'Recomendações no carrinho, no produto e no autoatendimento', section: 'venda-adicional', terms: ['venda adicional', 'recomendação', 'recomendacao', 'recomendar', 'peça também', 'peca tambem', 'combina com', 'ticket médio', 'cross selling', 'autoatendimento'] },
  { id: 'cardapio', title: 'Cardápio digital', hint: 'Publicação, link e QR Code', section: 'cardapio-digital', terms: ['cardapio', 'cardápio', 'qr', 'qr code', 'publicado'] },
  { id: 'estoque', title: 'Disponibilidade de produtos', hint: 'Ative ou desative produtos no catálogo', section: 'cardapio', terms: ['estoque', 'indisponivel', 'indisponível'] },
  { id: 'equipe', title: 'Equipe e permissões', hint: 'Perfis Admin, garçom, cozinha e caixa', section: 'permissoes', terms: ['garcom', 'garçom', 'permiss', 'equipe', 'caixa', 'cozinha', 'admin'] },
  { id: 'empresa', title: 'Dados da empresa', hint: 'Nome, CNPJ, telefone e logo', section: 'empresa', terms: ['cnpj', 'empresa', 'telefone', 'logo', 'logotipo'] },
  { id: 'assinatura', title: 'Assinatura da loja', hint: 'Cancelar a renovação mantendo o ciclo pago', section: 'empresa', terms: ['assinatura', 'renovação', 'renovacao', 'cancelar mensalidade', 'mensalidade'] },
  { id: 'aparencia', title: 'Aparência', hint: 'Logo e banner na Visão Geral', section: 'geral', terms: ['banner', 'aparencia', 'aparência', 'capa', 'logo'] },
];

export function searchSettings(query) {
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  const normalized = normalize(query);
  if (normalized.length < 2) return [];
  return SETTINGS_SEARCH.filter((entry) => (
    normalize(entry.title).includes(normalized)
    || entry.terms.some((term) => normalize(term).includes(normalized) || normalized.includes(normalize(term)))
  ));
}

const SECTION_IDS = new Set(SETTINGS_SECTIONS.map((s) => s.id));

/** Só existe dentro da Weper Desktop (Electron). No navegador a rota cai na Visão Geral. */
export const DESKTOP_SETTINGS_SECTION = { id: 'desktop', label: 'Weper Desktop', shortLabel: 'Desktop' };
export const ABOUT_SETTINGS_SECTION = { id: 'sobre', label: 'Sobre a Weper', shortLabel: 'Sobre' };
const DESKTOP_ONLY_IDS = new Set([DESKTOP_SETTINGS_SECTION.id, ABOUT_SETTINGS_SECTION.id]);

/** Abas do hub. Na Weper Desktop entra também "Sobre a Weper". */
export function settingsGroups() {
  return isDesktop() ? [...SETTINGS_GROUPS, ABOUT_SETTINGS_SECTION] : SETTINGS_GROUPS;
}

export function isValidSettingsSection(id) {
  return SECTION_IDS.has(id) || (DESKTOP_ONLY_IDS.has(id) && isDesktop());
}

export function settingsSectionPath(sectionId = DEFAULT_SETTINGS_SECTION) {
  const id = isValidSettingsSection(sectionId) ? sectionId : DEFAULT_SETTINGS_SECTION;
  return `${PATHS.APP_CONFIGURACOES}/${id}`;
}

/**
 * Resolve a seção ativa a partir do splat da rota (`:section/*`)
 * ou do query param legado `?section=`.
 */
export function resolveSettingsSection({ splat = '', searchParams } = {}) {
  const fromPath = String(splat || '')
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean)[0];
  if (isValidSettingsSection(fromPath)) {
    return fromPath;
  }
  const fromQuery = searchParams?.get?.('section');
  if (isValidSettingsSection(fromQuery)) {
    return fromQuery;
  }
  return DEFAULT_SETTINGS_SECTION;
}
