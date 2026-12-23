import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';

export const WEPER_CONNECT = 'WEPER_CONNECT';
/** Disparado quando a API recusa um recurso por falta do módulo, ou quando a contratação muda. */
export const ADDON_CHANGED_EVENT = 'weper:addon-changed';

const root = '/api/billing/addons';

export async function getStoreAddons() {
  const response = await axios.get(root);
  return Array.isArray(response?.data) ? response.data : [];
}

export async function getAddonCheckout(code = WEPER_CONNECT) {
  return (await axios.get(`${root}/${code}/checkout`)).data;
}

/** O valor enviado só confirma o que a pessoa viu. Quem calcula e cobra é o servidor. */
export async function contractAddon({ code = WEPER_CONNECT, mode, expectedAmount }) {
  return (await axios.post(`${root}/${code}/contract`, { mode, accepted: true, expectedAmount })).data;
}

export async function cancelAddonRenewal(code = WEPER_CONNECT) {
  return (await axios.post(`${root}/${code}/cancel-renewal`)).data;
}

export async function reactivateAddon(code = WEPER_CONNECT) {
  return (await axios.post(`${root}/${code}/reactivate`)).data;
}

export async function getOfferedAddons() {
  const response = await axios.get('/api/public/billing/addons');
  return Array.isArray(response?.data) ? response.data : [];
}

export function announceAddonChange() {
  window.dispatchEvent(new Event(ADDON_CHANGED_EVENT));
}

export function addonErrorMessage(error, fallback) {
  const message = error?.response?.data?.message;
  return typeof message === 'string' && message.trim() ? message : fallback;
}

/**
 * Situação do Weper Connect na loja. Sem resposta, `addon` fica nulo e a tela segue liberada:
 * o bloqueio que vale é o do servidor.
 */
export function useWeperConnect(enabled = true) {
  const [state, setState] = useState({ addon: null, loading: enabled });

  const refresh = useCallback(async () => {
    try {
      const addon = (await getStoreAddons()).find((item) => item.code === WEPER_CONNECT) || null;
      setState({ addon, loading: false });
      return addon;
    } catch {
      setState((current) => ({ ...current, loading: false }));
      return null;
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    window.addEventListener(ADDON_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(ADDON_CHANGED_EVENT, refresh);
  }, [enabled, refresh]);

  const setAddon = useCallback((addon) => setState({ addon, loading: false }), []);
  return { ...state, refresh, setAddon, locked: Boolean(state.addon?.enforced && !state.addon?.allowed) };
}
