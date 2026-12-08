import { useSyncExternalStore } from 'react';
import { orderNow } from '../../../../services/orderSla';

/** Um relógio por painel. O tique é de 1 s, mas a tela só redesenha quando o minuto visível muda. */
const TICK_MS = 1000;
const listeners = new Set();
let minute = Math.floor(orderNow() / 60000);
let timer = null;

function currentMinute() {
  return Math.floor(orderNow() / 60000);
}

function tick() {
  const next = currentMinute();
  if (next === minute) return;
  minute = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  if (timer == null) {
    minute = currentMinute();
    timer = window.setInterval(tick, TICK_MS);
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
  return minute * 60000;
}

export function useOrderClock() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function orderClockListenerCount() {
  return listeners.size;
}
