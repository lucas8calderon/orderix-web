import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { currentOperations, onOperationsChange } from '../../../desktop/operationGuard';
import { getCurrentUser } from '../../../services/authService';
import { getToken, saveSession } from '../../../services/session';
import {
  claimRenewalPopup, getRenewalReminder, prepareRenewal, readSimulation, trackRenewal,
} from '../../../services/renewalReminderService';
import { isActive } from './renewalCopy';

export const REFRESH_MS = 30 * 60 * 1000;
export const CONFIRM_MS = 60 * 1000;
const CONFIRM_FOR_MS = 30 * 60 * 1000;
const FOCUS_MS = 5 * 60 * 1000;

/** Atendimento, cozinha, garçom e agenda: nenhum pop-up nem faixa de renovação por cima da operação. */
const OPERATIONAL = new Set(['atendimento', 'encomendas', 'cozinha', 'garcom']);

export const isOperational = (section) => OPERATIONAL.has(section);

function busyScreen() {
  return currentOperations().length > 0 || Boolean(document.querySelector('[role="dialog"], [role="alertdialog"]'));
}

/** O acesso guardado no aparelho acompanha a renovação sem novo login. */
async function refreshSession() {
  try {
    const profile = (await axios.get('/api/auth/me'))?.data;
    const token = getToken();
    if (token && profile) saveSession(token, { ...(getCurrentUser() || {}), ...profile });
  } catch {
    // A próxima navegação consulta de novo.
  }
}

/**
 * Situação da renovação para quem administra a loja. O servidor decide a etapa e a frequência;
 * aqui só se espera um momento sem operação em andamento para mostrar o pop-up.
 */
export function useRenewalReminder({ enabled, section, hold }) {
  const [view, setView] = useState(null);
  const [settled, setSettled] = useState(!enabled);
  const [popupOpen, setPopupOpen] = useState(false);
  const [popupSeen, setPopupSeen] = useState(false);
  const [renewedUntil, setRenewedUntil] = useState(null);
  const [awaitingSince, setAwaitingSince] = useState(0);
  const lastRef = useRef({ paidUntil: null, active: false, at: 0 });
  const claiming = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const refresh = useCallback(async () => {
    try {
      const next = await getRenewalReminder();
      if (!alive.current) return null;
      const last = lastRef.current;
      if (last.active && !isActive(next) && next?.paidUntil && next.paidUntil > last.paidUntil) {
        setRenewedUntil(next.paidUntil);
        setPopupOpen(false);
        setAwaitingSince(0);
        refreshSession();
      }
      lastRef.current = { paidUntil: next?.paidUntil || last.paidUntil, active: isActive(next), at: Date.now() };
      setView(next);
      return next;
    } catch {
      // Sem resposta, mantém o que já se sabia; sem nada, o aviso de tolerância antigo segue valendo.
      return null;
    } finally {
      if (alive.current) setSettled(true);
    }
  }, []);

  useEffect(() => {
    if (enabled) readSimulation().then(refresh);
  }, [enabled, refresh]);

  const confirming = Boolean(view?.processing) || awaitingSince > 0;
  useEffect(() => {
    if (!enabled) return undefined;
    const tick = () => {
      if (document.visibilityState === 'hidden') return;
      if (awaitingSince && Date.now() - awaitingSince > CONFIRM_FOR_MS) setAwaitingSince(0);
      refresh();
    };
    const onVisible = () => {
      if (document.visibilityState !== 'hidden' && Date.now() - lastRef.current.at > FOCUS_MS) refresh();
    };
    const timer = window.setInterval(tick, confirming ? CONFIRM_MS : REFRESH_MS);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, confirming, awaitingSince, refresh]);

  const popupDue = Boolean(enabled && isActive(view) && view.popupDue && !hold && !isOperational(section));
  useEffect(() => {
    if (!popupDue || popupOpen) return undefined;
    let current = true;
    async function tryOpen() {
      if (!current || claiming.current || busyScreen()) return;
      claiming.current = true;
      try {
        const shown = await claimRenewalPopup();
        if (!alive.current) return;
        // Reservado aqui ou já mostrado em outra aba: nos dois casos não cabe outro agora.
        setView((value) => (value ? { ...value, popupDue: false } : value));
        if (shown) {
          setPopupOpen(true);
          setPopupSeen(true);
        }
      } catch {
        // A faixa continua; o pop-up fica para a próxima consulta.
      } finally {
        claiming.current = false;
      }
    }
    tryOpen();
    const stop = onOperationsChange(tryOpen);
    return () => {
      current = false;
      stop();
    };
  }, [popupDue, popupOpen, view, section]);

  const closePopup = useCallback((action) => {
    setPopupOpen(false);
    trackRenewal(action);
  }, []);

  const prepare = useCallback(async (origin) => {
    trackRenewal(origin);
    const invoiceId = await prepareRenewal();
    if (invoiceId) setAwaitingSince(Date.now());
    return invoiceId;
  }, []);

  return {
    view,
    settled,
    popupOpen,
    /** Já houve pop-up nesta visita, ou ainda vai haver: o aviso de crescimento espera a próxima. */
    popupBusy: popupOpen || popupSeen || popupDue,
    renewedUntil,
    dismissRenewed: useCallback(() => setRenewedUntil(null), []),
    refresh,
    closePopup,
    hidePopup: useCallback(() => setPopupOpen(false), []),
    prepare,
  };
}
