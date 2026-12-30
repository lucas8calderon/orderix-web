import { lazy, Suspense } from 'react';
import { formatPrice } from '../../../config/pricingTiers';
import { CHANNEL_NOTE } from '../../billing/addons/weperConnectModel';
import { SITE_VIDEOS, VideoPlayer } from './SiteVideo';
import '../styles/ConnectSection.css';

// As demonstrações animadas são as mesmas da página de contratação e carregam à parte do site.
const PhonesDemo = lazy(() => import('./ConnectDemos').then((module) => ({ default: module.PhonesDemo })));
const OrdersDemo = lazy(() => import('./ConnectDemos').then((module) => ({ default: module.OrdersDemo })));

/**
 * O vídeo mostra as mensagens automáticas para quem está há 7, 14 ou 30 dias sem comprar.
 * Elas estão desligadas em produção: mude para true só depois de ligá-las.
 */
export const SHOW_WHATSAPP_VIDEO = false;

const WHATSAPP_POINTS = [
  'Quem chama recebe uma resposta com o link do seu cardápio',
  'O cliente é avisado quando o pedido é recebido, entra em produção, sai para entrega e chega',
  'A sua equipe para de digitar a mesma resposta',
];

const WINBACK_POINTS = [
  'Mensagens para quem está há 7, 14 ou 30 dias sem comprar',
  'Benefício na primeira compra e selos de fidelidade no delivery',
];

const CHANNEL_POINTS = [
  'Pedidos do aplicativo e do delivery próprio na mesma cozinha',
  'Ninguém precisa digitar o pedido de novo',
];

function Points({ items }) {
  return <ul className="home-connect-points">{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}

/** Módulo opcional Weper Connect no site. O preço vem do servidor e só aparece com a venda aberta. */
export default function ConnectSection({ offer, showVideo = SHOW_WHATSAPP_VIDEO }) {
  return (
    <section id="connect" className="wp-section home-connect" aria-labelledby="connect-title">
      <div className="wp-container">
        <div className="home-connect-row">
          <div className="home-connect-copy">
            <p className="home-connect-name">Weper Connect</p>
            <h2 className="wc-title" id="connect-title">Seu WhatsApp responde enquanto você cozinha</h2>
            <p className="wc-lead">Um módulo opcional que atende no WhatsApp da sua loja e junta os aplicativos de entrega ao seu painel.</p>
            <Points items={WHATSAPP_POINTS} />
            {offer ? (
              <p className="home-connect-price"><strong>{formatPrice(Number(offer.monthlyPrice))}/mês</strong> somado ao seu plano</p>
            ) : null}
            <div className="home-actions">
              <a className="wc-button" href="#plans">{offer ? 'Escolher o plano e incluir' : 'Ver planos e preços'}</a>
            </div>
            <p className="wc-note">Já usa a Weper? Ative no painel, em WhatsApp ou Integrações.</p>
          </div>
          <div className="home-connect-phones">
            <Suspense fallback={null}><PhonesDemo /></Suspense>
          </div>
        </div>

        {showVideo ? (
          <div className="home-connect-video">
            <VideoPlayer video={SITE_VIDEOS.whatsapp} />
            <div className="home-connect-copy">
              <h3>O cliente comprou. E quando ele volta?</h3>
              <p>A Weper acompanha a última compra e envia uma mensagem para quem está há dias sem pedir, com o link do seu delivery.</p>
              <Points items={WINBACK_POINTS} />
            </div>
          </div>
        ) : null}

        <div className="home-connect-row home-connect-row--orders">
          <div className="home-connect-laptop">
            <Suspense fallback={null}><OrdersDemo /></Suspense>
          </div>
          <div className="home-connect-copy">
            <h3>iFood, 99Food e Keeta na mesma cozinha</h3>
            <p>O pedido do aplicativo entra ao lado do seu delivery, do salão e do balcão, e segue as mesmas etapas.</p>
            <Points items={CHANNEL_POINTS} />
            <p className="wc-note">{CHANNEL_NOTE}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
