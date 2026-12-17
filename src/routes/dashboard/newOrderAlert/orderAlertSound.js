import { isDesktop } from '../../../desktop/desktopBridge';

let context = null;
let unlocked = false;
let blocked = false;
// Só a Weper Desktop desliga (Configurações → Weper Desktop → Alertas sonoros). Na web fica sempre ligado.
let enabled = true;

export function setOrderAlertSoundEnabled(value) {
  enabled = value !== false;
}

function audioContextClass() {
  if (typeof window === 'undefined') return null;
  return window.AudioContext || window.webkitAudioContext || null;
}

/** Libera o áudio depois do primeiro gesto. Falha uma vez e não fica tentando. */
export function unlockOrderAlertSound() {
  if (blocked || unlocked) return unlocked;
  const Ctx = audioContextClass();
  if (!Ctx) {
    blocked = true;
    return false;
  }
  try {
    context = context || new Ctx();
    const pending = context.resume?.();
    if (pending && typeof pending.then === 'function') {
      pending.then(() => {
        unlocked = context.state === 'running';
      }).catch(() => {
        blocked = true;
      });
    }
    unlocked = context.state === 'running';
    return unlocked;
  } catch {
    blocked = true;
    return false;
  }
}

// Cozinha e salão são barulhentos: tons agudos, onda quadrada e cerca de 8 s de duração.
const ALERT_VOLUME = 0.35;
const ALERT_REPEATS = 6;
const ALERT_TONES = [
  { frequency: 988, duration: 0.42 },
  { frequency: 1319, duration: 0.55 },
];
const TONE_GAP = 0.06;
const REPEAT_GAP = 0.2;

function scheduleTone(startAt, frequency, duration) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'square';
  oscillator.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(ALERT_VOLUME, startAt + 0.02);
  gain.gain.setValueAtTime(ALERT_VOLUME, startAt + duration - 0.06);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.02);
}

// Weper Desktop: "Arpejo alegre" (escolha do Lucas em 17/12/2026), volume 60% e 3 repetições.
// Quatro notas subindo (dó, mi, sol, dó) em onda triangular, cada uma com decaimento curto.
const ARPEGGIO_NOTES = [523, 659, 784, 1047];
const ARPEGGIO_STEP = 0.13;
const ARPEGGIO_NOTE = 0.35;
const ARPEGGIO_VOLUME = 0.33;
const ARPEGGIO_REPEATS = 3;
const ARPEGGIO_GAP = 0.2;

function scheduleNote(startAt, frequency) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(ARPEGGIO_VOLUME, startAt + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + ARPEGGIO_NOTE);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + ARPEGGIO_NOTE + 0.05);
}

function scheduleArpeggio(startAt) {
  const cycle = (ARPEGGIO_NOTES.length - 1) * ARPEGGIO_STEP + ARPEGGIO_NOTE + ARPEGGIO_GAP;
  for (let i = 0; i < ARPEGGIO_REPEATS; i += 1) {
    const at = startAt + i * cycle;
    ARPEGGIO_NOTES.forEach((frequency, index) => scheduleNote(at + index * ARPEGGIO_STEP, frequency));
  }
}

let lastSlaBeepAt = 0;

/** Um toque curto ao cruzar 90% do prazo. Não repete se vários pedidos cruzam juntos. */
export function playSlaDeadlineBeep() {
  if (blocked || !unlocked || !context) return false;
  const nowMs = Date.now();
  if (nowMs - lastSlaBeepAt < 2000) return false;
  try {
    lastSlaBeepAt = nowMs;
    scheduleTone(context.currentTime || 0, 880, 0.18);
    return true;
  } catch {
    blocked = true;
    return false;
  }
}

/**
 * Alarme de pedido novo: arpejo na Weper Desktop, bipe de dois tons no navegador.
 * Sem gesto prévio, ou se o navegador recusar, devolve false e segue a tela.
 */
export function playNewOrderBeep() {
  if (!enabled || blocked || !unlocked || !context) return false;
  try {
    let at = context.currentTime || 0;
    if (isDesktop()) {
      scheduleArpeggio(at);
      return true;
    }
    for (let i = 0; i < ALERT_REPEATS; i += 1) {
      ALERT_TONES.forEach(({ frequency, duration }) => {
        scheduleTone(at, frequency, duration);
        at += duration + TONE_GAP;
      });
      at += REPEAT_GAP;
    }
    return true;
  } catch {
    blocked = true;
    return false;
  }
}
