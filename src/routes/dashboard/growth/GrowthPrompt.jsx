import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Dialog, IconButton, Snackbar } from '@mui/material';
import { Award, Flame, Rocket, Target, TrendingUp, Trophy, X } from 'lucide-react';
import { PATHS } from '../../../services/accessControl';
import { saveGrowthPreferences, trackGrowth } from '../../../services/growthService';
import { formatDay, formatMoney } from '../../billing/subscriptionBillingModel';
import { formatPercent, isLight, monthName, offerCopy, promptCopy, TIPS } from './growthCopy';
import { Confetti, Progress, useCountUp } from './growthMotion';
import { RecapDialog } from './RecapDialog';
import { achievementText, timeWithWeper } from './recapCopy';
import './GrowthPrompt.css';

const ICONS = { start: Rocket, half: Rocket, close: Flame, final: Target, goal: Trophy, beyond: Trophy, closing: TrendingUp };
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

const RECAP_INVITES = {
  MONTH_RECAP: (prompt) => ({ title: `Sua retrospectiva de ${monthName(prompt.month)} chegou`, text: 'Veja em um minuto o que seu estabelecimento conquistou.', action: 'Ver retrospectiva' }),
  YEAR_RECAP: (prompt) => ({ title: `Sua retrospectiva de ${String(prompt.month).slice(0, 4)} chegou`, text: 'Relembre o ano do seu estabelecimento em poucos minutos.', action: 'Ver meu ano' }),
  ANNIVERSARY: ({ anniversary }) => ({ title: `Você completou ${timeWithWeper(anniversary)} com a Weper!`, text: 'Veja tudo o que seu estabelecimento construiu nesse tempo.', action: 'Ver comemoração' }),
  WEEK_RECAP: () => ({ title: 'Seu resumo da semana chegou', text: 'Veja como foi a semana passada, de segunda a domingo.', action: 'Ver resumo' }),
};

/** Convite discreto. O conteúdo só é buscado se a loja quiser ver, e continua no Meu Crescimento. */
function RecapInvite({ prompt, onClose }) {
  const [open, setOpen] = useState(false);
  const { title, text, action } = RECAP_INVITES[prompt.type](prompt);
  if (open) return <RecapDialog id={prompt.recapId} onClose={onClose} />;
  const dismiss = () => {
    trackGrowth('DISMISSED', { promptId: prompt.id });
    onClose();
  };
  return (
    <Snackbar open anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
      <section className="growth-light" role="status" aria-label={title}>
        <span className="growth-icon"><TrendingUp aria-hidden="true" /></span>
        <div>
          <h2>{title}</h2>
          <p>{text}</p>
          <Button size="small" variant="contained" disableElevation sx={{ mt: 1.25, textTransform: 'none' }} onClick={() => setOpen(true)}>{action}</Button>
        </div>
        <IconButton size="small" aria-label="Fechar aviso" onClick={dismiss}><X size={18} /></IconButton>
      </section>
    </Snackbar>
  );
}

function AchievementPrompt({ prompt, onClose }) {
  const navigate = useNavigate();
  const many = prompt.achievements.length > 1;
  const dismiss = () => {
    trackGrowth('DISMISSED', { promptId: prompt.id });
    onClose();
  };
  return (
    <Dialog open onClose={dismiss} fullWidth PaperProps={{ sx: { maxWidth: 440, borderRadius: 4 } }} aria-labelledby="growth-title">
      <div className="growth is-goal">
        <Confetti />
        <IconButton className="growth__close" aria-label="Fechar" onClick={dismiss}><X size={20} /></IconButton>
        <header>
          <span className="growth-icon"><Award aria-hidden="true" /></span>
          <h2 id="growth-title">{many ? 'Novas conquistas!' : 'Conquista desbloqueada!'}</h2>
        </header>
        <ul className="growth__unlocked">
          {prompt.achievements.map((row) => <li key={row.code}><strong>{row.title}</strong><span>{achievementText(row, row.amount)}</span></li>)}
        </ul>
        <footer>
          <Button variant="contained" size="large" onClick={dismiss}>Continuar vendendo</Button>
          <Button size="large" onClick={() => { onClose(); navigate(PATHS.APP_CRESCIMENTO); }}>Ver minhas conquistas</Button>
        </footer>
      </div>
    </Dialog>
  );
}

export function GrowthPrompt(props) {
  const { type } = props.prompt;
  if (RECAP_INVITES[type]) return <RecapInvite {...props} />;
  if (type === 'ACHIEVEMENT') return <AchievementPrompt {...props} />;
  return <GoalPrompt {...props} />;
}

function GoalPrompt({ prompt, onClose, onNewGoal }) {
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
