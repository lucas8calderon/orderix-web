import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, CircularProgress, Dialog, IconButton, useMediaQuery } from '@mui/material';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { openRecap, saveRecapProgress, trackGrowth } from '../../../services/growthService';
import { formatMoney } from '../../billing/subscriptionBillingModel';
import { Confetti, Progress, useCountUp } from './growthMotion';
import { monthSlides, recapTitle, suggestionText, weekChange, weekRows } from './recapCopy';
import './Recap.css';

const SWIPE = 48;

function Count({ value, format }) {
  const current = useCountUp(value);
  // Leitor de tela recebe o valor final, não a contagem.
  return <p className="recap__value"><span aria-hidden="true">{format(current)}</span><span className="recap__sr">{format(value)}</span></p>;
}

function Photo({ src }) {
  const [broken, setBroken] = useState(false);
  return broken ? null : <img className="recap__photo" src={src} alt="" onError={() => setBroken(true)} />;
}

function Story({ slide, onAction }) {
  return (
    <div className="recap__story" key={slide.key}>
      <h2 id="recap-title" tabIndex={-1}>{slide.title}</h2>
      {slide.image ? <Photo src={slide.image} /> : null}
      {slide.value != null ? <Count value={slide.value} format={slide.format} /> : null}
      {slide.strong ? <p className="recap__strong">{slide.strong}</p> : null}
      {slide.caption ? <p className="recap__caption">{slide.caption}</p> : null}
      {slide.bar != null ? <Progress percent={slide.bar} label={slide.barLabel} /> : null}
      {slide.rows ? <dl>{slide.rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl> : null}
      {slide.text ? <p>{slide.text}</p> : null}
      {slide.note ? <p className="recap__note">{slide.note}</p> : null}
      {slide.action ? <Button variant="contained" size="large" disableElevation onClick={() => onAction(slide)}>{slide.action.label}</Button> : null}
    </div>
  );
}

function MonthRecap({ view, onClose, backLabel }) {
  const navigate = useNavigate();
  const slides = monthSlides(view);
  const last = slides.length - 1;
  const [index, setIndex] = useState(view.finished ? 0 : Math.min(view.lastSlide || 0, last));
  const touch = useRef(null);
  const offered = useRef(null);
  const body = useRef(null);
  const slide = slides[index];

  const go = (next) => {
    const target = Math.max(0, Math.min(last, next));
    if (target === index) return;
    setIndex(target);
    saveRecapProgress(view.id, target, target === last);
  };
  // O foco acompanha o story: o leitor de tela lê o título novo e as setas continuam valendo.
  useEffect(() => { body.current?.querySelector('#recap-title')?.focus({ preventScroll: true }); }, [index]);
  useEffect(() => {
    if (slide.key === 'offer' && !offered.current) offered.current = trackGrowth('OFFER_SHOWN', { promptId: view.promptId });
  }, [slide.key, view.promptId]);

  const act = async ({ action }) => {
    onClose();
    navigate(action.path, { state: action.event === 'OFFER_CLICKED' ? { growthPromptId: view.promptId } : null });
    // O servidor só aceita o clique depois da exibição.
    await offered.current;
    trackGrowth(action.event, { promptId: view.promptId });
  };
  const onKeyDown = (event) => {
    if (event.key === 'ArrowRight') go(index + 1);
    if (event.key === 'ArrowLeft') go(index - 1);
  };
  const onTouchEnd = (event) => {
    const start = touch.current;
    const end = event.changedTouches[0];
    touch.current = null;
    if (!start) return;
    const x = end.clientX - start.x;
    if (Math.abs(x) > SWIPE && Math.abs(x) > Math.abs(end.clientY - start.y) * 1.5) go(index + (x < 0 ? 1 : -1));
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      className={`recap ${slide.tone === 'brand' ? 'is-brand' : ''}`}
      role="group"
      aria-roledescription="retrospectiva"
      aria-label={recapTitle({ kind: 'MONTH', ...view.recap })}
      onKeyDown={onKeyDown}
      onTouchStart={(event) => { touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }}
      onTouchEnd={onTouchEnd}
    >
      {slide.celebrate ? <Confetti /> : null}
      <div className="recap__top">
        <div className="recap__steps" role="img" aria-label={`Story ${index + 1} de ${slides.length}`}>
          {slides.map((row, i) => <i key={row.key} className={i <= index ? 'is-done' : ''} />)}
        </div>
        <IconButton aria-label="Fechar retrospectiva" onClick={onClose} color="inherit"><X size={22} /></IconButton>
      </div>
      <div className="recap__body" ref={body}>
        <Story key={slide.key} slide={slide} onAction={act} />
      </div>
      {index === last ? (
        <footer className="recap__end">
          <Button variant="contained" size="large" disableElevation onClick={onClose}>{backLabel}</Button>
          <Button size="large" color="inherit" onClick={() => go(0)}>Rever retrospectiva</Button>
        </footer>
      ) : (
        <footer>
          <Button color="inherit" size="large" startIcon={<ChevronLeft size={20} />} disabled={index === 0} onClick={() => go(index - 1)}>Voltar</Button>
          <Button color="inherit" size="large" endIcon={<ChevronRight size={20} />} onClick={() => go(index + 1)}>Avançar</Button>
        </footer>
      )}
    </div>
  );
}

function WeekRecap({ view, onClose }) {
  const { recap, id, finished } = view;
  const revenue = useCountUp(Number(recap.revenue));
  const change = weekChange(recap.change);
  const suggestion = suggestionText(recap);
  // Uma tela só: abrir já é ver tudo.
  useEffect(() => { if (!finished) saveRecapProgress(id, 0, true); }, [id, finished]);
  return (
    <div className="recap-week">
      <header>
        <h2 id="recap-title">Resumo da semana</h2>
        <p>{recapTitle({ kind: 'WEEK', ...recap })}</p>
        <IconButton aria-label="Fechar resumo" onClick={onClose}><X size={20} /></IconButton>
      </header>
      <div className="recap-week__revenue">
        <span>Faturamento</span>
        <strong><span aria-hidden="true">{formatMoney(revenue)}</span><span className="recap__sr">{formatMoney(recap.revenue)}</span></strong>
        {change ? <span>{change}</span> : null}
      </div>
      <dl>
        {weekRows(recap).map(([label, value, hint]) => <div key={label}><dt>{label}</dt><dd>{value}{hint ? <small>{hint}</small> : null}</dd></div>)}
      </dl>
      {suggestion ? <section><h3>Para a próxima semana</h3><p>{suggestion}</p></section> : null}
      <Button variant="contained" size="large" disableElevation fullWidth onClick={onClose}>Entendi</Button>
    </div>
  );
}

/** Abre pelo convite do painel ou pela lista do Meu Crescimento. Fechar guarda onde a loja parou. */
export function RecapDialog({ id, kind = 'MONTH', onClose, backLabel = 'Voltar ao dashboard' }) {
  const small = useMediaQuery('(max-width: 600px)');
  const [view, setView] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    openRecap(id).then((data) => { if (alive) setView(data); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [id]);

  const month = (view?.kind || kind) === 'MONTH';
  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      fullScreen={small && month}
      PaperProps={{ sx: { maxWidth: month ? 460 : 440, borderRadius: small && month ? 0 : 4, backgroundImage: 'none' } }}
      {...(view ? { 'aria-labelledby': 'recap-title' } : { 'aria-label': 'Retrospectiva' })}
    >
      {failed ? <Alert severity="error" onClose={onClose}>Não foi possível abrir agora. Ela continua salva no Meu Crescimento.</Alert> : null}
      {!view && !failed ? <div className="recap-loading"><CircularProgress aria-label="Abrindo a retrospectiva" /></div> : null}
      {view && month ? <MonthRecap view={view} onClose={onClose} backLabel={backLabel} /> : null}
      {view && !month ? <WeekRecap view={view} onClose={onClose} /> : null}
    </Dialog>
  );
}
