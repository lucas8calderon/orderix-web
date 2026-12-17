import { playNewOrderBeep, playSlaDeadlineBeep } from './orderAlertSound';

describe('beep de pedido novo', () => {
  it('não toca nem quebra antes do gesto que libera o áudio', () => {
    expect(playNewOrderBeep()).toBe(false);
    expect(playSlaDeadlineBeep()).toBe(false);
  });
});

describe('som do pedido novo por plataforma', () => {
  let oscillators;

  function fakeAudioContext() {
    oscillators = [];
    const param = () => ({
      setValueAtTime: jest.fn(),
      exponentialRampToValueAtTime: jest.fn(),
      linearRampToValueAtTime: jest.fn(),
    });
    return class {
      constructor() {
        this.state = 'running';
        this.currentTime = 0;
        this.destination = {};
      }

      resume() {
        return Promise.resolve();
      }

      createOscillator() {
        const oscillator = { type: '', frequency: param(), connect: jest.fn(), start: jest.fn(), stop: jest.fn() };
        oscillators.push(oscillator);
        return oscillator;
      }

      createGain() {
        return { gain: param(), connect: jest.fn() };
      }
    };
  }

  function loadSound() {
    let mod;
    jest.isolateModules(() => {
      // eslint-disable-next-line global-require
      mod = require('./orderAlertSound');
    });
    expect(mod.unlockOrderAlertSound()).toBe(true);
    return mod;
  }

  beforeEach(() => {
    window.AudioContext = fakeAudioContext();
  });

  afterEach(() => {
    delete window.AudioContext;
    delete window.weperDesktop;
  });

  it('na Weper Desktop toca o arpejo alegre: 4 notas subindo, 3 vezes', () => {
    window.weperDesktop = { isDesktop: true, apiVersion: 1 };
    const sound = loadSound();
    expect(sound.playNewOrderBeep()).toBe(true);
    expect(oscillators).toHaveLength(12);
    expect(oscillators.every((osc) => osc.type === 'triangle')).toBe(true);
    const notes = oscillators.slice(0, 4).map((osc) => osc.frequency.setValueAtTime.mock.calls[0][0]);
    expect(notes).toEqual([523, 659, 784, 1047]);
  });

  it('no navegador continua o bipe de dois tons', () => {
    const sound = loadSound();
    expect(sound.playNewOrderBeep()).toBe(true);
    expect(oscillators).toHaveLength(12);
    expect(oscillators.every((osc) => osc.type === 'square')).toBe(true);
  });

  it('não toca com o alerta sonoro desligado nas configurações da Desktop', () => {
    window.weperDesktop = { isDesktop: true, apiVersion: 1 };
    const sound = loadSound();
    sound.setOrderAlertSoundEnabled(false);
    expect(sound.playNewOrderBeep()).toBe(false);
    expect(oscillators).toHaveLength(0);
  });
});
