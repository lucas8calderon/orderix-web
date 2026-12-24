import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Dialog, IconButton, Snackbar } from '@mui/material';
import { Flame, Rocket, Target, TrendingUp, Trophy, X } from 'lucide-react';
import { PATHS } from '../../../services/accessControl';
import { saveGrowthPreferences, trackGrowth } from '../../../services/growthService';
import { formatDay, formatMoney } from '../../billing/subscriptionBillingModel';
import { formatPercent, isLight, offerCopy, promptCopy, TIPS } from './growthCopy';
import './GrowthPrompt.css';

const ICONS = { start: Rocket, half: Rocket, close: Flame, final: Target, goal: Trophy, beyond: Trophy, closing: TrendingUp };
const COUNT_MS = 900;
const CONFETTI = Array.from({ length: 28 }, (_, index) => index);

function reducedMotion() {
  return !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Conta de zero ao valor. Com movimento reduzido, começa pronto. */
function useCountUp(target) {
  const [value, setValue] = useState(() => (reducedMotion() ? target : 0));
  useEffect(() => {
    if (reducedMotion()) { setValue(target); return undefined; }
    let frame = 0;
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - start) / COUNT_MS);
      setValue(target * (1 - (1 - progress) ** 3));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

function Progress({ percent }) {
  return (
    <div
      className="growth-bar"
      role="progressbar"
      aria-label="Progresso da meta"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, Math.floor(Number(percent)))}
    >
      <span style={{ '--growth-fill': `${Math.min(100, Number(percent))}%` }} />
    </div>
  );
}

function Confetti() {
  return (
    <div className="growth-confetti" aria-hidden="true">
      {CONFETTI.map((index) => <i key={index} style={{ '--i': index, '--x': `${(index * 37) % 100}%` }} />)}
    </div>
  );
}

function facts(prompt, kind) {
  const rows = [
    ['Meta mensal', formatMoney(prompt.goal)],
    ['Alcançado', formatPercent(prompt.percent)],
  ];
  if (kind === 'goal' && prompt.reachedOn) rows.push(['Conquistada em', formatDay(prompt.reachedOn)]);
  if (Number(prompt.surplus) > 0) rows.push(['Além da meta', formatMoney(prompt.surplus)]);
  if (Number(prompt.remaining) > 0) rows.push([kind === 'closing' ? 'Faltaram' : 'Faltam', formatMoney(prompt.remaining)]);
  if (kind === 'closing' && prompt.averageTicket) rows.push(['Ticket médio', formatMoney(prompt.averageTicket)]);
  return rows;
}

export function GrowthPrompt({ prompt, onClose, onNewGoal }) {
  const navigate = useNavigate();
  const { kind, title, text } = promptCopy(prompt);
  const revenue = useCountUp(Number(prompt.revenue) || 0);
  const Icon = ICONS[kind];
  const offer = prompt.offer ? offerCopy(prompt) : null;
  const tip = prompt.offer ? null : TIPS[prompt.tip];

  const dismiss = () => {
    trackGrowth('DISMISSED', { promptId: prompt.id });
    onClose();
  };
  const openOffer = () => {
    trackGrowth('OFFER_CLICKED', { promptId: prompt.id });
    onClose();
    navigate(PATHS.APP_WHATSAPP, { state: { growthPromptId: prompt.id } });
  };
  const openTip = () => {
    trackGrowth('TIP_CLICKED', { promptId: prompt.id });
    onClose();
    if (tip.path) navigate(tip.path);
    else onNewGoal?.();
  };
  const stopOffers = () => {
    saveGrowthPreferences(false).catch(() => {});
    dismiss();
  };

  if (isLight(prompt)) {
    return (
      <Snackbar open anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <section className="growth-light" role="status" aria-label={title}>
          <span className="growth-icon"><Icon aria-hidden="true" /></span>
          <div>
            <h2>{title}</h2>
            <p>{text}</p>
            <Progress percent={prompt.percent} />
            <p className="growth-light__value">
              <strong>{formatPercent(prompt.percent)}</strong> {formatMoney(revenue)} de {formatMoney(prompt.goal)}
            </p>
          </div>
          <IconButton size="small" aria-label="Fechar aviso" onClick={dismiss}><X size={18} /></IconButton>
        </section>
      </Snackbar>
    );
  }

  const celebrating = kind === 'goal' || kind === 'beyond';
  return (
    <Dialog open onClose={dismiss} fullWidth PaperProps={{ sx: { maxWidth: 480, borderRadius: 4, scrollbarWidth: 'thin', scrollbarColor: 'var(--color-border) transparent' } }} aria-labelledby="growth-title">
      <div className={`growth is-${kind}`}>
        {celebrating ? <Confetti /> : null}
        <IconButton className="growth__close" aria-label="Fechar" onClick={dismiss}><X size={20} /></IconButton>
        <header>
          <span className="growth-icon"><Icon aria-hidden="true" /></span>
          <h2 id="growth-title">{title}</h2>
          <p>{text}</p>
        </header>
        <div className="growth__result">
          <span>{kind === 'closing' ? 'Faturamento do mês' : 'Faturamento até agora'}</span>
          <strong>{formatMoney(revenue)}</strong>
          <Progress percent={prompt.percent} />
        </div>
        <dl>
          {facts(prompt, kind).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        {kind === 'closing' && prompt.missingOrders ? (
          <p className="growth__estimate">
            Com seu ticket médio, {Number(prompt.missingOrders) === 1
              ? 'cerca de 1 pedido a mais seria suficiente'
              : `cerca de ${prompt.missingOrders} pedidos a mais seriam suficientes`} para alcançar a meta.
          </p>
        ) : null}
        {offer || tip ? (
          <section className="growth__next" aria-labelledby="growth-next">
            <h3 id="growth-next">{(offer || tip).title}</h3>
            <p>{(offer || tip).text}</p>
            {offer ? <p className="growth__price">Weper Connect por {formatMoney(prompt.offer.monthlyPrice)}/mês</p> : null}
          </section>
        ) : null}
        {offer ? <button type="button" className="growth__optout" onClick={stopOffers}>Não quero receber ofertas</button> : null}
        <footer>
          {offer ? <Button variant="contained" size="large" onClick={openOffer}>{offer.primary}</Button> : null}
          {tip ? <Button variant="contained" size="large" onClick={openTip}>{tip.action}</Button> : null}
          <Button variant={offer || tip ? 'text' : 'contained'} size="large" onClick={dismiss}>
            {offer?.secondary || (celebrating ? 'Continuar comemorando' : 'Continuar vendendo')}
          </Button>
        </footer>
      </div>
    </Dialog>
  );
}
