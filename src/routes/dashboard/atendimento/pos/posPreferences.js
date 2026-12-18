import { useCallback, useEffect, useState } from 'react';

/**
 * Preferências visuais do PDV, guardadas só neste aparelho (localStorage).
 * Não mexem em regra de negócio: densidade, visualização, imagens e largura do carrinho.
 */
export const POS_PREFS_KEY = 'weper.pos.prefs';
export const POS_PREFS_EVENT = 'weper:pos-prefs';

export const DENSITIES = ['compact', 'standard', 'comfortable'];
export const PRODUCT_VIEWS = ['cards', 'list'];
export const CATEGORY_VIEWS = ['chips', 'cards'];

export const CART_WIDTH = { min: 280, max: 480, default: 360 };

/** Abaixo desta altura (notebook 1366x768 e escala do Windows), o padrão é compacto. */
export const SHORT_HEIGHT = 820;

export function defaultPosPreferences(screenHeight = typeof window !== 'undefined' ? window.innerHeight : 900) {
  return {
    density: screenHeight <= SHORT_HEIGHT ? 'compact' : 'standard',
    productView: 'cards',
    categoryView: 'chips',
    showImages: true,
    cartWidth: CART_WIDTH.default,
  };
}

export function clampCartWidth(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return CART_WIDTH.default;
  return Math.round(Math.min(CART_WIDTH.max, Math.max(CART_WIDTH.min, number)));
}

/** Aceita só valores conhecidos; o resto volta ao padrão. */
export function normalizePosPreferences(raw, defaults = defaultPosPreferences()) {
  const value = raw && typeof raw === 'object' ? raw : {};
  return {
    density: DENSITIES.includes(value.density) ? value.density : defaults.density,
    productView: PRODUCT_VIEWS.includes(value.productView) ? value.productView : defaults.productView,
    categoryView: CATEGORY_VIEWS.includes(value.categoryView) ? value.categoryView : defaults.categoryView,
    showImages: typeof value.showImages === 'boolean' ? value.showImages : defaults.showImages,
    cartWidth: value.cartWidth == null ? defaults.cartWidth : clampCartWidth(value.cartWidth),
  };
}

export function readPosPreferences(storage = safeLocalStorage(), screenHeight) {
  const defaults = defaultPosPreferences(screenHeight);
  try {
    const stored = storage?.getItem(POS_PREFS_KEY);
    return normalizePosPreferences(stored ? JSON.parse(stored) : null, defaults);
  } catch {
    return defaults;
  }
}

export function writePosPreferences(prefs, storage = safeLocalStorage()) {
  const normalized = normalizePosPreferences(prefs);
  try {
    storage?.setItem(POS_PREFS_KEY, JSON.stringify(normalized));
  } catch {
    // Sem armazenamento: a escolha vale até fechar a tela.
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(POS_PREFS_EVENT, { detail: normalized }));
  }
  return normalized;
}

export function resetPosPreferences(storage = safeLocalStorage()) {
  try {
    storage?.removeItem(POS_PREFS_KEY);
  } catch {
    // ignora
  }
  const defaults = defaultPosPreferences();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(POS_PREFS_EVENT, { detail: defaults }));
  }
  return defaults;
}

function safeLocalStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Lê e grava as preferências; todas as partes da tela ficam em sincronia pelo evento.
 * Enquanto montado, marca a densidade em <html data-pos-density> para as variáveis CSS.
 */
export function usePosPreferences({ applyDensity = false } = {}) {
  const [prefs, setPrefs] = useState(() => readPosPreferences());

  useEffect(() => {
    const sync = (event) => setPrefs(normalizePosPreferences(event.detail));
    window.addEventListener(POS_PREFS_EVENT, sync);
    return () => window.removeEventListener(POS_PREFS_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!applyDensity) return undefined;
    const root = document.documentElement;
    root.setAttribute('data-pos-density', prefs.density);
    return () => root.removeAttribute('data-pos-density');
  }, [applyDensity, prefs.density]);

  const update = useCallback((patch) => {
    setPrefs((current) => writePosPreferences({ ...current, ...patch }));
  }, []);

  const reset = useCallback(() => setPrefs(resetPosPreferences()), []);

  return { prefs, update, reset };
}
