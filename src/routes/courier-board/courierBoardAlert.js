/**
 * Campainha e voz do painel do motoboy. O navegador só libera áudio depois de um toque
 * (ou do OK do controle da TV), então a página pede esse toque ao abrir.
 */
let context = null;

function audioContextClass() {
  if (typeof window === 'undefined') return null;
  return window.AudioContext || window.webkitAudioContext || null;
}

export function unlockCourierBoardAudio() {
  const Ctx = audioContextClass();
  if (!Ctx) return false;
  try {
    context = context || new Ctx();
    context.resume?.();
  } catch {
    context = null;
    return false;
  }
  // Alguns navegadores só carregam as vozes depois de pedir a lista uma vez.
  try {
    window.speechSynthesis?.getVoices?.();
  } catch {
    // sem voz, segue só a campainha
  }
  return true;
}

export function isCourierBoardAudioReady() {
  return Boolean(context && context.state === 'running');
}

function tone(at, frequency, duration) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.35, at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(at);
  oscillator.stop(at + duration + 0.05);
}

/** "Plim-plom" de balcão: duas notas descendo. Devolve a duração em ms. */
export function playCourierChime() {
  if (!isCourierBoardAudioReady()) return 0;
  try {
    const at = context.currentTime || 0;
    tone(at, 1046.5, 0.55);
    tone(at + 0.45, 784, 0.8);
    return 1300;
  } catch {
    return 0;
  }
}

function portugueseVoice() {
  const voices = window.speechSynthesis?.getVoices?.() || [];
  return voices.find((v) => /^pt[-_]BR/i.test(v.lang))
    || voices.find((v) => /^pt/i.test(v.lang))
    || null;
}

export function canSpeak() {
  return typeof window !== 'undefined'
    && Boolean(window.speechSynthesis)
    && typeof window.SpeechSynthesisUtterance === 'function';
}

export function speakCourierCall(text) {
  if (!canSpeak()) return false;
  try {
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = 'pt-BR';
    utterance.rate = 0.95;
    const voice = portugueseVoice();
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
