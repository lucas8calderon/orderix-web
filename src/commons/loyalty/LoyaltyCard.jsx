import { useEffect, useMemo, useRef, useState } from 'react';
import { Gift, Lock, Check } from 'lucide-react';
import { headline, missingLabel, onColor, percent, progressMessage, safeColor } from './loyaltyCopy';
import { stampIconFor } from './stampIcons';
import './LoyaltyCard.css';

/**
 * Tema da campanha: cor principal e fundo do cartão escolhidos pela loja (ou os padrões do CSS:
 * cor do delivery e cartão claro). Texto, linhas e selos bloqueados seguem o contraste do fundo.
 */
export function loyaltyThemeStyle(color, background) {
  const style = {};
  const primary = safeColor(color);
  if (primary) {
    style['--loyalty-primary'] = primary;
    style['--loyalty-on-primary'] = onColor(primary);
  }
  const surface = safeColor(background);
  if (surface) {
    const dark = onColor(surface) === '#ffffff';
    style['--loyalty-surface'] = surface;
    style['--loyalty-surface-2'] = `color-mix(in srgb, ${surface} 88%, ${dark ? '#ffffff' : '#111827'})`;
    style['--loyalty-text'] = dark ? '#f5f6f8' : '#111827';
    style['--loyalty-muted'] = dark ? '#a3a9b6' : '#6b7280';
    style['--loyalty-line'] = dark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(17, 24, 39, 0.10)';
    style['--loyalty-line-strong'] = dark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(17, 24, 39, 0.22)';
  }
  return Object.keys(style).length ? style : undefined;
}

export function LoyaltyStamp({ index, earned, fresh, icon, imageUrl, size = 'md' }) {
  const Icon = stampIconFor(icon);
  const useImage = Boolean(imageUrl) && (icon === 'CUSTOM' || icon === 'LOGO');
  const state = earned ? (fresh ? 'fresh' : 'earned') : 'locked';
  return (
    <li className={`loyalty-stamp is-${state} is-${size}`} aria-label={`Selo ${index}: ${earned ? 'conquistado' : 'bloqueado'}`}>
      <span className="loyalty-stamp__disc">
        {useImage ? <img src={imageUrl} alt="" loading="lazy" /> : <Icon aria-hidden="true" />}
        {earned ? <span className="loyalty-stamp__check" aria-hidden="true"><Check /></span> : null}
        {fresh ? (
          <span className="loyalty-stamp__particles" aria-hidden="true">
            {Array.from({ length: 8 }).map((_, i) => <i key={i} style={{ '--i': i }} />)}
          </span>
        ) : null}
      </span>
      <span className="loyalty-stamp__number">{index}</span>
    </li>
  );
}

/**
 * Cartão de fidelidade. Usado no delivery (Meus pedidos) e na prévia em tempo real do painel.
 * Só exibe o que o backend informa; o botão chama onClaim, que abre a experiência de brinde.
 */
export default function LoyaltyCard({
  storeName,
  program,
  stamps = 0,
  freshStamp = false,
  onClaim,
  onHowItWorks,
  preview = false,
  compactHeader = false,
}) {
  const required = Number(program?.requiredStamps) || 10;
  const inCard = Math.min(Math.max(0, Number(stamps) || 0), required);
  const ready = (Number(stamps) || 0) >= required;
  const pct = percent(stamps, required);
  const [celebrate, setCelebrate] = useState(false);
  const wasReady = useRef(ready);

  useEffect(() => {
    if (ready && !wasReady.current) setCelebrate(true);
    wasReady.current = ready;
  }, [ready]);

  const stampsList = useMemo(
    () => Array.from({ length: required }, (_, i) => i + 1),
    [required],
  );
  const imageUrl = program?.stampImageUrl || '';
  const icon = program?.stampIcon || 'BURGER';
  const programName = program?.name || 'Clube de Fidelidade';

  return (
    <section
      className={`loyalty-card${ready ? ' is-ready' : ''}${celebrate ? ' is-celebrating' : ''}${preview ? ' is-preview' : ''}`}
      style={loyaltyThemeStyle(program?.primaryColor, program?.cardBackgroundColor)}
      aria-label={`${programName} de ${storeName || 'loja'}`}
    >
      <header className="loyalty-card__header">
        <div>
          <p className="loyalty-card__eyebrow">
            {storeName ? <>{storeName} <span aria-hidden="true">•</span> </> : null}{programName}
          </p>
          {!compactHeader ? <h2 className="loyalty-card__title">{headline(stamps, required)}</h2> : null}
          <p className="loyalty-card__message" aria-live="polite">{progressMessage(stamps, required)}</p>
        </div>
        <span className="loyalty-card__gift" aria-hidden="true"><Gift /></span>
      </header>

      <ol className={`loyalty-card__stamps is-goal-${required}`}>
        {stampsList.map((n) => (
          <LoyaltyStamp
            key={n}
            index={n}
            earned={n <= inCard}
            fresh={freshStamp && n === inCard}
            icon={icon}
            imageUrl={imageUrl}
          />
        ))}
      </ol>

      <div className="loyalty-card__progress">
        <div className="loyalty-card__progress-row">
          <strong>{inCard} de {required} selos conquistados</strong>
          <span>{pct}%</span>
        </div>
        <div
          className="loyalty-card__bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={required}
          aria-valuenow={inCard}
          aria-label="Progresso do cartão de fidelidade"
        >
          <span style={{ width: `${pct}%` }} />
        </div>
      </div>

      <button
        type="button"
        className="loyalty-card__claim"
        disabled={!ready || preview}
        onClick={ready && !preview ? onClaim : undefined}
      >
        {ready ? <Gift aria-hidden="true" /> : <Lock aria-hidden="true" />}
        <span>{ready ? 'Recuperar brinde' : `Recuperar brinde · ${missingLabel(stamps, required)}`}</span>
      </button>
      {ready ? <p className="loyalty-card__celebrate">{program?.rewardMode === 'RANDOM_DRAW' ? 'Você completou o cartão. Gire a roleta e descubra seu presente!' : 'Você completou o cartão. Escolha seu presente!'}</p> : null}

      {onHowItWorks ? (
        <button type="button" className="loyalty-card__link" onClick={onHowItWorks}>
          Como funciona o programa de fidelidade?
        </button>
      ) : null}
    </section>
  );
}
