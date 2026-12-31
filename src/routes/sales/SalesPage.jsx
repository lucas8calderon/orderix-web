import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { PRICING_TIERS, formatPrice, getMinimumPrice } from '../../config/pricingTiers';
import { loadCommercialPlans } from '../../services/commercialPlans';
import { getOfferedAddons, WEPER_CONNECT } from '../../services/addonService';
import { capturePartnerRef } from '../../services/partnerReferral';
import { trackMetaEvent } from '../../services/metaPixel';
import { PATHS } from '../../services/accessControl';
import { CONSENT_EVENT } from '../../analytics/analyticsConsent';
import {
  trackCalculatorUsed, trackExperimentView, trackPlanSelected, trackSubscriptionModalOpened, trackVideo,
} from '../../analytics/analyticsService';
import { usePlansView } from '../../analytics/usePlansView';
import PlanPicker from '../../commons/commercial/PlanPicker';
import PlanTicket from '../../commons/commercial/PlanTicket';
import SubscriptionCaptureModal from '../billing/SubscriptionCaptureModal';
import { applyDocumentMeta } from '../partners/partnerSeo';
import { SITE_VIDEOS, VideoPlayer } from '../home/components/SiteVideo';
import { WeperMark } from '../home/components/WeperMark';
import { openWhatsApp } from '../home/landingAssets';
import SavingsCalculator from './SavingsCalculator';
import { resolveExperiment, variantOf } from './experiments';
import { AUTHORIZED_CUSTOMERS } from './salesFeatures';
import { leadSource, signupUrl } from './salesUrl';
import {
  CHANNEL_NOTE, COMPARISON, DASHBOARD_SCREEN, DEMOS, GROWTH, ONBOARDING, ORDER_POINTS, PAINS, SALES_SEO, WINBACK_NOTE,
  buildFaqs, channelNames, channelsNeedNotice, controlPoints, deliveryOptions, needsNotice,
  resolveCampaign, resolveSegment, whatsappPoints,
} from './salesContent';
import trackingScreen from '../../assets/images/landing/features/delivery-acompanhamento.webp';
import '../home/styles/Rebrand.css';
import '../../commons/commercial/commercial.css';
import '../home/styles/ConnectSection.css';
import './SalesPage.css';

const PhonesDemo = lazy(() => import('../home/components/ConnectDemos').then((module) => ({ default: module.PhonesDemo })));
const OrdersDemo = lazy(() => import('../home/components/ConnectDemos').then((module) => ({ default: module.OrdersDemo })));

const WHATSAPP_TEXT = 'Olá! Estou na página da Weper e quero tirar uma dúvida antes de contratar.';
const CONVERSATION_IDS = needsNotice('gatilhos') ? ['reply', 'status', 'recovery'] : ['reply', 'status'];

const EMPTY_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

/**
 * Monta o conteúdo só quando ele se aproxima da tela, para não disputar a rede com a abertura.
 * O espaço fica reservado pela altura mínima da classe.
 */
function Nearby({ className, children }) {
  const box = useRef(null);
  const [near, setNear] = useState(typeof IntersectionObserver !== 'function');
  useEffect(() => {
    if (near || !box.current) return undefined;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setNear(true);
    }, { rootMargin: '600px 0px' });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, [near]);
  return <div className={className} ref={box}>{near ? children : null}</div>;
}

function Points({ items }) {
  return <ul className="vd-points">{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}

function Pairs({ items, className = '' }) {
  return (
    <dl className={`vd-pairs ${className}`.trim()}>
      {items.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}
    </dl>
  );
}

function Section({ id, title, lead, children, tone = '' }) {
  return (
    <section id={id} className={`vd-section${tone ? ` vd-section--${tone}` : ''}`} aria-labelledby={`${id}-title`} data-track-section={id}>
      <div className="wp-container">
        <header className="vd-head">
          <h2 className="wc-title" id={`${id}-title`}>{title}</h2>
          {lead ? <p className="wc-lead">{lead}</p> : null}
        </header>
        {children}
      </div>
    </section>
  );
}

function PlansLink({ children, className = '' }) {
  return <a className={`wc-button ${className}`.trim()} href="#plans">{children}<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /></a>;
}

/** Botão fixo do celular: entra quando o botão da abertura sai da tela e some nos planos. */
function useStickyCta(heroRef, plansRef) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver !== 'function' || !heroRef.current || !plansRef.current) return undefined;
    const seen = { hero: true, plans: false };
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.target === heroRef.current) seen.hero = entry.isIntersecting;
        else seen.plans = entry.isIntersecting;
      });
      setVisible(!seen.hero && !seen.plans);
    });
    observer.observe(heroRef.current);
    observer.observe(plansRef.current);
    return () => observer.disconnect();
  }, [heroRef, plansRef]);
  return visible;
}

/** Página de vendas para tráfego pago. Textos em salesContent.js, funções visíveis em salesFeatures.js. */
export default function SalesPage() {
  const { search, hash } = useLocation();
  const navigate = useNavigate();
  const campaign = useMemo(() => resolveCampaign(search), [search]);
  const segment = useMemo(() => resolveSegment(search), [search]);
  const [experiment] = useState(() => resolveExperiment(search));
  const [planCode, setPlanCode] = useState(PRICING_TIERS[0].code);
  const [, setCatalogTick] = useState(0);
  const [offer, setOffer] = useState(null);
  const [connect, setConnect] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const heroCta = useRef(null);
  const plansSection = useRef(null);
  const sticky = useStickyCta(heroCta, plansSection);
  usePlansView(plansSection);

  useEffect(() => applyDocumentMeta(SALES_SEO), []);
  useEffect(() => { capturePartnerRef(search); }, [search]);
  useEffect(() => {
    let active = true;
    loadCommercialPlans().then((plans) => { if (active && plans) setCatalogTick((value) => value + 1); });
    getOfferedAddons()
      .then((addons) => { if (active) setOffer(addons.find((item) => item.code === WEPER_CONNECT) || null); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  // "Voltar aos planos" chega com #plans antes de a página existir.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.();
  }, [hash]);

  // Uma vez por visita, assim que houver consentimento.
  useEffect(() => {
    let viewed = false;
    const report = () => window.setTimeout(() => {
      if (!viewed) viewed = Boolean(trackMetaEvent('ViewContent', { content_name: campaign.id, content_category: 'vendas' }));
      if (experiment.counts) trackExperimentView(experiment.id, experiment.variant, campaign.id);
    }, 0);
    report();
    window.addEventListener(CONSENT_EVENT, report);
    return () => window.removeEventListener(CONSENT_EVENT, report);
  }, [campaign.id, experiment]);

  const plan = PRICING_TIERS.find((item) => item.code === planCode) || PRICING_TIERS[0];
  const connectPrice = Number(offer?.monthlyPrice) || 0;
  const withConnect = connect && connectPrice > 0;
  const total = plan.monthlyPrice + (withConnect ? connectPrice : 0);
  const channels = channelNames();
  const title = variantOf(experiment, 'titulo') === 'b' ? campaign.titleB : campaign.title;
  const cta = variantOf(experiment, 'botao') === 'b' ? campaign.ctaB : campaign.cta;
  const order = variantOf(experiment, 'calculadora') === 'b'
    ? [...campaign.order.filter((item) => item !== 'calculator'), 'calculator']
    : campaign.order;

  const onVideo = useCallback((action, percent, video) => trackVideo(action, video.file, percent, campaign.id), [campaign.id]);
  const onCalculator = useCallback((band) => trackCalculatorUsed(band, campaign.id), [campaign.id]);

  function openCapture() {
    trackPlanSelected(plan.code, 'sales_plans');
    trackSubscriptionModalOpened(plan.code, 'sales_plans');
    setCaptureOpen(true);
  }

  function askOnWhatsApp() {
    trackMetaEvent('Contact', { content_name: campaign.id });
    openWhatsApp(WHATSAPP_TEXT);
  }

  // Quem vem pelo WhatsApp ou pelas integrações precisa do módulo: o preço da abertura já soma os dois.
  let price = <>A partir de <strong>{formatPrice(getMinimumPrice())}</strong> por mês. Integração com aplicativos e WhatsApp automático são opcionais.</>;
  if (campaign.withConnect) {
    price = connectPrice
      ? <>A partir de <strong>{formatPrice(getMinimumPrice() + connectPrice)}</strong> por mês: plano Inicial mais o módulo Weper Connect.</>
      : <>A partir de <strong>{formatPrice(getMinimumPrice())}</strong> por mês, mais o módulo Weper Connect.</>;
  }
  const priceLine = <p className="vd-price">{price}</p>;
  const priceFirst = variantOf(experiment, 'preco') === 'b';

  const whatsappBlock = (
    <div className="vd-row home-connect" key="whatsapp">
      <div className="vd-copy">
        <h3 className="wc-subtitle">No WhatsApp da sua loja</h3>
        <Points items={whatsappPoints()} />
        {needsNotice('gatilhos') ? <p className="wc-note">{WINBACK_NOTE}</p> : null}
      </div>
      <Nearby className="vd-phones"><Suspense fallback={null}><PhonesDemo ids={CONVERSATION_IDS} /></Suspense></Nearby>
    </div>
  );
  const ordersBlock = (
    <div className="vd-row vd-row--wide home-connect" key="orders">
      <div className="vd-copy">
        <h3 className="wc-subtitle">{channels} na mesma cozinha</h3>
        <Points items={ORDER_POINTS} />
        {channelsNeedNotice() ? <p className="wc-note">{CHANNEL_NOTE}</p> : null}
      </div>
      <Nearby className="vd-laptop"><Suspense fallback={null}><OrdersDemo /></Suspense></Nearby>
    </div>
  );

  const sections = {
    pains: (
      <Section key="pains" id="dores" title="Isso acontece no seu estabelecimento?">
        <ul className="vd-pains">{PAINS.map((item) => <li key={item}>{item}</li>)}</ul>
        <p className="vd-answer">A Weper junta pedidos, cozinha, delivery e vendas em um só lugar.</p>
      </Section>
    ),
    calculator: (
      <Section key="calculator" id="calculadora" tone="soft" title="Quanto fica no aplicativo todo mês?" lead="Coloque os números da sua loja e compare com o seu próprio delivery.">
        <SavingsCalculator
          connectPrice={connectPrice}
          connect={connect}
          onConnectChange={setConnect}
          onPlan={setPlanCode}
          onUse={onCalculator}
        />
      </Section>
    ),
    growth: (
      <Section key="growth" id="vender-mais" title="Mais motivos para comprar e para voltar">
        <div className="vd-row">
          <Nearby className="vd-media vd-media--video"><VideoPlayer video={SITE_VIDEOS.adicional} onProgress={onVideo} /></Nearby>
          <div className="vd-copy">
            {segment.image ? <Nearby className="vd-segment"><img src={segment.image} alt="" decoding="async" /></Nearby> : null}
            <p className="vd-example">O cliente escolhe {segment.main} e a loja oferece {segment.extra}. Um toque e entra no carrinho.</p>
            <Pairs items={GROWTH} />
          </div>
        </div>
      </Section>
    ),
    connect: (
      <Section key="connect" id="connect" title={campaign.ordersFirst ? 'Os pedidos chegam juntos e o WhatsApp responde sozinho' : 'Seu WhatsApp responde enquanto você cozinha'}>
        <div className="vd-stack">
          {campaign.ordersFirst ? [ordersBlock, whatsappBlock] : [whatsappBlock, ordersBlock]}
          <p className="vd-module">
            Tudo isso vem no <strong>Weper Connect</strong>, um módulo opcional
            {connectPrice ? <>: <strong>{formatPrice(connectPrice)} por mês</strong>, somado ao plano.</> : ', cobrado à parte do plano.'}
          </p>
        </div>
      </Section>
    ),
    delivery: (
      <Section key="delivery" id="entrega" tone="soft" title="A entrega continua do seu jeito">
        <div className="vd-row">
          <div className="vd-copy">
            <Pairs items={deliveryOptions()} />
            <p>Comissão é um percentual da venda. Entrega é o custo de levar o pedido, e é você quem escolhe quanto cobrar por ela.</p>
          </div>
          <Nearby className="vd-media vd-media--optional">
            <img className="vd-phone" src={trackingScreen} alt="Página em que o cliente acompanha o pedido, do preparo até a entrega" width={640} height={1313} decoding="async" />
          </Nearby>
        </div>
      </Section>
    ),
    control: (
      <Section key="control" id="controle" title="Saiba como está o mês antes de ele acabar">
        <Nearby className="vd-screen"><img {...DASHBOARD_SCREEN} alt={DASHBOARD_SCREEN.alt} decoding="async" /></Nearby>
        <Pairs items={controlPoints()} className="vd-pairs--columns" />
      </Section>
    ),
    compare: (
      <Section key="compare" id="comparacao" title="Várias ferramentas ou uma só">
        <table className="vd-compare">
          <thead><tr><th scope="col">Com ferramentas separadas</th><th scope="col">Com a Weper</th></tr></thead>
          <tbody>{COMPARISON.map(([before, after]) => <tr key={before}><td>{before}</td><td>{after}</td></tr>)}</tbody>
        </table>
      </Section>
    ),
    onboarding: (
      <Section key="onboarding" id="implantacao" tone="soft" title="Você não precisa cadastrar tudo sozinho">
        <ol className="vd-steps">
          {ONBOARDING.map(([step, text]) => <li key={step}><strong>{step}</strong><p>{text}</p></li>)}
        </ol>
      </Section>
    ),
    proof: (
      <Section key="proof" id="demonstracao" title="Faça um pedido de teste agora" lead="Peça como o seu cliente pediria. Nada é cobrado nem enviado.">
        <div className="vd-demos">
          {DEMOS.map((demo) => (
            <a key={demo.slug} href={`${PATHS.DEMO}/${demo.slug}`} target="_blank" rel="noreferrer">
              <Nearby className="vd-cover"><img src={demo.cover} alt="" decoding="async" /></Nearby>
              <span><strong>{demo.name}</strong><span className="wc-note">{demo.type}, abre em outra aba</span></span>
            </a>
          ))}
        </div>
        {AUTHORIZED_CUSTOMERS.length ? (
          <ul className="vd-customers">
            {AUTHORIZED_CUSTOMERS.map((item) => <li key={item.name}><a href={item.url} target="_blank" rel="noreferrer">{item.name}</a>{item.quote ? <p>{item.quote}</p> : null}</li>)}
          </ul>
        ) : null}
      </Section>
    ),
  };

  const showVideo = variantOf(experiment, 'midia') !== 'b';

  return (
    <div className="wp-site wc vd">
      <a className="wp-skip" href="#conteudo">Ir para o conteúdo</a>
      <header className="vd-header">
        <div className="wp-container">
          <WeperMark size={32} />
          <button type="button" className="wc-link" onClick={askOnWhatsApp}>Tirar uma dúvida</button>
        </div>
      </header>

      <main id="conteudo">
        <section className="vd-hero" data-track-section="hero">
          <div className="wp-container vd-hero-grid">
            <div className="vd-hero-copy">
              {campaign.hook ? <p className="vd-hook">{campaign.hook}</p> : null}
              <h1>{title}</h1>
              <p className="wc-lead">{campaign.text}</p>
              {priceFirst ? priceLine : null}
              <div ref={heroCta}><PlansLink className="vd-cta">{cta}</PlansLink></div>
              {priceFirst ? null : priceLine}
              <ul className="vd-trust">
                <li>Sem comissão por pedido</li>
                <li>Suporte 24 horas</li>
                <li>Cardápio montado com a nossa equipe</li>
              </ul>
            </div>
            <div className={`vd-hero-media${showVideo ? '' : ' vd-hero-media--screen'}`}>
              <picture>
                {/* Com o vídeo na abertura, a tela não aparece no celular: evita baixar à toa. */}
                {showVideo ? <source media="(max-width: 899px)" srcSet={EMPTY_IMAGE} /> : null}
                <img className="vd-hero-screen" {...campaign.screen} alt={campaign.screen.alt} />
              </picture>
              {showVideo ? <VideoPlayer key={campaign.video.file} video={campaign.video} eager onProgress={onVideo} /> : null}
              {showVideo && campaign.videoNote ? <p className="wc-note">{campaign.videoNote}</p> : null}
            </div>
          </div>
        </section>

        {order.map((name) => sections[name])}

        <section id="plans" ref={plansSection} className="vd-section vd-section--soft" aria-labelledby="planos-title" data-track-section="sales_plans">
          <div className="wp-container">
            <header className="vd-head">
              <h2 className="wc-title" id="planos-title">Todos os recursos em todos os planos</h2>
              <p className="wc-lead">O valor acompanha o faturamento da sua loja. Sem comissão por pedido.</p>
            </header>
            <div className="vd-offer" data-plans-sentinel="">
              <div>
                <PlanPicker plans={PRICING_TIERS} value={plan.code} onChange={(next) => setPlanCode(next.code)} name="sales-plan" />
                {connectPrice ? (
                  <label className={`wc-plan vd-addon${connect ? ' is-selected' : ''}`}>
                    <input type="checkbox" checked={connect} onChange={(event) => setConnect(event.target.checked)} />
                    <span className="wc-plan-body">
                      <span className="wc-leader"><span>Weper Connect</span><span>+ {formatPrice(connectPrice)}<small>/mês</small></span></span>
                      <span className="wc-plan-meta">{campaign.withConnect ? 'Marque para ter' : 'Opcional.'} WhatsApp automático e integração com {channels}.{channelsNeedNotice() ? ` ${CHANNEL_NOTE}` : ''}</span>
                    </span>
                  </label>
                ) : null}
              </div>
              <PlanTicket
                plan={plan}
                action={(
                  <button type="button" className="wc-button wc-button--block vd-cta" onClick={openCapture}>
                    Contratar o plano {plan.name}<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                )}
                lines={[
                  ...(withConnect ? [['Weper Connect', `+ ${formatPrice(connectPrice)}`], ['Total por mês', formatPrice(total)]] : []),
                  ['Salão, balcão, delivery e cozinha', 'Incluído'],
                  ['Estoque e painel de vendas', 'Incluído'],
                  ['Montagem do cardápio', 'Incluída'],
                  ['Comissão por pedido', 'Nenhuma'],
                  ['Pagamento', 'Cartão ou Pix'],
                ]}
              >
                <button type="button" className="wc-link" onClick={askOnWhatsApp}>Tirar uma dúvida no WhatsApp</button>
              </PlanTicket>
            </div>
          </div>
        </section>

        <Section id="duvidas" title="Dúvidas antes de contratar">
          <div className="vd-faq">
            {buildFaqs(connectPrice ? formatPrice(connectPrice) : '').map(([question, answer]) => (
              <details key={question}><summary>{question}<ChevronDown size={19} aria-hidden="true" /></summary><p>{answer}</p></details>
            ))}
          </div>
        </Section>

        <section className="vd-close" data-track-section="final">
          <div className="wp-container">
            <h2 className="wc-title">Seu restaurante merece vender mais e lucrar melhor</h2>
            <div className="vd-close-actions">
              <PlansLink className="vd-cta">Quero começar com a Weper</PlansLink>
              <button type="button" className="wc-button vd-outline" onClick={askOnWhatsApp}>Conversar com um especialista</button>
            </div>
          </div>
        </section>
      </main>

      <footer className="vd-footer">
        <div className="wp-container">
          <span>© {new Date().getFullYear()} Weper Solutions</span>
          <nav aria-label="Links do rodapé"><Link to={PATHS.PRIVACY}>Privacidade</Link><Link to={PATHS.TERMS}>Termos de uso</Link></nav>
        </div>
      </footer>

      {sticky ? (
        <div className="vd-sticky" data-track-section="sticky">
          <PlansLink className="wc-button--block vd-cta">{cta}</PlansLink>
        </div>
      ) : null}

      <SubscriptionCaptureModal
        plan={plan}
        open={captureOpen}
        source={leadSource(campaign.id, experiment)}
        onClose={() => setCaptureOpen(false)}
        onReady={(lead) => {
          setCaptureOpen(false);
          const code = lead.planCode || plan.code;
          if (lead.created) trackMetaEvent('Lead', { value: plan.monthlyPrice, currency: 'BRL', content_name: code });
          navigate(signupUrl({ planCode: code, leadToken: lead.token, connect: withConnect, search }));
        }}
      />
    </div>
  );
}
