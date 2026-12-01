import { PHASE, decorAssets, decorSegment, detectQuality, msUntilNextPhase, phaseAt, secondsLeft } from './rewardTimeline';
import { rewardReducer } from './useRewardSequence';

describe('linha do tempo da experiência', () => {
  it('etapas pelo tempo real decorrido', () => {
    expect(phaseAt(0)).toBe(PHASE.INTRO);
    expect(phaseAt(999)).toBe(PHASE.INTRO);
    expect(phaseAt(1000)).toBe(PHASE.ORBITING);
    expect(phaseAt(7000)).toBe(PHASE.ANTICIPATION);
    expect(phaseAt(9000)).toBe(PHASE.OPENING);
    expect(phaseAt(10000)).toBe(PHASE.REVEAL);
    expect(phaseAt(60000)).toBe(PHASE.REVEAL); // aba voltou depois de muito tempo: sincroniza direto
  });

  it('um único timer até a próxima etapa', () => {
    expect(msUntilNextPhase(0)).toBe(1000);
    expect(msUntilNextPhase(1500)).toBe(5500);
    expect(msUntilNextPhase(10000)).toBeNull();
  });

  it('contagem de 10 a 0', () => {
    expect(secondsLeft(0)).toBe(10);
    expect(secondsLeft(100)).toBe(10);
    expect(secondsLeft(1000)).toBe(9);
    expect(secondsLeft(9999)).toBe(1);
    expect(secondsLeft(10000)).toBe(0);
  });

  it('qualidade por sinais de capacidade, sem user-agent', () => {
    const env = (nav, reduce = false) => ({ navigator: nav, matchMedia: () => ({ matches: reduce }) });
    expect(detectQuality(env({ hardwareConcurrency: 8, deviceMemory: 8 }))).toBe('full');
    expect(detectQuality(env({ hardwareConcurrency: 4 }))).toBe('lite');
    expect(detectQuality(env({ hardwareConcurrency: 8, deviceMemory: 2 }))).toBe('lite');
    expect(detectQuality(env({ hardwareConcurrency: 8, connection: { saveData: true } }))).toBe('lite');
    expect(detectQuality(env({ hardwareConcurrency: 8 }, true))).toBe('reduced');
  });

  it('órbita usa ilustrações locais por segmento, nunca fotos do catálogo', () => {
    expect(decorSegment('PIZZA')).toBe('pizza');
    expect(decorSegment('ICECREAM')).toBe('acai');
    expect(decorSegment('LOGO')).toBe('generic');
    expect(decorSegment(undefined)).toBe('generic');
    const burger = decorAssets('BURGER', 5, '');
    expect(burger.map((a) => a.name)).toEqual(['burger', 'fries', 'soda', 'gift', 'star']);
    expect(burger[0].src).toBe('/weper-fideliza/v1/burger.svg');
    expect(decorAssets('PIZZA', 4, '').map((a) => a.name)).toEqual(['pizza', 'soda', 'ice-cream', 'gift']);
    expect(decorAssets('ACAI', 0, '')).toEqual([]);
  });
});

describe('máquina de etapas', () => {
  const base = { phase: PHASE.IDLE, reward: null, error: '', startedAt: null };

  it('pular sem brinde registrado não faz nada; com brinde, revela', () => {
    expect(rewardReducer(base, { type: 'SKIP' })).toBe(base);
    const playing = { ...base, phase: PHASE.ORBITING, reward: { id: 1 }, startedAt: 0 };
    expect(rewardReducer(playing, { type: 'SKIP' }).phase).toBe(PHASE.REVEAL);
  });

  it('carregado inicia a sequência; movimento reduzido vai direto à revelação', () => {
    expect(rewardReducer(base, { type: 'LOADED', reward: { id: 1 }, now: 5 }).phase).toBe(PHASE.INTRO);
    expect(rewardReducer(base, { type: 'LOADED', reward: { id: 1 }, reduced: true }).phase).toBe(PHASE.REVEAL);
  });

  it('sincroniza pela hora atual e ignora fora das etapas animadas', () => {
    const playing = { ...base, phase: PHASE.INTRO, reward: { id: 1 }, startedAt: 1000 };
    expect(rewardReducer(playing, { type: 'SYNC', now: 9500 }).phase).toBe(PHASE.ANTICIPATION);
    expect(rewardReducer({ ...base, phase: PHASE.COMPLETED }, { type: 'SYNC', now: 1 }).phase).toBe(PHASE.COMPLETED);
  });
});
