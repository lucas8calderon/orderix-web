import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Dialog, IconButton, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { CalendarClock, CircleCheck, Gift, PartyPopper, ShoppingBag, Volume2, VolumeX, X } from 'lucide-react';
import { formatCurrency } from '../../../services/accessControl';
import { claimDeliveryLoyaltyReward, getDeliveryLoyaltyEligibleProducts, newClaimKey } from '../../../services/loyaltyService';
import { formatDate } from '../../../commons/loyalty/loyaltyCopy';
import { loyaltyThemeStyle } from '../../../commons/loyalty/LoyaltyCard';
import LoyaltyRoulette, { landingRotation } from './LoyaltyRoulette';
import './LoyaltyDelivery.css';

export const COUNTDOWN_SECONDS = 10;

export function expectationMessage(secondsLeft) {
  if (secondsLeft > 7) return 'Preparando seu presente...';
  if (secondsLeft > 4) return 'Seu brinde está chegando!';
  if (secondsLeft > 0) return 'Quase lá...';
  return 'Abrindo seu presente!';
}

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Som opcional: só toca depois que o próprio cliente liga (interação do usuário). */
function useTick(enabled) {
  const ctxRef = useRef(null);
  return useCallback((final = false) => {
    if (!enabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctxRef.current = ctxRef.current || new AudioCtx();
      const ctx = ctxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = final ? 880 : 520;
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (final ? 0.6 : 0.12));
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (final ? 0.6 : 0.12));
    } catch (error) {
      // Áudio indisponível: segue sem som.
    }
  }, [enabled]);
}

/**
 * Experiência de brinde. O backend registra o brinde ANTES da animação (resgate idempotente);
 * a contagem regressiva só revela o resultado oficial. Fechar, recarregar ou cair a conexão
 * não perde o brinde: ele fica em "Meus brindes".
 */
export default function LoyaltyRewardExperience({ open, slug, storeName, program, onClose, onClaimed, onOrderAgain }) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [stage, setStage] = useState('choose');
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [choice, setChoice] = useState(null);
  const [error, setError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const [reward, setReward] = useState(null);
  const [sound, setSound] = useState(false);
  const claimKeyRef = useRef(null);
  const tick = useTick(sound);
  const reduced = useMemo(prefersReducedMotion, []);
  // Modo roleta: sem tela de escolha; o backend sorteia e a roleta só mostra o resultado.
  const isDraw = program?.rewardMode === 'RANDOM_DRAW';
  const [wheelProducts, setWheelProducts] = useState([]);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setStage(isDraw ? 'wheel' : 'choose');
    setChoice(null);
    setRotation(0);
    setSpinning(false);
    setError('');
    setReward(null);
    setSecondsLeft(COUNTDOWN_SECONDS);
    claimKeyRef.current = null;
    setLoadingProducts(true);
    getDeliveryLoyaltyEligibleProducts(slug)
      .then((response) => {
        if (cancelled) return;
        const list = response.data || [];
        setProducts(list);
        setWheelProducts(list.filter((product) => product.available));
      })
      .catch(() => !cancelled && setError('Não foi possível carregar os brindes. Tente novamente.'))
      .finally(() => !cancelled && setLoadingProducts(false));
    return () => { cancelled = true; };
  }, [open, slug, isDraw]);

  // Contagem regressiva visual. O resultado só aparece quando a contagem acaba E o backend respondeu.
  useEffect(() => {
    if (stage !== 'reveal' && stage !== 'spin') return undefined;
    if (secondsLeft <= 0) {
      if (reward) {
        tick(true);
        setStage('done');
      }
      return undefined;
    }
    const id = setTimeout(() => {
      setSecondsLeft((s) => s - 1);
      tick(false);
    }, 1000);
    return () => clearTimeout(id);
  }, [stage, secondsLeft, reward, tick]);

  const reveal = async () => {
    if (!choice) return;
    setError('');
    claimKeyRef.current = claimKeyRef.current || newClaimKey();
    if (!reduced) {
      setSecondsLeft(COUNTDOWN_SECONDS);
      setStage('reveal');
    }
    try {
      const response = await claimDeliveryLoyaltyReward(slug, { productId: choice.productId, claimKey: claimKeyRef.current });
      setReward(response.data);
      onClaimed?.(response.data);
      if (reduced) setStage('done');
    } catch (err) {
      setStage('choose');
      setError(err?.response?.data?.message || 'Não foi possível registrar seu brinde. Tente novamente.');
      if (!err?.response) {
        // Sem resposta (rede): mantemos a mesma chave para a nova tentativa não gerar outro brinde.
        return;
      }
      claimKeyRef.current = null;
    }
  };

  /** Roleta: registra o sorteio no backend e só então gira até o produto sorteado. */
  const spin = async () => {
    if (spinning) return;
    setError('');
    setSpinning(true);
    claimKeyRef.current = claimKeyRef.current || newClaimKey();
    try {
      const response = await claimDeliveryLoyaltyReward(slug, { productId: null, claimKey: claimKeyRef.current });
      const won = response.data;
      setReward(won);
      onClaimed?.(won);
      let list = wheelProducts;
      let index = list.findIndex((product) => product.productId === won.productId);
      if (index < 0) {
        list = [...list, { productId: won.productId, name: won.productName, image: won.productImage, available: true }];
        setWheelProducts(list);
        index = list.length - 1;
      }
      if (reduced) {
        setStage('done');
        return;
      }
      setSecondsLeft(COUNTDOWN_SECONDS);
      setStage('spin');
      // Próximo quadro: a transição de 10 s começa já com a roleta montada.
      requestAnimationFrame(() => setRotation(landingRotation(index, list.length)));
    } catch (err) {
      setError(err?.response?.data?.message || 'Não foi possível girar a roleta. Tente novamente.');
      if (err?.response) claimKeyRef.current = null;
    } finally {
      setSpinning(false);
    }
  };

  const skip = () => {
    if (reward) setStage('done');
    else setSecondsLeft(0);
  };

  const intensity = (COUNTDOWN_SECONDS - secondsLeft) / COUNTDOWN_SECONDS;
  const orbit = (products.length ? products : [choice]).filter(Boolean).slice(0, 8);

  return (
    <Dialog
      open={open}
      onClose={stage === 'reveal' || stage === 'spin' ? undefined : onClose}
      fullScreen={fullScreen}
      maxWidth="sm"
      fullWidth
      PaperProps={{ className: 'loyalty-xp', style: loyaltyThemeStyle(program?.primaryColor) }}
      aria-labelledby="loyalty-xp-title"
    >
      <div className="loyalty-xp__top">
        <IconButton
          aria-label={sound ? 'Desligar som' : 'Ligar som'} aria-pressed={sound} size="small"
          className="loyalty-xp__icon-btn" onClick={() => setSound((s) => !s)}
        >
          {sound ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
          <span className="loyalty-xp__sound-label">{sound ? 'Som ligado' : 'Som'}</span>
        </IconButton>
        {stage !== 'reveal' && stage !== 'spin' ? (
          <IconButton aria-label="Fechar" size="small" className="loyalty-xp__icon-btn" onClick={onClose}><X aria-hidden="true" /></IconButton>
        ) : null}
      </div>

      {stage === 'wheel' || stage === 'spin' ? (
        <section className="loyalty-xp__wheel-stage" aria-live="polite">
          <p className="loyalty-xp__eyebrow">{storeName} • {program?.name || 'Clube de Fidelidade'}</p>
          <h2 id="loyalty-xp-title" className="loyalty-xp__title">
            {stage === 'spin' ? expectationMessage(secondsLeft) : 'Chegou a hora do seu brinde!'}
          </h2>
          <p className="loyalty-xp__subtitle">
            {stage === 'spin' ? 'A roleta está girando…' : 'Você conquistou todos os selos. Gire a roleta e descubra seu brinde!'}
          </p>
          {error ? <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert> : null}
          {loadingProducts ? <div className="loyalty-wheel is-skeleton" aria-busy="true" /> : null}
          {!loadingProducts && wheelProducts.length === 0 && !error ? (
            <Alert severity="info">Nenhum brinde está disponível agora. Seus selos continuam guardados.</Alert>
          ) : null}
          {!loadingProducts && wheelProducts.length > 0 ? (
            <LoyaltyRoulette products={wheelProducts} rotation={rotation} durationSeconds={stage === 'spin' ? COUNTDOWN_SECONDS : 0} />
          ) : null}
          {stage === 'spin' ? (
            <>
              <span className="loyalty-xp__count is-static" aria-label={`${secondsLeft} segundos`}>{secondsLeft}</span>
              <button type="button" className="loyalty-xp__skip" onClick={skip}>Pular animação</button>
            </>
          ) : (
            <>
              <button type="button" className="loyalty-xp__cta" disabled={spinning || loadingProducts || wheelProducts.length === 0} onClick={spin}>
                <Gift aria-hidden="true" /> {spinning ? 'Sorteando…' : 'Girar a roleta'}
              </button>
              <p className="loyalty-xp__fine">Sorteio entre os brindes da loja, com a mesma chance para cada um. O resultado fica salvo na sua conta.</p>
            </>
          )}
        </section>
      ) : null}

      {stage === 'choose' ? (
        <section className="loyalty-xp__choose">
          <p className="loyalty-xp__eyebrow">{storeName} • {program?.name || 'Clube de Fidelidade'}</p>
          <h2 id="loyalty-xp-title" className="loyalty-xp__title">Chegou a hora do seu brinde!</h2>
          <p className="loyalty-xp__subtitle">Você conquistou todos os selos. Escolha sua recompensa!</p>
          {error ? <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert> : null}
          {loadingProducts ? (
            <div className="loyalty-xp__grid" aria-busy="true">
              {Array.from({ length: 4 }).map((_, i) => <div key={i} className="loyalty-xp__product is-skeleton" />)}
            </div>
          ) : null}
          {!loadingProducts && products.length === 0 && !error ? (
            <Alert severity="info">A loja ainda não escolheu os produtos do brinde. Seus selos continuam guardados.</Alert>
          ) : null}
          <div className="loyalty-xp__grid" role="radiogroup" aria-label="Produtos disponíveis como brinde">
            {!loadingProducts && products.map((product) => {
              const active = choice?.productId === product.productId;
              return (
                <button
                  key={product.productId} type="button" role="radio" aria-checked={active}
                  disabled={!product.available}
                  className={`loyalty-xp__product${active ? ' is-active' : ''}`}
                  onClick={() => setChoice(product)}
                >
                  <span className="loyalty-xp__product-img">
                    {product.image ? <img src={product.image} alt="" loading="lazy" /> : <Gift aria-hidden="true" />}
                  </span>
                  <span className="loyalty-xp__product-name">{product.name}</span>
                  <span className="loyalty-xp__product-price"><s>{formatCurrency(product.price)}</s> Grátis</span>
                  {!product.available ? <span className="loyalty-xp__product-off">{product.unavailableReason || 'Indisponível'}</span> : null}
                </button>
              );
            })}
          </div>
          <button type="button" className="loyalty-xp__cta" disabled={!choice} onClick={reveal}>
            <Gift aria-hidden="true" /> Revelar meu brinde
          </button>
          <p className="loyalty-xp__fine">Brinde garantido: você recebe exatamente o produto escolhido.</p>
        </section>
      ) : null}

      {stage === 'reveal' ? (
        <section className="loyalty-xp__reveal" style={{ '--intensity': intensity }} aria-live="polite">
          <h2 id="loyalty-xp-title" className="loyalty-xp__sr">Revelando seu brinde</h2>
          <p className="loyalty-xp__message">{expectationMessage(secondsLeft)}</p>
          <div className="loyalty-xp__stage">
            <div className="loyalty-xp__glow" aria-hidden="true" />
            <div className="loyalty-xp__orbit" aria-hidden="true">
              {orbit.map((product, i) => (
                <span key={`${product.productId}-${i}`} className={`loyalty-xp__orbit-item${product.productId === choice?.productId ? ' is-choice' : ''}`} style={{ '--i': i, '--n': orbit.length }}>
                  {product.image ? <img src={product.image} alt="" /> : <Gift />}
                </span>
              ))}
            </div>
            <div className={`loyalty-xp__box${secondsLeft <= 0 ? ' is-opening' : ''}`} aria-hidden="true">
              <span className="loyalty-xp__lid" />
              <span className="loyalty-xp__body" />
              <span className="loyalty-xp__ribbon" />
            </div>
            <span className="loyalty-xp__count" aria-label={`${secondsLeft} segundos`}>{secondsLeft}</span>
          </div>
          <p className="loyalty-xp__choice">Seu brinde: <strong>{choice?.name}</strong></p>
          <button type="button" className="loyalty-xp__skip" onClick={skip}>Pular animação</button>
        </section>
      ) : null}

      {stage === 'done' && reward ? (
        <section className="loyalty-xp__done">
          {!reduced ? (
            <div className="loyalty-xp__confetti" aria-hidden="true">
              {Array.from({ length: 36 }).map((_, i) => <i key={i} style={{ '--i': i }} />)}
            </div>
          ) : null}
          <p className="loyalty-xp__eyebrow">Recompensa desbloqueada</p>
          <h2 id="loyalty-xp-title" className="loyalty-xp__title">Parabéns! <PartyPopper aria-hidden="true" className="loyalty-xp__party" /></h2>
          <p className="loyalty-xp__subtitle">Sua fidelidade merece um presente.</p>
          <div className="loyalty-xp__hero">
            {reward.productImage ? <img src={reward.productImage} alt={reward.productName} /> : <Gift aria-hidden="true" />}
          </div>
          <h3 className="loyalty-xp__reward-name">{reward.productName}</h3>
          <p className="loyalty-xp__free">100% GRÁTIS</p>
          <p className="loyalty-xp__from-to">De <s>{formatCurrency(reward.originalPrice)}</s> por R$ 0,00.</p>
          <ul className="loyalty-xp__facts">
            <li><CircleCheck aria-hidden="true" /> Brinde salvo na sua conta</li>
            <li><CalendarClock aria-hidden="true" /> Válido até {formatDate(reward.expiresAt)}</li>
            <li><ShoppingBag aria-hidden="true" /> Seu brinde está esperando por você na próxima compra</li>
          </ul>
          <button type="button" className="loyalty-xp__cta" onClick={() => onOrderAgain?.(reward)}>Fazer um novo pedido</button>
          <button type="button" className="loyalty-xp__later" onClick={onClose}>Utilizar meu brinde mais tarde</button>
        </section>
      ) : null}
    </Dialog>
  );
}
