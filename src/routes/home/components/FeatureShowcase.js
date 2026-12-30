import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ORDER_FLOW, SHOWCASE_BLOCKS } from '../featureShowcaseData';
import { PATHS } from '../../../services/accessControl';
import '../styles/FeatureShowcase.css';

const unique = key => [...new Map(ORDER_FLOW.steps.map(item => [item[key].src, item[key]])).values()];

/** Telas empilhadas num aparelho desenhado em CSS. A tela muda só quando a pessoa escolhe. */
function DeviceFrame({ type, size, screens, active }) {
  return (
    <div className={`wp-device wp-device--${type}`}>
      <div className="wp-device__screen" style={{ aspectRatio: `${size.width} / ${size.height}` }}>
        {screens.map((screen, index) => (
          <img
            key={screen.src}
            src={screen.src}
            alt={index === active ? screen.alt : ''}
            aria-hidden={index === active ? undefined : true}
            className={index === active ? 'is-active' : undefined}
            width={size.width}
            height={size.height}
            loading="lazy"
            decoding="async"
          />
        ))}
      </div>
    </div>
  );
}

function MoreLink({ to, label }) {
  return <Link to={to} className="home-more">{label}<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /></Link>;
}

/** O caminho de um pedido do delivery, com as telas reais do cliente e da cozinha lado a lado. */
export function OrderFlow() {
  const [active, setActive] = useState(0);
  const step = ORDER_FLOW.steps[active];
  const phones = unique('phone');
  const tablets = unique('tablet');

  return (
    <section id="solucoes" className="wp-section home-flow">
      <div className="wp-container">
        <header className="home-head">
          <h2 className="wc-title">{ORDER_FLOW.title}</h2>
          <p className="wc-lead">{ORDER_FLOW.text}</p>
        </header>
        <div className="home-flow-grid">
          <div className="home-flow-side">
            <ol className="home-steps" aria-label="Caminho do pedido">
              {ORDER_FLOW.steps.map((item, index) => (
                <li key={item.label}>
                  <button
                    type="button"
                    className={index === active ? 'is-active' : undefined}
                    aria-current={index === active ? 'step' : undefined}
                    onClick={() => setActive(index)}
                  >
                    <span className="home-step-number" aria-hidden="true">{index + 1}.</span>
                    <span><strong>{item.label}</strong><small>{item.detail}</small></span>
                  </button>
                </li>
              ))}
            </ol>
            <MoreLink {...ORDER_FLOW.link} />
          </div>
          <figure className={`home-stage is-focus-${step.focus}`}>
            <div className="home-stage-screens">
              <DeviceFrame type="tablet" size={ORDER_FLOW.tabletSize} screens={tablets} active={tablets.indexOf(step.tablet)} />
              <DeviceFrame type="phone" size={ORDER_FLOW.phoneSize} screens={phones} active={phones.indexOf(step.phone)} />
            </div>
            <figcaption className="wc-note">Telas do sistema com dados da loja de demonstração.</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

function AreaBlock({ block }) {
  const [active, setActive] = useState(0);
  const headingId = `area-${block.id}`;

  return (
    <article className={`home-area home-area--${block.device}`} aria-labelledby={headingId}>
      <div className="home-area-copy">
        <h3 id={headingId}>{block.title}</h3>
        <p>{block.text}</p>
        <ul>{block.points.map(point => <li key={point}>{point}</li>)}</ul>
        {block.links.length ? <div className="home-area-links">{block.links.map(link => link.button ? <Link key={link.to} to={link.to} className="wc-button">{link.label}<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /></Link> : <MoreLink key={link.to} {...link} />)}</div> : null}
      </div>
      <div className="home-area-visual">
        <div className="home-tabs" role="group" aria-label={`Telas: ${block.name}`}>
          {block.screens.map((screen, index) => (
            <button type="button" key={screen.label} aria-pressed={index === active} onClick={() => setActive(index)}>{screen.label}</button>
          ))}
        </div>
        <DeviceFrame type={block.device} size={block.size} screens={block.screens} active={active} />
      </div>
    </article>
  );
}

export default function FeatureShowcase() {
  return (
    <section id="funcionalidades" className="wp-section home-areas">
      <div className="wp-container">
        <header className="home-head">
          <h2 className="wc-title">Cada pessoa da equipe com a tela do trabalho dela</h2>
          <p className="wc-lead">O garçom usa o celular, o caixa usa o computador e o dono acompanha os números. Todos veem o mesmo pedido.</p>
        </header>
        <div className="home-areas-grid">
          <article className="home-highlight" aria-labelledby="area-delivery-proprio">
            <div>
              <h3 id="area-delivery-proprio">Delivery próprio, sem comissão por pedido</h3>
              <p>O cliente pede pelo link da sua loja e o pedido cai direto na cozinha. Veja os vídeos e calcule quanto fica com você.</p>
            </div>
            <Link to={PATHS.DELIVERY_LANDING} className="wc-button">Conhecer o delivery<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /></Link>
          </article>
          {SHOWCASE_BLOCKS.map(block => <AreaBlock key={block.id} block={block} />)}
          <article className="home-connect-link" aria-labelledby="area-connect">
            <div>
              <h3 id="area-connect">No WhatsApp: respostas e avisos automáticos</h3>
              <p>Com o módulo opcional Weper Connect, a loja responde sozinha, avisa cada etapa do pedido e recebe os aplicativos de entrega no mesmo painel.</p>
            </div>
            <a href="#connect" className="home-more">Conhecer o Weper Connect<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /></a>
          </article>
        </div>
      </div>
    </section>
  );
}
