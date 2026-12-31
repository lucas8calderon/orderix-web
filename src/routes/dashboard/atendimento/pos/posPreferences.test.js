import {
  CART_WIDTH,
  clampCartWidth,
  defaultPosPreferences,
  normalizePosPreferences,
  POS_PREFS_EVENT,
  POS_PREFS_KEY,
  readPosPreferences,
  resetPosPreferences,
  writePosPreferences,
} from './posPreferences';

const memoryStorage = (initial = {}) => {
  const data = { ...initial };
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value); },
    removeItem: (key) => { delete data[key]; },
    data,
  };
};

test('tela baixa (notebook) começa compacta; tela alta, no padrão', () => {
  expect(defaultPosPreferences(768).density).toBe('compact');
  expect(defaultPosPreferences(1080).density).toBe('standard');
  expect(defaultPosPreferences(1080).categoryView).toBe('chips');
});

test('a escolha salva vence o padrão e valores desconhecidos voltam ao padrão', () => {
  const storage = memoryStorage({
    [POS_PREFS_KEY]: JSON.stringify({ density: 'comfortable', productView: 'grade', showImages: false, cartWidth: 9999 }),
  });
  const prefs = readPosPreferences(storage, 768);
  expect(prefs.density).toBe('comfortable');
  expect(prefs.productView).toBe('cards');
  expect(prefs.showImages).toBe(false);
  expect(prefs.cartWidth).toBe(CART_WIDTH.max);
});

test('JSON inválido não quebra a tela', () => {
  const storage = memoryStorage({ [POS_PREFS_KEY]: '{oops' });
  expect(readPosPreferences(storage, 900)).toEqual(defaultPosPreferences(900));
});

test('largura do pedido fica entre o mínimo e o máximo', () => {
  expect(clampCartWidth(100)).toBe(CART_WIDTH.min);
  expect(clampCartWidth(395.4)).toBe(395);
  expect(clampCartWidth('abc')).toBe(CART_WIDTH.default);
  expect(normalizePosPreferences({ cartWidth: 600 }).cartWidth).toBe(CART_WIDTH.max);
});

test('gravar avisa a tela e restaurar apaga a escolha', () => {
  const storage = memoryStorage();
  const listener = jest.fn();
  window.addEventListener(POS_PREFS_EVENT, listener);
  writePosPreferences({ density: 'compact', categoryView: 'cards' }, storage);
  expect(JSON.parse(storage.data[POS_PREFS_KEY])).toMatchObject({ density: 'compact', categoryView: 'cards' });
  expect(listener).toHaveBeenCalledTimes(1);
  resetPosPreferences(storage);
  expect(storage.data[POS_PREFS_KEY]).toBeUndefined();
  expect(listener).toHaveBeenCalledTimes(2);
  window.removeEventListener(POS_PREFS_EVENT, listener);
});
