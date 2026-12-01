import { useCallback, useEffect, useReducer, useRef } from 'react';
import { ANIMATED_PHASES, PHASE, msUntilNextPhase, phaseAt, REVEAL_SETTLE_MS } from './rewardTimeline';

const initial = { phase: PHASE.IDLE, reward: null, error: '', startedAt: null };

export function rewardReducer(state, action) {
  switch (action.type) {
    case 'RESET':
      return initial;
    case 'LOADING':
      return { ...state, phase: PHASE.LOADING_REWARD, error: '' };
    case 'LOADED':
      // Movimento reduzido: vai direto à revelação, só com transição de opacidade.
      return action.reduced
        ? { ...state, phase: PHASE.REVEAL, reward: action.reward, startedAt: null }
        : { ...state, phase: PHASE.INTRO, reward: action.reward, startedAt: action.now };
    case 'FAILED':
      return { ...state, phase: PHASE.ERROR, error: action.error };
    case 'SYNC':
      if (!state.startedAt || !ANIMATED_PHASES.includes(state.phase)) return state;
      return phaseAt(action.now - state.startedAt) === state.phase
        ? state
        : { ...state, phase: phaseAt(action.now - state.startedAt) };
    case 'SKIP':
      // Pular nunca pede outro resgate: só mostra o resultado que o backend já registrou.
      return state.reward ? { ...state, phase: PHASE.REVEAL, startedAt: null } : state;
    case 'SETTLED':
      return state.phase === PHASE.REVEAL ? { ...state, phase: PHASE.COMPLETED } : state;
    default:
      return state;
  }
}

const now = () => Date.now();

/**
 * Controle único da sequência. Um timer por vez (até a próxima etapa), recalculado pelo tempo
 * real ao voltar para a aba. Desmontar ou fechar cancela tudo.
 */
export function useRewardSequence({ claim, reduced }) {
  const [state, dispatch] = useReducer(rewardReducer, initial);
  const timer = useRef(null);
  const mounted = useRef(true);

  useEffect(() => () => {
    mounted.current = false;
    clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    clearTimeout(timer.current);
    if (ANIMATED_PHASES.includes(state.phase) && state.startedAt != null) {
      const wait = msUntilNextPhase(now() - state.startedAt);
      if (wait != null) timer.current = setTimeout(() => dispatch({ type: 'SYNC', now: now() }), Math.max(0, wait) + 16);
    } else if (state.phase === PHASE.REVEAL) {
      timer.current = setTimeout(() => dispatch({ type: 'SETTLED' }), reduced ? 300 : REVEAL_SETTLE_MS);
    }
    return () => clearTimeout(timer.current);
  }, [state.phase, state.startedAt, reduced]);

  useEffect(() => {
    const onVisible = () => {
      if (typeof document !== 'undefined' && !document.hidden) dispatch({ type: 'SYNC', now: now() });
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  const start = useCallback(async (...args) => {
    dispatch({ type: 'LOADING' });
    try {
      const reward = await claim(...args);
      if (mounted.current) dispatch({ type: 'LOADED', reward, reduced, now: now() });
      return reward;
    } catch (error) {
      if (mounted.current) dispatch({ type: 'FAILED', error: error?.message || 'Não foi possível registrar seu brinde.' });
      return null;
    }
  }, [claim, reduced]);

  const skip = useCallback(() => dispatch({ type: 'SKIP' }), []);
  const reset = useCallback(() => dispatch({ type: 'RESET' }), []);

  return { ...state, start, skip, reset };
}
