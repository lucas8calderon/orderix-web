import { useCallback, useEffect, useRef, useState } from 'react';

const KEY = 'weper.loyalty.sound';

function readPreference() {
  try {
    return window.localStorage.getItem(KEY) === 'on';
  } catch (error) {
    return false;
  }
}

/**
 * Sons curtos gerados com Web Audio (nenhum arquivo, nenhum serviço externo).
 * Só tocam depois que o próprio cliente liga o som (gesto do usuário); a preferência fica salva.
 * Nunca bloqueia a animação: qualquer falha de áudio é ignorada.
 */
export function useRewardSound() {
  const [enabled, setEnabled] = useState(readPreference);
  const ctx = useRef(null);

  useEffect(() => () => {
    try { ctx.current?.close(); } catch (error) { /* ok */ }
    ctx.current = null;
  }, []);

  const tone = useCallback((frequency, duration, { type = 'sine', gain = 0.05, slideTo } = {}) => {
    if (!enabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx.current = ctx.current || new AudioCtx();
      const audio = ctx.current;
      const osc = audio.createOscillator();
      const amp = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, audio.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + duration);
      amp.gain.setValueAtTime(gain, audio.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duration);
      osc.connect(amp).connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + duration);
    } catch (error) {
      // Sem áudio: a experiência segue normalmente.
    }
  }, [enabled]);

  const toggle = useCallback(() => {
    setEnabled((value) => {
      const next = !value;
      try { window.localStorage.setItem(KEY, next ? 'on' : 'off'); } catch (error) { /* ok */ }
      return next;
    });
  }, []);

  return {
    enabled,
    toggle,
    tick: useCallback(() => tone(660, 0.08, { gain: 0.03 }), [tone]),
    open: useCallback(() => tone(320, 0.5, { type: 'triangle', slideTo: 880, gain: 0.05 }), [tone]),
    win: useCallback(() => {
      tone(784, 0.18, { gain: 0.05 });
      setTimeout(() => tone(1175, 0.35, { gain: 0.04 }), 140);
    }, [tone]),
  };
}
