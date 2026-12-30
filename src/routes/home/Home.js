import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, Menu, MessageCircle, X } from 'lucide-react';
import PricingSection from './components/PricingSection';
import FeatureShowcase, { OrderFlow } from './components/FeatureShowcase';
import ConnectSection from './components/ConnectSection';
import { SITE_VIDEOS, VideoSection } from './components/SiteVideo';
import { WeperMark } from './components/WeperMark';
import { FEATURE_PAGES } from './features/featurePages';
import { PRICING_TIERS, formatPrice, getMinimumPrice, getMaximumPrice } from '../../config/pricingTiers';
import { getOfferedAddons, WEPER_CONNECT } from '../../services/addonService';
import { loadCommercialPlans } from '../../services/commercialPlans';
import { PATHS } from '../../services/accessControl';
import { capturePartnerRef, withPartnerRef } from '../../services/partnerReferral';
import { usePlansView } from '../../analytics/usePlansView';
import { trackPlanSelected, trackSubscriptionModalOpened } from '../../analytics/analyticsService';
import SubscriptionCaptureModal from '../billing/SubscriptionCaptureModal';
import { openWhatsApp, WHATSAPP_DISPLAY } from './landingAssets';
import heroDesktop from '../../assets/images/landing/features/salao-pdv.webp';
import heroPhone from '../../assets/images/landing/features/garcom-mesas.webp';
import './styles/Rebrand.css';
import '../../commons/commercial/commercial.css';
import './styles/HomePage.css';

/** Lojas de demonstração: o pedido é simulado e nada é enviado. */
const DEMOS = [
  { slug: 'weper-burger', name: 'Weper Burger', type: 'Hamburgueria', cover: '/images/demo/burger/cover.jpg' },
  { slug: 'weper-pizza', name: 'Weper Pizza', type: 'Pizzaria', cover: '/images/demo/pizza/cover.jpg' },
  { slug: 'weper-pastel', name: 'Weper Pastel', type: 'Pastelaria', cover: '/images/demo/pastel/cover.jpg' },
];

const NAV = [['solucoes', 'Como funciona'], ['funcionalidades', 'Funcionalidades'], ['demo', 'Demonstração'], ['plans', 'Preços'], ['faq', 'Dúvidas']];

/** Respostas conferidas no backend (assinatura, cancelamento, troca de plano) e no doc 12. */
const buildFaqs = (connectOffer) => [
  ['Como escolho o plano?', 'Pelo faturamento mensal do seu estabelecimento. Veja em qual faixa ele está e contrate o plano dela. Os recursos do plano são os mesmos em todos.'],
  ['Posso mudar de plano depois?', 'Pode. Fale com a nossa equipe pelo WhatsApp e ela agenda a troca, com a data em que o novo valor começa a valer. Passar da faixa não bloqueia os pedidos.'],
  ['Existe alguma taxa além da mensalidade?', `Da Weper, não: nem comissão, nem taxa por pedido. A mensalidade vai de ${formatPrice(getMinimumPrice())} a ${formatPrice(getMaximumPrice())}. O Weper Connect é um módulo opcional${connectOffer ? `, de ${formatPrice(Number(connectOffer.monthlyPrice))} por mês` : ', cobrado à parte'}. As taxas de maquininha, Pix ou cartão das suas vendas continuam com a instituição que processa o pagamento.`],
  ['Como funciona o pagamento da assinatura?', 'A cobrança é mensal. No cartão de crédito, ela se renova sozinha. No Pix, você recebe uma cobrança nova a cada mês e paga manualmente.'],
  ['Como funciona o cancelamento?', 'O administrador da loja cancela a renovação no próprio painel, nas configurações. O acesso continua completo até o fim do período já pago.'],
  ['Quanto tempo leva para começar a usar?', 'O convite de acesso vai para o seu e-mail depois que o pagamento é confirmado. Com a senha criada, você já entra no painel. O tempo até o primeiro pedido depende do tamanho do seu cardápio.'],
  ['Preciso cadastrar todos os produtos sozinho?', 'Não. A montagem e a configuração do cardápio com a nossa equipe fazem parte de todos os planos. Depois, você altera produtos e preços quando quiser.'],
  ['Preciso instalar algum programa?', 'O painel abre no navegador do computador, sem instalação. O app do garçom e o autoatendimento são instalados em aparelhos Android.'],
  ['Posso usar a Weper pelo celular?', 'Sim. A equipe atende pelo app do garçom no Android, e o cliente abre o cardápio e o delivery no navegador do celular dele.'],
  ['Como funciona o suporte?', 'O atendimento é feito por pessoas, 24 horas, pelo WhatsApp. É o mesmo suporte em todos os planos.'],
];

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [tierId, setTierId] = useState(PRICING_TIERS[0].id);
  const [, setPlanCatalogTick] = useState(0);
  useEffect(() => {
    let active = true;
    loadCommercialPlans().then((plans) => {
      if (active && plans) setPlanCatalogTick((value) => value + 1);
    });
    return () => { active = false; };
  }, []);
  const [connectOffer, setConnectOffer] = useState(null);
  useEffect(() => {
    let active = true;
    getOfferedAddons().then((addons) => {
      if (active) setConnectOffer(addons.find((item) => item.code === WEPER_CONNECT) || null);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  const menuButton = useRef(null);
  const plansSection = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const [captureOpen, setCaptureOpen] = useState(false);
  usePlansView(plansSection);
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
  // O conteúdo entra depois do HTML, então o navegador não encontra a âncora (ex.: /#plans) sozinho.
  useEffect(() => {
    if (!location.hash) return;
    document.getElementById(location.hash.slice(1))?.scrollIntoView?.();
  }, [location.hash]);
  useEffect(() => {
    const escape = event => { if (event.key === 'Escape' && menuOpen) { setMenuOpen(false); menuButton.current?.focus(); } };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [menuOpen]);
  return <div className="wp-site wc home">
    <a className="wp-skip" href="#wp-main">Ir para o conteúdo</a>
    <header className="wp-header"><div className="wp-container wp-header-inner">
      <a href="#home" className="wp-logo" aria-label="Weper, início" onClick={() => setMenuOpen(false)}><WeperMark size={34} /></a>
      <button ref={menuButton} className="wp-menu-toggle" type="button" aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'} aria-expanded={menuOpen} aria-controls="wp-navigation" onClick={() => setMenuOpen(open => !open)}>{menuOpen ? <X /> : <Menu />}</button>
      <nav id="wp-navigation" aria-label="Navegação principal" className={menuOpen ? 'wp-navigation is-open' : 'wp-navigation'}>
        <Link to={PATHS.DELIVERY_LANDING} onClick={() => setMenuOpen(false)}>Delivery</Link>
        {NAV.map(([id, label]) => <a key={id} href={`#${id}`} onClick={() => setMenuOpen(false)}>{label}</a>)}
        <Link to={PATHS.PARTNERS} onClick={() => setMenuOpen(false)}>Parceiros</Link>
        <Link to="/login" className="wp-mobile-login">Entrar</Link>
      </nav>
      <div className="wp-header-actions"><Link to="/login">Entrar</Link><a className="wc-button" href="#plans">Contratar</a></div>
    </div></header>
    <main id="wp-main">
      <section id="home" className="home-hero">
        <div className="wp-container">
          <div className="home-hero-copy">
            <h1>O pedido sai da mesa, chega à cozinha e fecha no caixa</h1>
            <div className="home-hero-side">
              <p className="wc-lead">
                A Weper é o sistema de gestão para restaurantes, pizzarias, hamburguerias, bares e cafés.
                Salão, balcão, delivery e cozinha funcionam juntos.
              </p>
              <div className="home-actions">
                <a className="wc-button" href="#plans">Ver planos e preços<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /></a>
                <a className="wc-button wc-button--quiet" href="#demo">Testar um cardápio</a>
              </div>
              <p className="wc-note">A partir de {formatPrice(getMinimumPrice())} por mês, sem comissão por pedido.</p>
            </div>
          </div>
          <div className="home-hero-shot">
            <div className="home-hero-desktop">
              <img src={heroDesktop} alt="Tela do caixa da Weper: produtos do balcão e o pedido pronto para cobrar" width={1600} height={1000} />
            </div>
            <div className="home-hero-phone">
              <img src={heroPhone} alt="App do garçom da Weper com as mesas livres e ocupadas" width={640} height={1367} />
            </div>
          </div>
        </div>
      </section>

      <VideoSection
        id="video"
        video={SITE_VIDEOS.operacao}
        title="Conheça a Weper em um minuto"
        text="Veja como o salão, o delivery, a cozinha e o estoque do seu estabelecimento funcionam em um só sistema."
        points={['Pedidos do salão, do balcão e do delivery na mesma cozinha', 'Delivery próprio, sem comissão por pedido', 'Vendas e estoque atualizados a cada pedido']}
        actions={<a className="wc-button" href="#plans">Ver planos e preços</a>}
      />

      <OrderFlow />

      <FeatureShowcase />

      <ConnectSection offer={connectOffer} />

      <section id="demo" className="wp-section">
        <div className="wp-container">
          <header className="home-head">
            <h2 className="wc-title">Faça um pedido de teste</h2>
            <p className="wc-lead">Abra uma das lojas de demonstração e peça como o seu cliente pediria. Nada é cobrado nem enviado.</p>
          </header>
          <div className="home-demos">
            {DEMOS.map((demo) => (
              <Link to={`/demo/${demo.slug}`} key={demo.slug} className="home-demo">
                <img src={demo.cover} alt="" loading="lazy" decoding="async" />
                <span><strong>{demo.name}</strong><span className="wc-note">{demo.type}</span></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <PricingSection
        ref={plansSection}
        plans={PRICING_TIERS}
        plan={tier}
        onPlanChange={(next) => setTierId(next.id)}
        onSubscribe={openCapture}
      />

      <section id="faq" className="wp-section"><div className="wp-container wp-faq-grid"><div><h2 className="wc-title">Dúvidas antes de contratar</h2><p>Se a sua não estiver aqui, pergunte para a nossa equipe.</p><button type="button" className="wc-link" onClick={() => openWhatsApp()}>Converse com a equipe</button></div><div className="wp-faq-list">{buildFaqs(connectOffer).map(([question,answer]) => <details key={question}><summary>{question}<ChevronDown size={19} /></summary><p>{answer}</p></details>)}</div></div></section>

      <section className="home-close">
        <div className="wp-container">
          <div>
            <h2 className="wc-title">Conte como é o seu atendimento</h2>
            <p>A nossa equipe mostra como ele funcionaria na Weper e ajuda você a escolher o plano.</p>
          </div>
          <div className="home-actions">
            <button type="button" className="wc-button" onClick={() => openWhatsApp()}>Falar com a equipe</button>
            <a className="wc-button wc-button--outline" href="#plans">Rever os planos</a>
          </div>
        </div>
      </section>
    </main>
    <footer className="wp-footer"><div className="wp-container"><div className="wp-footer-top"><div><a href="#home" className="wp-logo" aria-label="Weper, início"><WeperMark size={32} /></a><p>Do pedido ao resultado</p></div><nav aria-label="Links do rodapé"><div><strong>Funcionalidades</strong>{FEATURE_PAGES.map(page => <Link key={page.path} to={page.path}>{page.label}</Link>)}<a href="#connect">Weper Connect</a></div><div><strong>Weper</strong><a href="#solucoes">Como funciona</a><a href="#demo">Demonstração</a><a href="#plans">Preços</a><Link to={PATHS.PARTNERS}>Parceiros</Link><Link to={PATHS.PARTNERS_LOGIN}>Área de Parceiros</Link></div><div><strong>Contato</strong><button onClick={() => openWhatsApp()} type="button">Fale com a equipe</button><Link to="/login">Acessar minha conta</Link><span>{WHATSAPP_DISPLAY}</span></div></nav></div><div className="wp-footer-bottom"><span>© {new Date().getFullYear()} Weper Solutions.</span><div><Link to="/privacy">Privacidade</Link><Link to="/terms">Termos de uso</Link></div></div></div>    </footer>
    <button className="wp-contact-float" type="button" aria-label="Falar com a Weper pelo WhatsApp" onClick={() => openWhatsApp()}><MessageCircle size={22} /></button>
    <SubscriptionCaptureModal
      plan={tier}
      open={captureOpen}
      onClose={() => setCaptureOpen(false)}
      onReady={(lead) => {
        setCaptureOpen(false);
        const next = new URLSearchParams({ plan: lead.planCode || tier.code, lead: lead.token });
        withPartnerRef(next, location.search);
        navigate(`${PATHS.SIGNUP}?${next.toString()}`);
      }}
    />
  </div>;
}
