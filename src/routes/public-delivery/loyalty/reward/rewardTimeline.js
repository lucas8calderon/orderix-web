/*
 * Linha do tempo da experiência de brinde do Weper Fideliza (fonte única das etapas).
 * Tudo é calculado a partir do tempo real decorrido: se o navegador reduzir a frequência
 * (aba em segundo plano, celular lento), a etapa certa é recalculada ao voltar.
 */

export const PHASE = {
  IDLE: 'IDLE', // antes do resgate (roleta: botão "Abrir meu presente"; escolha: grade de produtos)
  LOADING_REWARD: 'LOADING_REWARD',
  INTRO: 'INTRO',
  ORBITING: 'ORBITING',
  ANTICIPATION: 'ANTICIPATION',
  OPENING: 'OPENING',
  REVEAL: 'REVEAL',
  COMPLETED: 'COMPLETED',
  ERROR: 'ERROR',
};

export const SEQUENCE_MS = 10000;

/** Início de cada etapa animada, em ms desde o começo da sequência. */
export const TIMELINE = [
  { phase: PHASE.INTRO, at: 0 },
  { phase: PHASE.ORBITING, at: 1000 },
  { phase: PHASE.ANTICIPATION, at: 7000 },
  { phase: PHASE.OPENING, at: 9000 },
  { phase: PHASE.REVEAL, at: SEQUENCE_MS },
];

/** Depois da revelação, os detalhes e botões terminam de entrar (~1,4 s). */
export const REVEAL_SETTLE_MS = 1400;

export const ANIMATED_PHASES = [PHASE.INTRO, PHASE.ORBITING, PHASE.ANTICIPATION, PHASE.OPENING];

export function phaseAt(elapsedMs) {
  let current = TIMELINE[0].phase;
  for (const step of TIMELINE) {
    if (elapsedMs >= step.at) current = step.phase;
  }
  return current;
}

/** Quanto falta até a próxima mudança de etapa (para agendar um único timer por vez). */
export function msUntilNextPhase(elapsedMs) {
  const next = TIMELINE.find((step) => step.at > elapsedMs);
  return next ? next.at - elapsedMs : null;
}

export function secondsLeft(elapsedMs) {
  return Math.max(0, Math.ceil((SEQUENCE_MS - elapsedMs) / 1000));
}

export const PHASE_COPY = {
  [PHASE.INTRO]: { title: 'Sua fidelidade merece um presente.', subtitle: 'Cada pedido trouxe você até aqui.' },
  [PHASE.ORBITING]: { title: 'Estamos preparando seu brinde...', subtitle: 'Cada pedido trouxe você até aqui.' },
  [PHASE.ANTICIPATION]: { title: 'Quase lá...', subtitle: 'Seu presente está pronto para ser aberto.' },
  [PHASE.OPENING]: { title: 'Abrindo seu presente!', subtitle: '' },
};

/**
 * Nível de qualidade visual. Usa sinais de capacidade do próprio navegador (sem user-agent
 * nem modelo do aparelho) e respeita o movimento reduzido.
 */
export function detectQuality(env = typeof window !== 'undefined' ? window : undefined) {
  if (!env) return 'full';
  const reduce = typeof env.matchMedia === 'function'
    && env.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return 'reduced';
  const nav = env.navigator || {};
  const cores = Number(nav.hardwareConcurrency || 8);
  const memory = Number(nav.deviceMemory || 8);
  const saveData = Boolean(nav.connection && nav.connection.saveData);
  if (saveData || cores <= 4 || memory <= 2) return 'lite';
  return 'full';
}

export const QUALITY = {
  full: { orbitCount: 5, particles: 18, sparkles: 8 },
  lite: { orbitCount: 4, particles: 10, sparkles: 0 },
  reduced: { orbitCount: 0, particles: 0, sparkles: 0 },
};

/**
 * Ilustrações próprias do Weper Fideliza (public/weper-fideliza/v1, SVG locais e versionados).
 * São só decoração: não representam os brindes disponíveis nem chances de sorteio.
 */
export const DECOR_VERSION = 'v1';
const DECOR_SETS = {
  burger: ['burger', 'fries', 'soda', 'gift', 'star'],
  pizza: ['pizza', 'soda', 'ice-cream', 'gift', 'star'],
  acai: ['acai', 'ice-cream', 'star', 'gift', 'soda'],
  hotdog: ['hot-dog', 'fries', 'soda', 'gift', 'star'],
  generic: ['burger', 'pizza', 'soda', 'gift', 'star'],
};
/** O ícone de selo escolhido pela loja já indica o segmento; sem ele, composição genérica. */
const SEGMENT_BY_STAMP = {
  BURGER: 'burger', FRIES: 'burger', SODA: 'burger',
  PIZZA: 'pizza',
  ACAI: 'acai', ICECREAM: 'acai',
  HOTDOG: 'hotdog',
};

export function decorSegment(stampIcon) {
  return SEGMENT_BY_STAMP[stampIcon] || 'generic';
}

export function decorAssets(stampIcon, count, base = process.env.PUBLIC_URL || '') {
  return DECOR_SETS[decorSegment(stampIcon)].slice(0, Math.max(0, count))
    .map((name) => ({ name, src: `${base}/weper-fideliza/${DECOR_VERSION}/${name}.svg` }));
}
