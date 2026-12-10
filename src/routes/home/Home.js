import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Check, ChevronDown, Menu, X, Smartphone, LayoutDashboard, UtensilsCrossed, ShoppingBag, ChefHat, Monitor, MessageCircle, CheckCircle2, Coffee, Pizza, Store, MoveRight } from 'lucide-react';
import HeroTypewriter from './components/HeroTypewriter';
import FeatureShowcase from './components/FeatureShowcase';
import { WeperMark } from './components/WeperMark';
import { FEATURE_PAGES } from './features/featurePages';
import { PRICING_TIERS, formatPrice, getMinimumPrice, getMaximumPrice } from '../../config/pricingTiers';
import { loadCommercialPlans } from '../../services/commercialPlans';
import { PATHS } from '../../services/accessControl';
import { capturePartnerRef, withPartnerRef } from '../../services/partnerReferral';
import { usePlansView } from '../../analytics/usePlansView';
import { trackPlanSelected, trackSubscriptionModalOpened } from '../../analytics/analyticsService';
import SubscriptionCaptureModal from '../billing/SubscriptionCaptureModal';
import { LANDING_IMAGES, openWhatsApp, WHATSAPP_DISPLAY } from './landingAssets';
import './styles/Rebrand.css';

const SOLUTIONS = [
  { id: 'atendimento', label: 'Atendimento', Icon: Smartphone, title: 'O garçom lança o pedido no celular. A comanda não fica no papel.', text: 'Mesas, comandas e pedidos organizados no app Garçom. Sua equipe acompanha o atendimento sem depender de anotações soltas.', points: ['Pedidos pelo aplicativo Android', 'Mesas e comandas no mesmo fluxo', 'Informações que acompanham o atendimento'], stage: 'Do salão para a cozinha', steps: ['Mesa ou comanda', 'Pedido registrado', 'Preparo organizado'], more: { to: PATHS.WAITER_LANDING, label: 'Ver o app do garçom' } },
  { id: 'vendas', label: 'Canais de venda', Icon: ShoppingBag, title: 'O cliente pede no seu cardápio ou no delivery da sua loja, não num app de terceiros.', text: 'Apresente seus produtos em um cardápio digital e receba pedidos pelo delivery próprio. Uma experiência simples para o seu cliente escolher.', points: ['Cardápio digital com QR Code', 'Delivery próprio e retirada', 'Produtos e disponibilidade organizados'], stage: 'Da escolha ao pedido', steps: ['Cliente escolhe', 'Pedido recebido', 'Entrega ou retirada'], more: { to: PATHS.DELIVERY_LANDING, label: 'Ver o delivery sem comissão' } },
  { id: 'cozinha', label: 'Cozinha', Icon: ChefHat, title: 'A cozinha vê o que chegou, o que está na chapa e o que já pode sair.', text: 'Acompanhe o que chegou, o que está em preparo e o que já está pronto. Um painel de produção para ajudar a equipe a manter o ritmo.', points: ['Pedidos organizados por etapa', 'Atualização de status', 'Visibilidade para quem está atendendo'], stage: 'Do preparo à entrega', steps: ['Novo pedido', 'Em preparo', 'Pronto para sair'], more: { to: PATHS.KITCHEN_LANDING, label: 'Ver o painel da cozinha' } },
  { id: 'gestao', label: 'Gestão', Icon: LayoutDashboard, title: 'Faturamento, pedidos e ticket médio ficam no mesmo painel da operação.', text: 'Consulte faturamento, pedidos e ticket médio. Organize o catálogo e os acessos da equipe em um painel que conecta a operação.', points: ['Indicadores da operação', 'Catálogo e preços centralizados', 'Equipe e perfis de acesso'], stage: 'Da operação à decisão', steps: ['Vendas registradas', 'Indicadores reunidos', 'Próximos passos claros'] },
];
const FAQS = [
  ['Como faço para contratar?', 'Escolha a faixa na seção de preços e use Assinar esta faixa. Informe nome e WhatsApp e siga para o pagamento, com o CPF ou CNPJ do responsável financeiro, Pix ou cartão. A loja só abre depois da confirmação do pagamento. Dúvidas continuam no WhatsApp.'],
  ['O que muda entre as faixas de preço?', 'A mensalidade acompanha o volume mensal processado pela plataforma. Os recursos não são divididos entre as faixas: o que muda é o valor da assinatura conforme o movimento do negócio.'],
  ['Existe um limite para a mensalidade?', `Sim. No modelo atual, a mensalidade vai de ${formatPrice(getMinimumPrice())} a ${formatPrice(getMaximumPrice())}. Consulte todas as faixas na seção de preços.`],
  ['A Weper cobra comissão por pedido?', `Não. A Weper não cobra comissão nem taxa por pedido. A mensalidade segue o volume processado na plataforma, de ${formatPrice(getMinimumPrice())} a ${formatPrice(getMaximumPrice())}. Taxas de cartão, Pix ou banco não são da Weper: ficam com a instituição que processa o pagamento.`],
  ['Posso conhecer antes de contratar?', 'O cardápio simulado nesta página mostra como o cliente escolhe. O painel da loja aparece depois da contratação ou numa conversa com a equipe.'],
  ['Preciso instalar algum programa?', 'O painel web funciona em um navegador atualizado no computador. O app Garçom é utilizado no Android. A equipe orienta quais dispositivos fazem sentido para sua operação.'],
  ['Como funciona o suporte?', 'O contato é pelo WhatsApp, o mesmo canal para todas as faixas. Use-o para tirar dúvidas, conversar sobre a contratação e pedir orientação sobre a plataforma.'],
];

function ContactButton({ children = 'Falar com a equipe', secondary = false, message, to }) {
  const className = `wp-button ${secondary ? 'wp-button--white' : 'wp-button--primary'}`;
  if (to) {
    return <Link to={to} className={className}>{children}<ArrowUpRight size={18} aria-hidden="true" /></Link>;
  }
  return <button type="button" className={className} onClick={() => openWhatsApp(message)}>{children}<ArrowUpRight size={18} aria-hidden="true" /></button>;
}

function ProductPreview() {
  const panel = LANDING_IMAGES.desktop;
  return <div className="wp-product-stage">
    <div className="wp-stage-orbit" aria-hidden="true" />
    <figure className="wp-product-window wp-product-photo">
      <img src={panel.src} alt={panel.alt} width={panel.width} height={panel.height} />
      <figcaption>Visualização ilustrativa do painel</figcaption>
    </figure>
    <div className="wp-floating-note"><span><Check size={18} /></span><div><strong>Menos tarefas espalhadas.</strong><small>Mais clareza para a sua operação.</small></div></div>
  </div>;
}

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSolution, setActiveSolution] = useState(0);
  const [tierId, setTierId] = useState(PRICING_TIERS[0].id);
  const [, setPlanCatalogTick] = useState(0);
  useEffect(() => {
    let active = true;
    loadCommercialPlans().then((plans) => {
      if (active && plans) setPlanCatalogTick((value) => value + 1);
    });
    return () => { active = false; };
  }, []);
  const menuButton = useRef(null);
  const plansSection = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const [captureOpen, setCaptureOpen] = useState(false);
  usePlansView(plansSection);
  const solution = SOLUTIONS[activeSolution];
  // ?ref=CODIGO (link de parceiro): só guarda na sessão, sem atribuir conversão.
  useEffect(() => { capturePartnerRef(location.search); }, [location.search]);
  const tier = PRICING_TIERS.find(item => item.id === tierId) || PRICING_TIERS[0];
  function openCapture() {
    trackPlanSelected(tier.code, 'homepage_plans');
    trackSubscriptionModalOpened(tier.code);
    setCaptureOpen(true);
  }
  useEffect(() => {
    const title = document.title;
    document.title = 'Weper | Sistema para salão, delivery e cozinha';
    return () => { document.title = title; };
  }, []);
  useEffect(() => {
    const escape = event => { if (event.key === 'Escape' && menuOpen) { setMenuOpen(false); menuButton.current?.focus(); } };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [menuOpen]);
  return <div className="wp-site">
    <a className="wp-skip" href="#wp-main">Ir para o conteúdo</a>
    <header className="wp-header"><div className="wp-container wp-header-inner">
      <a href="#home" className="wp-logo" aria-label="Weper, início" onClick={() => setMenuOpen(false)}><WeperMark size={34} /></a>
      <button ref={menuButton} className="wp-menu-toggle" type="button" aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'} aria-expanded={menuOpen} aria-controls="wp-navigation" onClick={() => setMenuOpen(open => !open)}>{menuOpen ? <X /> : <Menu />}</button>
      <nav id="wp-navigation" aria-label="Navegação principal" className={menuOpen ? 'wp-navigation is-open' : 'wp-navigation'}>
        {[['solucoes', 'Soluções'], ['funcionalidades', 'Funcionalidades'], ['demo', 'Demonstração'], ['plans', 'Preços'], ['faq', 'Dúvidas']].map(([id, label]) => <a key={id} href={`#${id}`} onClick={() => setMenuOpen(false)}>{label}</a>)}
        <Link to={PATHS.PARTNERS} onClick={() => setMenuOpen(false)}>Parceiros</Link>
        <Link to="/login" className="wp-mobile-login">Já sou cliente <ArrowUpRight size={15} /></Link>
      </nav>
      <div className="wp-header-actions"><Link to="/login">Entrar <ArrowUpRight size={15} /></Link><a className="wp-button wp-button--primary" href="#plans">Contratar <ArrowRight size={18} aria-hidden="true" /></a></div>
    </div></header>
    <main id="wp-main">
      <section id="home" className="wp-hero"><div className="wp-container wp-hero-grid">
        <div className="wp-hero-intro"><span className="wp-eyebrow"><span className="wp-blue-dot" /> Do pedido ao resultado</span>
          <HeroTypewriter />
        </div>
        <div className="wp-hero-copy">
          <p>A equipe anota no app, a cozinha acompanha cada etapa e você vê o movimento do dia. A Weper cobra uma mensalidade, de {formatPrice(getMinimumPrice())} a {formatPrice(getMaximumPrice())}, conforme o volume processado. Não cobra comissão por pedido. Taxa de maquininha, Pix ou banco continua com quem processa o pagamento.</p>
          <div className="wp-actions"><a className="wp-button wp-button--primary" href="#plans">Ver a mensalidade <ArrowRight size={18} /></a><a className="wp-button wp-button--outline" href="#demo">Ver o cardápio que o cliente usa <ArrowRight size={18} /></a></div>
          <div className="wp-hero-assurance"><span><Check size={15} /> A partir de {formatPrice(getMinimumPrice())}/mês</span><span><Check size={15} /> A loja abre depois do pagamento</span></div>
        </div>
        <ProductPreview />
      </div><div className="wp-container wp-audience"><span>Para quem atende no salão, no balcão ou no delivery</span><div><span><UtensilsCrossed />Restaurantes</span><span><Pizza />Pizzarias</span><span><ShoppingBag />Hamburguerias</span><span><Coffee />Bares e cafés</span><span><Store />E muito mais</span></div></div></section>

      <section id="solucoes" className="wp-section wp-solutions"><div className="wp-container">
        <div className="wp-section-heading"><div><span className="wp-kicker">MENOS COMPLICAÇÃO. MAIS CONEXÃO.</span><h2>O pedido não se perde<br /><em>entre o salão, a cozinha e o caixa do dia.</em></h2></div><p>As informações acompanham o pedido. E você acompanha o negócio, sem perder o foco no cliente.</p></div>
        <div className="wp-solution-tabs" role="tablist" aria-label="Conheça as soluções">{SOLUTIONS.map((item, index) => <button type="button" role="tab" key={item.id} id={`wp-tab-${item.id}`} aria-controls="wp-solution-panel" aria-selected={index === activeSolution} tabIndex={index === activeSolution ? 0 : -1} onClick={() => setActiveSolution(index)} onKeyDown={event => {
          const next = event.key === 'ArrowRight' ? (index + 1) % SOLUTIONS.length : event.key === 'ArrowLeft' ? (index + SOLUTIONS.length - 1) % SOLUTIONS.length : event.key === 'Home' ? 0 : event.key === 'End' ? SOLUTIONS.length - 1 : null;
          if (next === null) return; event.preventDefault(); setActiveSolution(next); document.getElementById(`wp-tab-${SOLUTIONS[next].id}`)?.focus();
        }}><item.Icon size={19} />{item.label}</button>)}</div>
        <div id="wp-solution-panel" role="tabpanel" aria-labelledby={`wp-tab-${solution.id}`} className="wp-solution-panel"><div className="wp-solution-copy"><span className="wp-feature-icon"><solution.Icon size={25} /></span><h3>{solution.title}</h3><p>{solution.text}</p><ul>{solution.points.map(point => <li key={point}><CheckCircle2 size={18} />{point}</li>)}</ul>{solution.more ? <Link to={solution.more.to} className="wp-text-link">{solution.more.label} <ArrowRight size={17} /></Link> : <a href="#plans" className="wp-text-link">Conhecer a assinatura <ArrowRight size={17} /></a>}</div><div className="wp-flow-visual"><span className="wp-kicker">TUDO SE CONECTA</span><h3>{solution.stage}</h3><div className="wp-flow-line">{solution.steps.map((step, index) => <div key={step}><span>{String(index + 1).padStart(2, '0')}</span><strong>{step}</strong>{index < 2 ? <ChevronDown size={18} /> : <CheckCircle2 size={18} />}</div>)}</div><p>Uma informação. O próximo passo certo.</p></div></div>
      </div></section>

      <FeatureShowcase />

      <section className="wp-control-section"><div className="wp-container wp-control-grid"><div><span className="wp-kicker">TECNOLOGIA QUE CABE NA ROTINA</span><h2>Quem atende usa o app.<br />Quem gerencia abre o painel.</h2><p>O app acompanha a equipe no salão. O painel reúne as informações no computador. Cada pessoa com as ferramentas para fazer sua parte.</p><a href="#demo" className="wp-button wp-button--white">Ver o cardápio simulado <ArrowRight size={18} /></a></div><div className="wp-device-pair"><article><Smartphone size={30} /><span>01 / NA OPERAÇÃO</span><h3>Agilidade para atender</h3><p>App Garçom para Android, com mesas, comandas e pedidos.</p></article><article><Monitor size={30} /><span>02 / NA GESTÃO</span><h3>Clareza para decidir</h3><p>Painel web com catálogo, equipe e indicadores da loja.</p></article></div></div></section>

      <section id="demo" className="wp-section"><div className="wp-container"><div className="wp-section-heading"><div><span className="wp-kicker">CONHEÇA ANTES DE CONTRATAR</span><h2>Veja o cardápio<br /><em>como o seu cliente vê.</em></h2></div><p>O pedido desta página é só uma simulação.</p></div><div className="wp-demo-grid">{[{slug:'weper-burger', name:'Weper Burger', tag:'HAMBURGUERIA', cover:'/images/demo/burger/cover.jpg', description:'Combos, acompanhamentos e um pedido do seu jeito.'}, {slug:'weper-pizza',name:'Weper Pizza',tag:'PIZZARIA',cover:'/images/demo/pizza/cover.jpg',description:'Sabores e opções organizados para facilitar a escolha.'}, {slug:'weper-pastel',name:'Weper Pastel',tag:'PASTELARIA',cover:'/images/demo/pastel/cover.jpg',description:'Um cardápio simples de explorar, do começo ao fim.'}].map((demo,index) => <Link to={`/demo/${demo.slug}`} key={demo.slug} className={`wp-demo-card wp-demo-card--${index}`}><div className="wp-demo-art"><img src={demo.cover} alt="" /></div><div className="wp-demo-body"><span className="wp-kicker">{demo.tag}</span><h3>{demo.name}</h3><p>{demo.description}</p><span className="wp-text-link">Abrir cardápio simulado <ArrowRight size={17} /></span></div></Link>)}</div></div></section>

      <section id="plans" ref={plansSection} className="wp-section wp-pricing-section"><div className="wp-container wp-pricing-grid"><div className="wp-pricing-copy"><span className="wp-kicker">MENSALIDADE</span><h2>Um plano justo para cada etapa do seu negócio.</h2><p>Todas as funcionalidades da Weper, sem comissão por pedido. Escolha o plano de acordo com o faturamento mensal do seu estabelecimento. A mensalidade começa em {formatPrice(getMinimumPrice())}.</p><ul className="wp-benefit-list"><li><CheckCircle2 />Delivery próprio sem comissão.</li><li><CheckCircle2 />Cardápio digital personalizado.</li><li><CheckCircle2 />Gestão de mesas e comandas.</li><li><CheckCircle2 />PDV para atendimento no balcão.</li><li><CheckCircle2 />Controle de estoque.</li><li><CheckCircle2 />Painel de produção para cozinha.</li><li><CheckCircle2 />Autoatendimento.</li><li><CheckCircle2 />Impressão de pedidos.</li><li><CheckCircle2 />Dashboard e relatórios.</li><li><CheckCircle2 />Suporte humanizado 24 horas.</li><li><CheckCircle2 />Implementação assistida.</li><li><CheckCircle2 />Montagem e configuração do cardápio.</li></ul><div className="wp-onboarding"><strong>Você escolhe a faixa e paga.</strong><p>Se quiser, a equipe orienta pelo WhatsApp.</p><span>Escolha a faixa <MoveRight size={16} /> Pague <MoveRight size={16} /> A loja abre</span></div></div><div className="wp-price-card" data-plans-sentinel=""><div className="wp-price-top"><span>ASSINATURA WEPER</span><span>Plataforma completa</span></div><label htmlFor="wp-volume">Qual é o faturamento mensal do seu estabelecimento?</label><p className="wp-plan-note">Todos os planos continuam oferecendo todas as funcionalidades, suporte 24h e nenhuma comissão por pedido.</p><div className="wp-select-wrap"><select id="wp-volume" value={tier.id} onChange={event => setTierId(event.target.value)}>{PRICING_TIERS.map(item => <option key={item.id} value={item.id}>{item.name} · {item.label}</option>)}</select><ChevronDown size={18} /></div><div className="wp-price-value" aria-live="polite"><span>{formatPrice(tier.monthlyPrice)}</span><small>/mês</small></div><p className="wp-price-caption">Mensalidade para a faixa selecionada.</p><button type="button" className="wp-button wp-button--primary" onClick={openCapture}>Assinar esta faixa<ArrowUpRight size={18} aria-hidden="true" /></button><p className="wp-price-note">A loja abre depois da confirmação do pagamento.<br />O valor sai do catálogo, não desta tela.</p><details className="wp-tier-details"><summary>Ver os quatro planos <ChevronDown size={16} /></summary><table><caption>Mensalidade por volume processado</caption><thead><tr><th scope="col">Plano</th><th scope="col">Público</th><th scope="col">Mensalidade</th><th scope="col">Volume mensal processado</th></tr></thead><tbody>{PRICING_TIERS.map(item => <tr key={item.id}><td>{item.name}</td><td>{item.description}</td><td>{formatPrice(item.monthlyPrice)}</td><td>{item.label}</td></tr>)}</tbody></table><p>Todos os planos continuam oferecendo todas as funcionalidades, suporte 24h e nenhuma comissão por pedido.</p></details></div></div></section>

      <section id="faq" className="wp-section"><div className="wp-container wp-faq-grid"><div><span className="wp-kicker">PODE PERGUNTAR</span><h2>Antes de pagar</h2><p>Precisa entender como a Weper se encaixa no seu negócio?</p><button type="button" className="wp-text-link" onClick={() => openWhatsApp()}>Converse com a equipe <ArrowUpRight size={18} /></button></div><div className="wp-faq-list">{FAQS.map(([question,answer]) => <details key={question}><summary>{question}<ChevronDown size={19} /></summary><p>{answer}</p></details>)}</div></div></section>

      <section className="wp-final"><div className="wp-container wp-final-inner"><span className="wp-kicker">SEU NEGÓCIO. SEU PRÓXIMO PASSO.</span><h2>Quer ver a mensalidade<br /><em>da sua faixa?</em></h2><p>Se quiser, a equipe explica a faixa pelo WhatsApp.</p><ContactButton secondary>Falar com a equipe</ContactButton><span className="wp-final-mark" aria-hidden="true">W</span></div></section>
    </main>
    <footer className="wp-footer"><div className="wp-container"><div className="wp-footer-top"><div><a href="#home" className="wp-logo" aria-label="Weper, início"><WeperMark size={32} /></a><p>Tecnologia para conectar<br />seu negócio ao próximo passo.</p></div><nav aria-label="Links do rodapé"><div><strong>Funcionalidades</strong>{FEATURE_PAGES.map(page => <Link key={page.path} to={page.path}>{page.label}</Link>)}</div><div><strong>Conheça a Weper</strong><a href="#solucoes">Soluções</a><a href="#demo">Demonstração</a><a href="#plans">Preços</a><Link to={PATHS.PARTNERS}>Parceiros</Link><Link to={PATHS.PARTNERS_LOGIN}>Área de Parceiros</Link></div><div><strong>Conte com a gente</strong><button onClick={() => openWhatsApp()} type="button">Fale com a equipe</button><Link to="/login">Acessar minha conta</Link><span>{WHATSAPP_DISPLAY}</span></div></nav></div><div className="wp-footer-bottom"><span>© {new Date().getFullYear()} Weper Solutions.</span><div><Link to="/privacy">Privacidade</Link><Link to="/terms">Termos de uso</Link></div></div></div>    </footer>
    <button className="wp-contact-float" type="button" aria-label="Falar com a Weper pelo WhatsApp" onClick={() => openWhatsApp()}><MessageCircle size={22} /></button>
    <SubscriptionCaptureModal
      plan={tier}
      open={captureOpen}
      onClose={() => setCaptureOpen(false)}
      onPlanChange={(next) => setTierId(next.id)}
      onReady={(lead) => {
        setCaptureOpen(false);
        const next = new URLSearchParams({ plan: lead.planCode || tier.code, lead: lead.token });
        withPartnerRef(next, location.search);
        navigate(`${PATHS.SIGNUP}?${next.toString()}`);
      }}
    />
  </div>;
}
