import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dialog, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Gift, Volume2, VolumeX, X } from 'lucide-react';
import { formatCurrency } from '../../../services/accessControl';
import { claimDeliveryLoyaltyReward, getDeliveryLoyaltyEligibleProducts, newClaimKey } from '../../../services/loyaltyService';
import {
  ANIMATED_PHASES, PHASE, PHASE_COPY, QUALITY, SEQUENCE_MS, decorAssets, detectQuality,
} from './reward/rewardTimeline';
import { useRewardSequence } from './reward/useRewardSequence';
import { useRewardSound } from './reward/useRewardSound';
import {
  AmbientSparkles, OrbitingRewardDecor, ParticleBurst, PremiumGiftBox, RewardCountdownRing, weperMark,
} from './reward/RewardVisuals';
import RewardReveal from './reward/RewardReveal';
import './reward/reward.css';

export const COUNTDOWN_SECONDS = SEQUENCE_MS / 1000;

/** Texto da etapa a partir dos segundos que faltam (compatível com a versão anterior). */
export function expectationMessage(secondsLeft) {
  if (secondsLeft > 9) return PHASE_COPY[PHASE.INTRO].title;
  if (secondsLeft > 3) return PHASE_COPY[PHASE.ORBITING].title;
  if (secondsLeft > 1) return PHASE_COPY[PHASE.ANTICIPATION].title;
  return PHASE_COPY[PHASE.OPENING].title;
}

function useHiddenTab() {
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden);
  useEffect(() => {
    const update = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return hidden;
}

/**
 * Experiência de brinde do Weper Fideliza (Weper Premium Blue).
 * O backend registra o brinde ANTES de qualquer animação (resgate idempotente por claimKey) e
 * é a única fonte do resultado. A sequência é só visual: pular, fechar ou recarregar não gera
 * outro resgate. No modo roleta o sorteio é feito no servidor; os produtos em órbita são só
 * uma amostra do que pode sair.
 */
export default function LoyaltyRewardExperience({ open, slug, storeName, program, onClose, onClaimed, onOrderAgain }) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const quality = useMemo(() => detectQuality(), []);
  const reduced = quality === 'reduced';
  const settings = QUALITY[quality];
  const isDraw = program?.rewardMode === 'RANDOM_DRAW';
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [choice, setChoice] = useState(null);
  const claimKeyRef = useRef(null);
  const hidden = useHiddenTab();
  const sound = useRewardSound();

  const claim = useCallback(async (productId) => {
    claimKeyRef.current = claimKeyRef.current || newClaimKey();
    try {
      const response = await claimDeliveryLoyaltyReward(slug, { productId, claimKey: claimKeyRef.current });
      onClaimed?.(response.data);
      return response.data;
    } catch (err) {
      // Sem resposta (rede): mantém a chave para a nova tentativa não gerar outro brinde.
      if (err?.response) claimKeyRef.current = null;
      throw new Error(err?.response?.data?.message || 'Não foi possível registrar seu brinde. Tente novamente.');
    }
  }, [slug, onClaimed]);

  const { phase, reward, error, startedAt, start, skip, reset } = useRewardSequence({ claim, reduced });

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    reset();
    setChoice(null);
    setLoadError('');
    claimKeyRef.current = null;
    setLoadingProducts(true);
    Promise.resolve()
      .then(() => getDeliveryLoyaltyEligibleProducts(slug))
      .then((response) => !cancelled && setProducts(response?.data || []))
      .catch(() => !cancelled && setLoadError('Não foi possível carregar os brindes. Tente novamente.'))
      .finally(() => !cancelled && setLoadingProducts(false));
    return () => { cancelled = true; };
  }, [open, slug, reset]);

  // Sons por etapa (só com o som ligado pelo cliente).
  const { tick, open: openSound, win, enabled: soundOn } = sound;
  useEffect(() => {
    if (!soundOn) return undefined;
    if (phase === PHASE.OPENING) openSound();
    if (phase === PHASE.REVEAL) win();
    if (phase !== PHASE.ORBITING && phase !== PHASE.ANTICIPATION) return undefined;
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [phase, soundOn, tick, openSound, win]);

  const animating = ANIMATED_PHASES.includes(phase);
  const revealed = phase === PHASE.REVEAL || phase === PHASE.COMPLETED;
  const beforeClaim = phase === PHASE.IDLE || phase === PHASE.LOADING_REWARD || phase === PHASE.ERROR;
  const available = useMemo(() => products.filter((p) => p.available), [products]);
  // Decoração padronizada por segmento (ícone de selo da loja); a foto real só aparece na revelação.
  const decor = useMemo(() => decorAssets(program?.stampIcon, settings.orbitCount), [program?.stampIcon, settings.orbitCount]);
  const copy = PHASE_COPY[phase] || PHASE_COPY[PHASE.INTRO];
  const busy = phase === PHASE.LOADING_REWARD;
  const shownError = error || loadError;

  return (
    <Dialog open={open} onClose={onClose} fullScreen={fullScreen} maxWidth="sm" PaperProps={{ className: 'rx-paper' }} aria-labelledby="rx-title">
      <div className={`rx rx-phase-${phase}${quality === 'lite' ? ' rx-lite' : ''}${hidden ? ' is-hidden-tab' : ''}`}>
        <header className="rx-header">
          <div className="rx-brand">
            <img src={weperMark} alt="" width="26" height="26" />
            <div>
              <strong>Weper Fideliza</strong>
              <small>{storeName}{program?.name ? ` • ${program.name}` : ''}</small>
            </div>
          </div>
          <button type="button" className="rx-icon-btn" aria-pressed={sound.enabled} aria-label={sound.enabled ? 'Desligar som' : 'Ligar som'} onClick={sound.toggle}>
            {sound.enabled ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
          </button>
          <button type="button" className="rx-icon-btn" aria-label="Fechar" onClick={onClose}><X aria-hidden="true" /></button>
        </header>

        {beforeClaim && !isDraw ? (
          <section>
            <div className="rx-copy">
              <p className="rx-eyebrow">Recompensa liberada</p>
              <h2 id="rx-title" className="rx-title">Chegou a hora do seu brinde!</h2>
              <p className="rx-subtitle">Você conquistou todos os selos. Escolha sua recompensa!</p>
            </div>
            {shownError ? <p className="rx-error" role="alert">{shownError}</p> : null}
            <div className="rx-grid" role="radiogroup" aria-label="Produtos disponíveis como brinde" aria-busy={loadingProducts}>
              {products.map((product) => (
                <button
                  key={product.productId} type="button" role="radio" aria-checked={choice?.productId === product.productId}
                  disabled={!product.available || busy}
                  className={`rx-choice${choice?.productId === product.productId ? ' is-active' : ''}`}
                  onClick={() => setChoice(product)}
                >
                  <span className="rx-choice__img">{product.image ? <img src={product.image} alt="" loading="lazy" /> : <Gift aria-hidden="true" />}</span>
                  <strong>{product.name}</strong>
                  <small><s>{formatCurrency(product.price)}</s> Grátis</small>
                  {!product.available ? <small style={{ color: '#94a3b8' }}>{product.unavailableReason || 'Indisponível'}</small> : null}
                </button>
              ))}
            </div>
            <div className="rx-bottom">
              <button type="button" className="rx-cta" disabled={!choice || busy} onClick={() => start(choice.productId)}>
                <Gift aria-hidden="true" /> {busy ? 'Registrando…' : 'Revelar meu brinde'}
              </button>
              <p className="rx-fine">Você recebe exatamente o produto escolhido.</p>
            </div>
          </section>
        ) : null}

        {(beforeClaim && isDraw) || animating ? (
          <>
            <div className="rx-copy" aria-live="polite">
              <p className="rx-eyebrow">Weper Fideliza</p>
              <h2 id="rx-title" className="rx-title" key={`t-${phase}`}>{beforeClaim ? PHASE_COPY[PHASE.INTRO].title : copy.title}</h2>
              <p className="rx-subtitle" key={`s-${phase}`}>{beforeClaim ? PHASE_COPY[PHASE.INTRO].subtitle : copy.subtitle}</p>
            </div>
            <div className="rx-stage">
              <span className="rx-glow" aria-hidden="true" />
              <span className="rx-beam" aria-hidden="true" />
              <OrbitingRewardDecor items={decor} />
              <PremiumGiftBox />
              {phase === PHASE.ORBITING ? <AmbientSparkles count={settings.sparkles} /> : null}
              {phase === PHASE.OPENING ? <ParticleBurst count={settings.particles} distance={130} /> : null}
            </div>
            {animating && startedAt != null ? (
              <div className="rx-bottom">
                <RewardCountdownRing startedAt={startedAt} />
                <button type="button" className="rx-link" onClick={skip}>Pular animação</button>
              </div>
            ) : (
              <div className="rx-bottom">
                {shownError ? <p className="rx-error" role="alert">{shownError}</p> : null}
                <button type="button" className="rx-cta" disabled={busy || loadingProducts || available.length === 0} onClick={() => start(null)}>
                  <Gift aria-hidden="true" /> {busy ? 'Sorteando…' : phase === PHASE.ERROR ? 'Tentar novamente' : 'Abrir meu presente'}
                </button>
                <p className="rx-fine">
                  {!loadingProducts && available.length === 0 && !loadError
                    ? 'Nenhum brinde está disponível agora. Seus selos continuam guardados.'
                    : 'Sorteio entre os brindes da loja, com a mesma chance para cada um. O resultado fica salvo na sua conta.'}
                </p>
              </div>
            )}
          </>
        ) : null}

        {revealed && reward ? (
          <RewardReveal
            reward={reward}
            particles={settings.particles}
            minimumRedemption={program?.minimumRedemptionAmount}
            onOrderAgain={() => onOrderAgain?.(reward)}
            onLater={onClose}
          />
        ) : null}
      </div>
    </Dialog>
  );
}
