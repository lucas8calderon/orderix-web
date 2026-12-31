import { useRef, useState } from 'react';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import MicNoneOutlinedIcon from '@mui/icons-material/MicNoneOutlined';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import SendIcon from '@mui/icons-material/Send';
import SentimentSatisfiedAltOutlinedIcon from '@mui/icons-material/SentimentSatisfiedAltOutlined';
import deliveryBanner from '../../../assets/images/connect-delivery-banner.webp';
import { formatMoney } from '../subscriptionBillingModel';
import { CONVERSATIONS, DEMO_OFFERS, DEMO_STORE } from './connectContent';
import { PauseButton } from './PauseButton';
import { useConversation } from './useConversation';
import { useInView } from './useInView';

export function PhoneMockup({ time, label, children }) {
  return (
    <div className="cx-phone" role="img" aria-label={label}>
      <div className="cx-phone__screen" aria-hidden="true">
        <div className="cx-phone__status">
          <span>{time}</span>
          <i className="cx-phone__island" />
          <span className="cx-phone__signals">
            <svg viewBox="0 0 16 12"><path d="M0 8h3v4H0zM4.3 5.5h3V12h-3zM8.6 3h3v9h-3zM13 0h3v12h-3z" fill="currentColor" /></svg>
            <svg viewBox="0 0 24 12"><rect x=".5" y=".5" width="20" height="11" rx="3" fill="none" stroke="currentColor" /><rect x="2" y="2" width="14" height="8" rx="1.5" fill="currentColor" /><path d="M22 4v4c1-.3 1.5-1 1.5-2S23 4.3 22 4z" fill="currentColor" /></svg>
          </span>
        </div>
        {children}
        <i className="cx-phone__home" />
      </div>
    </div>
  );
}

/** Prévia do link do delivery, com o banner da loja. */
function LinkPreview() {
  return (
    <span className="cx-link">
      <img src={deliveryBanner} alt="" width="560" height="246" />
      <strong>{DEMO_STORE.name}</strong>
      <span>{DEMO_STORE.subtitle}</span>
      <em>{DEMO_STORE.url}</em>
    </span>
  );
}

/** Ofertas que deslizam sozinhas na horizontal. Os preços são fictícios. */
function OffersPreview() {
  return (
    <span className="cx-offers">
      <span className="cx-offers__track">
        {DEMO_OFFERS.map((offer) => (
          <span className="cx-offer" key={offer.name}>
            <img src={offer.image} alt="" width="280" height="210" />
            <b>{offer.name}</b>
            <span><s>{formatMoney(offer.from)}</s> <strong>{formatMoney(offer.to)}</strong></span>
            <em>Pedir agora</em>
          </span>
        ))}
      </span>
    </span>
  );
}

/** Conversa de demonstração. Nada é enviado e os links são só texto. */
export function WhatsAppConversationPreview({ conversation, playing = true }) {
  const { shown, read, writing, typing, leaving, ms } = useConversation(conversation.messages, playing);
  return (
    <>
      <div className="cx-chat__head">
        <ArrowBackIosNewIcon />
        <span className="cx-chat__avatar">{DEMO_STORE.initials}</span>
        <span><strong>{DEMO_STORE.name}</strong><small>{typing ? 'digitando...' : 'online'}</small></span>
        <MoreVertIcon />
      </div>
      <div className={`cx-chat__body${leaving ? ' is-leaving' : ''}`}>
        {conversation.note ? <span className="cx-chat__note">{conversation.note}</span> : null}
        {conversation.messages.slice(0, shown).map((message, index) => (
          <div key={message.text} className={`cx-chat__row cx-chat__row--${message.from}`}>
            <p className="cx-chat__bubble">
              {message.text}
              {message.link ? <LinkPreview /> : null}
              {message.offers ? <OffersPreview /> : null}
              <span className="cx-chat__time">
                {message.time}
                {message.from === 'store' ? <DoneAllIcon className={index < read ? 'is-read' : undefined} /> : null}
              </span>
            </p>
          </div>
        ))}
        {typing ? <span className="cx-chat__typing"><i /><i /><i /></span> : null}
      </div>
      <div className="cx-chat__input">
        <span>
          <SentimentSatisfiedAltOutlinedIcon />
          {writing ? <b style={{ animationDuration: `${ms}ms` }}>{writing}</b> : 'Mensagem'}
        </span>
        <i>{writing ? <SendIcon /> : <MicNoneOutlinedIcon />}</i>
      </div>
    </>
  );
}

function PhoneCard({ conversation, paused }) {
  const ref = useRef(null);
  const playing = useInView(ref) && !paused;
  const spoken = conversation.messages
    .map((item) => `${item.from === 'client' ? 'Cliente' : 'Loja'}: ${item.text.replace(/\n/g, ' ')}`)
    .join(' ');
  return (
    <li ref={ref} className={`cx-phones__item${playing ? ' is-playing' : ''}`}>
      <PhoneMockup time={conversation.time} label={`Exemplo de conversa no WhatsApp. ${spoken}`}>
        <WhatsAppConversationPreview conversation={conversation} playing={playing} />
      </PhoneMockup>
      <h3>{conversation.title}</h3>
      <p>{conversation.text}</p>
    </li>
  );
}

/** Grade no desktop; no celular vira carrossel com encaixe, movido pelo dedo, pelo teclado ou pelos pontos. */
export function WhatsAppDemoCarousel({ conversations = CONVERSATIONS, paused, onPause }) {
  const track = useRef(null);
  const [current, setCurrent] = useState(0);

  function onScroll() {
    const node = track.current;
    const first = node?.children[0];
    const second = node?.children[1];
    if (!first || !second) return;
    const step = second.offsetLeft - first.offsetLeft;
    if (step <= 0) return;
    const atEnd = node.scrollLeft + node.clientWidth >= node.scrollWidth - 4;
    setCurrent(atEnd ? node.children.length - 1 : Math.round(node.scrollLeft / step));
  }

  function goTo(index) {
    const node = track.current;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    node?.scrollTo?.({
      left: node.children[index].offsetLeft - node.children[0].offsetLeft,
      behavior: reduced ? 'auto' : 'smooth',
    });
  }

  return (
    <div>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <ul className="cx-phones" ref={track} onScroll={onScroll} tabIndex={0} aria-label="Exemplos de automação no WhatsApp">
        {conversations.map((conversation) => <PhoneCard key={conversation.id} conversation={conversation} paused={paused} />)}
      </ul>
      <div className="cx-dots">
        {conversations.map((conversation, index) => (
          <button
            key={conversation.id}
            type="button"
            aria-label={`Ver exemplo ${index + 1}: ${conversation.title}`}
            aria-current={index === current ? 'true' : undefined}
            onClick={() => goTo(index)}
          />
        ))}
      </div>
      <PauseButton paused={paused} onChange={onPause} />
    </div>
  );
}
