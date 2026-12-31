import { useLayoutEffect, useRef } from 'react';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined';
import weperMark from '../../../assets/images/weper-mark-w.png';
import { formatMoney } from '../subscriptionBillingModel';
import { PauseButton } from './PauseButton';
import { useFrames } from './useFrames';
import { useInView } from './useInView';

const CHANNEL_LABELS = { ifood: 'iFood', food99: '99Food', keeta: 'Keeta', delivery: 'Delivery' };

/** Etapas reais da Cozinha. */
const COLUMNS = [
  { key: 'novo', title: 'Novo' },
  { key: 'em_producao', title: 'Em Produção' },
  { key: 'feito', title: 'Feito' },
  { key: 'entregue', title: 'Entregue' },
];
const MAX_PER_COLUMN = 2;

/** Pedidos fictícios. `elapsed` segue a ordem das colunas. */
const ORDERS = {
  '0149': { channel: 'food99', customer: 'Diego R.', items: '1× Cheese bacon', total: 34.9, elapsed: ['agora'] },
  '0148': {
    channel: 'ifood',
    customer: 'Ana P.',
    items: '2× Smash duplo',
    total: 64.8,
    elapsed: ['agora', '3 min', '14 min', '22 min'],
    lines: [['2× Smash duplo', 49.8], ['1× Batata média', 15]],
    note: 'Um dos lanches sem cebola',
  },
  '0147': { channel: 'delivery', customer: 'Bruno S.', items: '1× Combo casa', total: 42.9, elapsed: ['2 min'] },
  '0146': { channel: 'keeta', customer: 'Carla M.', items: '3× X-salada', total: 71.7, elapsed: ['', '8 min', '13 min'] },
  '0143': { channel: 'ifood', customer: 'Elisa T.', items: '2× Batata grande', total: 45.8, elapsed: ['', '', '19 min', '24 min'] },
  '0141': { channel: 'delivery', customer: 'Fábio L.', items: '2× Combo casa', total: 85.8, elapsed: ['', '', '', '31 min'] },
};

/** `board`: pedidos por coluna, o mais recente primeiro. `late`: no celular, mostra as duas últimas colunas. */
const FRAMES = [
  { board: [['0147'], ['0146'], ['0143'], ['0141']], ms: 1400 },
  { board: [['0148', '0147'], ['0146'], ['0143'], ['0141']], toast: 'ifood', ms: 2000 },
  { board: [['0148', '0147'], ['0146'], ['0143'], ['0141']], toast: 'ifood', detail: '0148', ms: 3600 },
  { board: [['0148', '0147'], ['0146'], ['0143'], ['0141']], detail: '0148', pressed: true, ms: 350 },
  { board: [['0147'], ['0148', '0146'], ['0143'], ['0141']], ms: 1800 },
  { board: [['0147'], ['0148', '0146'], [], ['0143', '0141']], ms: 1500 },
  { board: [['0147'], ['0148'], ['0146'], ['0143', '0141']], ms: 1500 },
  { board: [['0149', '0147'], ['0148'], ['0146'], ['0143', '0141']], toast: 'food99', ms: 2200 },
  { board: [['0149', '0147'], [], ['0148', '0146'], ['0143', '0141']], late: true, ms: 1900 },
  { board: [['0149', '0147'], [], ['0146'], ['0148', '0143', '0141']], late: true, ms: 4000 },
  { board: [['0149', '0147'], [], ['0146'], ['0148', '0143', '0141']], late: true, leaving: true, ms: 350 },
];
const STILL = FRAMES[7];

function ChannelTag({ channel }) {
  return <span className={`cx-order__tag cx-order__tag--${channel}`}>{CHANNEL_LABELS[channel]}</span>;
}

function OrderCard({ number, column }) {
  const order = ORDERS[number];
  return (
    <div className="cx-order" data-order={number}>
      <div className="cx-order__top"><strong>{number}</strong><ChannelTag channel={order.channel} /></div>
      <span className="cx-order__customer">{order.customer}</span>
      <span className="cx-order__items">{order.items}</span>
      <div className="cx-order__foot">
        <span><AccessTimeIcon />{order.elapsed[column]}</span>
        <strong>{formatMoney(order.total)}</strong>
      </div>
    </div>
  );
}

function OrderDetail({ number, pressed }) {
  const order = ORDERS[number];
  return (
    <div className="cx-detail">
      <div className="cx-detail__panel">
        <div className="cx-order__top"><strong>Pedido {number}</strong><ChannelTag channel={order.channel} /></div>
        <span>{order.customer}</span>
        {order.lines.map(([text, value]) => (
          <span className="cx-detail__line" key={text}>{text}<b>{formatMoney(value)}</b></span>
        ))}
        <span className="cx-detail__note">{order.note}</span>
        <span className="cx-detail__line cx-detail__total">Total<b>{formatMoney(order.total)}</b></span>
        <span className={`cx-detail__action${pressed ? ' is-pressed' : ''}`}>Iniciar produção</span>
      </div>
    </div>
  );
}

/** Leva cada cartão da posição anterior até a nova. Quem acabou de chegar só aparece. */
function useCardMotion(boardRef, frame) {
  const previous = useRef(null);
  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const origin = board.getBoundingClientRect();
    const next = {};
    board.querySelectorAll('[data-order]').forEach((card) => {
      card.getAnimations?.().forEach((animation) => animation.cancel());
      const rect = card.getBoundingClientRect();
      if (!rect.width) return;
      const now = { x: rect.left - origin.left, y: rect.top - origin.top };
      next[card.dataset.order] = now;
      const before = previous.current?.[card.dataset.order];
      if (!previous.current || !card.animate) return;
      if (!before) {
        card.animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'ease-out' });
      } else if (before.x !== now.x || before.y !== now.y) {
        card.animate(
          [{ transform: `translate(${before.x - now.x}px, ${before.y - now.y}px)`, zIndex: 2 }, { transform: 'none', zIndex: 2 }],
          { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
      }
    });
    previous.current = frame.leaving ? null : next;
  }, [boardRef, frame]);
}

export function LaptopMockup({ label, children }) {
  return (
    <div className="cx-laptop" role="img" aria-label={label}>
      <div className="cx-laptop__lid" aria-hidden="true">
        <i className="cx-laptop__cam" />
        <div className="cx-laptop__screen">{children}</div>
      </div>
      <div className="cx-laptop__base" aria-hidden="true"><i /></div>
    </div>
  );
}

/** Cozinha da Weper com dados fictícios: não consulta a API nem toca alerta. */
export function OrdersDashboardPreview({ paused, onPause }) {
  const ref = useRef(null);
  const boardRef = useRef(null);
  const playing = useInView(ref) && !paused;
  const frame = useFrames(FRAMES, playing, STILL);
  useCardMotion(boardRef, frame);
  return (
    <figure ref={ref} className="cx-demo">
      <LaptopMockup label="Exemplo da tela de Cozinha da Weper: um pedido do iFood chega, é aberto e passa pelas colunas Novo, Em Produção, Feito e Entregue, ao lado de pedidos do 99Food, da Keeta e do delivery próprio.">
        <div className="cx-app__bar">
          <img src={weperMark} alt="" width="20" height="12" loading="lazy" />
          <strong>Cozinha</strong>
          {frame.toast ? (
            <span className="cx-app__toast" key={frame.toast}>
              <NotificationsNoneOutlinedIcon />Novo pedido: {CHANNEL_LABELS[frame.toast]}
            </span>
          ) : null}
        </div>
        <div ref={boardRef} className={`cx-app__board${frame.late ? ' is-late' : ''}${frame.leaving ? ' is-leaving' : ''}`}>
          {COLUMNS.map((column, index) => (
            <div className="cx-column" key={column.key}>
              <div className="cx-column__head">
                <i className={`cx-column__dot cx-column__dot--${column.key}`} />{column.title}<span>{frame.board[index].length}</span>
              </div>
              {frame.board[index].slice(0, MAX_PER_COLUMN).map((number) => <OrderCard key={number} number={number} column={index} />)}
            </div>
          ))}
          {frame.detail ? <OrderDetail number={frame.detail} pressed={frame.pressed} /> : null}
        </div>
      </LaptopMockup>
      <PauseButton paused={paused} onChange={onPause} />
      <figcaption>
        Veja como seus pedidos podem ser organizados em um único painel. Demonstração com dados fictícios.
      </figcaption>
    </figure>
  );
}
