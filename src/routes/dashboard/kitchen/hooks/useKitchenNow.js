import { useSyncExternalStore } from 'react';

export const KITCHEN_CLOCK_TICK_MS = 30 * 1000;

/**
 * Relógio único do quadro: um setInterval para todos os cards, ligado enquanto houver
 * alguém ouvindo. Só os componentes que leem o tempo re-renderizam a cada tique.
 */
const listeners = new Set();
let now = Date.now();
let timer = null;

function tick() {
  now = Date.now();
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  if (timer == null) {
    now = Date.now();
    timer = window.setInterval(tick, KITCHEN_CLOCK_TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer != null) {
      window.clearInterval(timer);
      timer = null;
    }
  };
}

function getSnapshot() {
  return now;
}

export function useKitchenNow() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function kitchenClockListenerCount() {
  return listeners.size;
}
