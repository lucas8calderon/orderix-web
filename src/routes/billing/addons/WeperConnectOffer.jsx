import { useRef, useState } from 'react';
import { Button } from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CheckIcon from '@mui/icons-material/Check';
import { contractAddon, getAddonCheckout } from '../../../services/addonService';
import { formatMoney } from '../subscriptionBillingModel';
import { SubscriptionPixPayModal } from '../SubscriptionPixPayModal';
import { BrandRow } from './ConnectBrands';
import { ConnectFeatures } from './ConnectFeatures';
import {
  DELIVERY_BENEFITS, DELIVERY_STEPS, MARKETPLACE_BENEFITS, VALUE_POINTS, WHATSAPP_BENEFITS,
} from './connectContent';
import { OrdersDashboardPreview } from './ConnectOrdersDemo';
import { WhatsAppDemoCarousel } from './ConnectPhones';
import { amountToday, ConnectPricingCard } from './ConnectPricingCard';
import { ConnectSimulator } from './ConnectSimulator';
import { useConnectContract } from './useConnectContract';
import { useInView } from './useInView';
import { CHANNEL_NOTE, REVIEW_TEXT } from './weperConnectModel';
import './WeperConnect.css';
import './ConnectLanding.css';

const PIX_TEXTS = {
  title: 'Ativar Weper Connect',
  image: 'QR Code Pix do Weper Connect',
  hint: 'Cobrança única. O módulo é liberado assim que o pagamento for confirmado.',
  processing: REVIEW_TEXT,
  confirmedTitle: 'Weper Connect ativado!',
  confirmedText: 'WhatsApp e integrações já estão liberados para a sua loja.',
  confirmedAction: 'Começar a usar',
};

function ConnectPixModal({ addon, state }) {
  return (
    <SubscriptionPixPayModal
      open={state.payOpen}
      invoiceId={addon.checkout?.id}
      amount={addon.checkout?.amount}
      texts={PIX_TEXTS}
      source={{
        generate: async () => {
          const current = await getAddonCheckout();
          if (current.checkout?.pix || current.checkout?.status !== 'OPEN') return current.checkout;
          return (await contractAddon({ mode: 'NOW', expectedAmount: current.quote.amount })).checkout;
        },
        read: async () => (await getAddonCheckout()).checkout,
      }}
      onClose={state.closePay}
      onPaid={state.closePay}
    />
  );
}

function SectionHead({ id, title, lead, children }) {
  return (
    <header className="cx-head">
      <h2 id={id}>{title}</h2>
      <p className="cx-lead">{lead}</p>
      {children ? <p className="cx-muted">{children}</p> : null}
    </header>
  );
}

function BenefitList({ items }) {
  return (
    <ul className="cx-benefits">
      {items.map(({ icon: Icon, title, lead, text }) => (
        <li key={title}>
          <Icon aria-hidden="true" />
          <div>
            <h3>{title}</h3>
            <p className="cx-benefits__lead">{lead}</p>
            <p>{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Versão curta, usada no modal de Minha assinatura. */
export function WeperConnectSummary({ addon, onChange }) {
  const state = useConnectContract(addon, onChange);
  if (!addon) return null;
  return (
    <div className="cx-summary">
      <div>
        <h2>Mais vendas. Menos trabalho. Tudo conectado.</h2>
        <BrandRow />
        <ConnectFeatures />
        <p className="connect-note">{CHANNEL_NOTE}</p>
      </div>
      <ConnectPricingCard addon={addon} state={state} headingLevel="h3" />
      <ConnectPixModal addon={addon} state={state} />
    </div>
  );
}

/**
 * Página comercial do módulo. Aparece no lugar do WhatsApp e das Integrações só quando a loja não tem acesso.
 * Todos os valores vêm do servidor.
 */
export function WeperConnectOffer({ addon, onChange, onBrowse }) {
  const cardRef = useRef(null);
  const [paused, setPaused] = useState(false);
  const state = useConnectContract(addon, onChange);
  const cardVisible = useInView(cardRef, { threshold: 0.2, fallback: false });

  if (!addon) return null;

  const price = formatMoney(addon.monthlyPrice);
  const goToCard = () => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    cardRef.current?.scrollIntoView?.({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    cardRef.current?.focus?.({ preventScroll: true });
  };
  // O mesmo fluxo do card. Sem valor para hoje, leva ao card, onde estão as outras opções.
  const activate = async () => {
    if (!state.canPayNow) { goToCard(); return; }
    await state.payNow();
  };
  const showBar = (state.canPayNow || state.canRenew) && !state.payOpen && !cardVisible;

  return (
    <section className="cx" aria-label="Weper Connect">
      <div className="cx-layout">
        <div className="cx-main">
          <header className="cx-hero">
            <p className="cx-kicker">WEPER CONNECT</p>
            <h1>Mais vendas. Menos trabalho. Tudo conectado.</h1>
            <p>
              Automatize seu atendimento, fidelize seus clientes e centralize todos os seus canais de venda em uma única
              operação. Tenha mais tempo para cuidar do seu negócio enquanto a tecnologia trabalha por você.
            </p>
            <BrandRow />
            <p className="cx-hero__price"><strong>{price}/mês</strong> adicional à sua assinatura atual.</p>
          </header>

          <section className="cx-section" aria-labelledby="cx-whatsapp">
            <SectionHead
              id="cx-whatsapp"
              title="Seu WhatsApp trabalhando por você."
              lead="Automatize seu atendimento, mantenha seus clientes informados e transforme conversas em novas oportunidades de venda."
            />
            <WhatsAppDemoCarousel paused={paused} onPause={setPaused} />
            <BenefitList items={WHATSAPP_BENEFITS} />
          </section>

          <section className="cx-section" aria-labelledby="cx-marketplaces">
            <SectionHead
              id="cx-marketplaces"
              title="Todos os seus canais de venda. Uma única operação."
              lead="Venda em diferentes plataformas sem precisar gerenciar vários aplicativos ao mesmo tempo."
            >
              Enquanto os pedidos chegam, você e sua equipe focam no que importa: preparar, atender e entregar com qualidade.
            </SectionHead>
            <BrandRow only={['ifood', 'food99', 'keeta']} label="Plataformas de delivery" />
            <OrdersDashboardPreview paused={paused} onPause={setPaused} />
            <p className="cx-note">{CHANNEL_NOTE}</p>
            <BenefitList items={MARKETPLACE_BENEFITS} />
          </section>

          <section className="cx-section" aria-labelledby="cx-delivery">
            <SectionHead
              id="cx-delivery"
              title="Venda pelo seu delivery. Tenha mais liberdade na entrega."
              lead="Fortaleça seu canal próprio de vendas e escolha como entregar, conforme a disponibilidade dos serviços."
            />
            <ol className="cx-flow" aria-label="Caminho do pedido no delivery próprio">
              {DELIVERY_STEPS.map(({ icon: Icon, label }) => <li key={label}><Icon aria-hidden="true" />{label}</li>)}
            </ol>
            <ul className="cx-checks">
              {DELIVERY_BENEFITS.map((item) => (
                <li key={item}><CheckIcon aria-hidden="true" />{item}</li>
              ))}
            </ul>
          </section>

          <section className="cx-section" aria-labelledby="cx-value">
            <SectionHead id="cx-value" title="Uma pequena mensalidade. Grandes possibilidades." lead="Dependendo da margem dos seus produtos, poucas vendas adicionais podem pagar todo o investimento mensal no Weper Connect." />
            <ul className="cx-checks">
              {VALUE_POINTS.map((item) => <li key={item}><CheckIcon aria-hidden="true" />{item}</li>)}
            </ul>
          </section>

          <ConnectSimulator />
        </div>

        <div className="cx-aside">
          <div className="cx-aside__sticky" ref={cardRef} tabIndex={-1}>
            <ConnectPricingCard addon={addon} state={state} onBrowse={onBrowse} />
          </div>
        </div>

        <section className="cx-final" aria-labelledby="cx-final">
          <h2 id="cx-final">Deixe a tecnologia trabalhar enquanto você faz seu negócio crescer.</h2>
          <p>
            Imagine seus clientes recebendo respostas automáticas, acompanhando seus pedidos pelo WhatsApp e sendo
            incentivados a comprar novamente, enquanto você gerencia todos os seus canais de venda em um único painel. Menos aplicativos abertos, menos tarefas manuais e mais tempo
            para focar no seu negócio.
          </p>
          <p className="cx-final__price">Tudo isso por apenas {price} por mês.</p>
          {state.error ? <p className="cx-final__error">{state.error}</p> : null}
          <Button variant="contained" size="large" disabled={Boolean(state.busy)} onClick={activate} endIcon={<ArrowForwardIcon />}>
            {state.busy === 'NOW' ? 'Gerando o Pix...' : 'Quero ativar o Weper Connect'}
          </Button>
        </section>
      </div>

      <div className={`cx-bar${showBar ? ' is-visible' : ''}`} aria-hidden={!showBar}>
        <p>
          {state.canPayNow
            ? <><strong>{formatMoney(amountToday(state))} hoje</strong><span>depois {price}/mês</span></>
            : <><strong>{price}/mês</strong><span>a partir da renovação</span></>}
        </p>
        <Button variant="contained" disabled={Boolean(state.busy)} onClick={activate} tabIndex={showBar ? 0 : -1}>
          {state.busy === 'NOW' ? 'Gerando o Pix...' : state.canPayNow ? 'Ativar Connect' : 'Ver opções'}
        </Button>
      </div>

      <ConnectPixModal addon={addon} state={state} />
    </section>
  );
}
