import React, { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../services/apiConfig';
import { canAccessRoute, PATHS } from '../services/accessControl';
import { getCurrentUser } from '../services/session';
import { onStoreSyncConnection, startAdaptivePoll, isStoreSyncConnected } from '../services/storeSyncSocket';
import { getDeliverySettings, readDeliveryEstimateRange } from '../services/deliveryService';
import { loadDeliveryReceiptOptions, receiptHtml, isDeliveryReceiptAccount } from '../printing/thermalPrint';
import { playNewOrderBeep, setOrderAlertSoundEnabled, unlockOrderAlertSound } from '../routes/dashboard/newOrderAlert/orderAlertSound';
import { openNewOrderDestination } from '../routes/dashboard/newOrderAlert/openNewOrderDestination';
import { getDesktop, setDesktopPrintPrefs } from './desktopBridge';
import { createAutoPrintEngine, orderNoticeFor, placeLabelFor } from './autoPrintEngine';
import { OfflineNotice } from './OfflineNotice';
import { startOperationReporter } from './operationReporter';
import { DesktopUpdateNotice } from './updates/DesktopUpdateNotice';

const FALLBACK_POLL_MS = 15000;
const CONNECTED_POLL_MS = 60000;
const ESTIMATE_TTL_MS = 5 * 60 * 1000;
const HEALTH_BACKOFF_MS = [5000, 10000, 20000, 40000, 60000];

function isNetworkError(error) {
  return Boolean(error) && !error.response;
}

/** Pede ao servidor a vez de imprimir (pedido, setor). Backend sem o recurso: coordenação só local. */
function createClaimer({ deviceId, deviceLabel }) {
  let unsupported = false;
  return async (orderId, sector) => {
    if (unsupported) return 'local';
    try {
      const response = await axios.post('/kitchen/print-claims', {
        orderId: Number(orderId), sector: sector.toUpperCase(), deviceId, deviceLabel,
      });
      return response?.data?.granted ? 'granted' : 'denied';
    } catch (error) {
      const status = error?.response?.status;
      if (status === 404 || status === 405) {
        unsupported = true;
        return 'local';
      }
      return 'error';
    }
  };
}

function createEstimateCache() {
  let cached = null;
  let at = 0;
  return async () => {
    if (cached && Date.now() - at < ESTIMATE_TTL_MS) return cached;
    try {
      const range = readDeliveryEstimateRange((await getDeliverySettings())?.data);
      cached = range && range.min <= range.max ? { estimateMin: range.min, estimateMax: range.max } : {};
    } catch {
      cached = {};
    }
    at = Date.now();
    return cached;
  };
}

/**
 * Parte da Weper Desktop que roda dentro do painel (/app). No navegador não renderiza nada.
 * Na janela principal: impressão automática, notificação de pedido, status de conexão.
 * Em qualquer janela: navegação pedida pela bandeja ou por uma notificação.
 */
/**
 * Marketplaces que já imprimem sozinhos (chave "O iFood já imprime meus pedidos"). Consulta a cada minuto;
 * se o servidor não responder, mantém o último valor conhecido.
 */
const MARKETPLACE_PRINTS_TTL_MS = 60 * 1000;
let marketplacePrintsCache = { value: {}, at: 0 };
async function readMarketplacePrints(now = Date.now()) {
  if (marketplacePrintsCache.at && now - marketplacePrintsCache.at < MARKETPLACE_PRINTS_TTL_MS) {
    return marketplacePrintsCache.value;
  }
  try {
    const response = await axios.get('/api/connect/printing');
    marketplacePrintsCache = { value: response.data || {}, at: now };
  } catch (error) {
    marketplacePrintsCache = { ...marketplacePrintsCache, at: now };
  }
  return marketplacePrintsCache.value;
}

export function DesktopRuntime() {
  const desktop = getDesktop();
  const navigate = useNavigate();
  const location = useLocation();
  const locationRef = useRef(location.pathname);
  locationRef.current = location.pathname;
  const user = getCurrentUser();
  const storeId = user?.storeId != null ? String(user.storeId) : null;
  const role = user?.role || '';
  const [info, setInfo] = useState(null);
  const [connection, setConnection] = useState({ online: typeof navigator === 'undefined' ? true : navigator.onLine !== false, backend: 'unknown' });
  const [retryAt, setRetryAt] = useState(null);
  const healthRef = useRef({ attempt: 0, timer: null, failures: 0 });
  const tickRef = useRef(null);
  const appSettingsRef = useRef({ soundAlerts: true, nativeNotifications: true });
  const printingRef = useRef(null);

  useEffect(() => {
    if (!desktop) return undefined;
    let alive = true;
    desktop.app.info().then((value) => { if (alive) setInfo(value); }).catch(() => {});
    return () => { alive = false; };
  }, [desktop]);

  const isMain = info?.windowRole === 'main';

  // Navegação pedida pela bandeja ou pelo clique numa notificação.
  useEffect(() => {
    if (!desktop) return undefined;
    const offNavigate = desktop.on('navigate', (path) => {
      if (typeof path === 'string' && path.startsWith('/app')) navigate(path);
    });
    const offFocus = desktop.on('focus-order', (payload) => {
      openNewOrderDestination({ pathname: locationRef.current, user: getCurrentUser(), newestOrderId: payload?.orderId ?? null, navigate });
    });
    return () => { offNavigate(); offFocus(); };
  }, [desktop, navigate]);

  // Cada janela informa o que não pode ser cortado por uma atualização.
  useEffect(() => startOperationReporter(desktop), [desktop]);

  // Preferências desta loja neste computador (som, bobina, impressão silenciosa).
  const loadSettings = useCallback(async () => {
    if (!desktop || !storeId) return;
    try {
      const value = await desktop.settings.get(storeId);
      appSettingsRef.current = value.app || appSettingsRef.current;
      printingRef.current = value.printing || null;
      setOrderAlertSoundEnabled(appSettingsRef.current.soundAlerts !== false);
      setDesktopPrintPrefs({ silent: value.printing?.silent !== false });
    } catch { /* mantém o que já tinha */ }
  }, [desktop, storeId]);

  useEffect(() => {
    if (!desktop) return undefined;
    loadSettings();
    unlockOrderAlertSound();
    return desktop.on('settings-changed', () => { loadSettings(); });
  }, [desktop, loadSettings]);

  // A janela principal informa a loja aberta (troca de loja ou saída cancelam a fila da outra).
  useEffect(() => {
    if (!desktop || !isMain) return undefined;
    desktop.session.update({ storeId, role }).catch(() => {});
    return undefined;
  }, [desktop, isMain, storeId, role]);

  const report = useCallback((next) => {
    setConnection((current) => {
      const merged = { ...current, ...next };
      if (isMain && desktop && (merged.online !== current.online || merged.backend !== current.backend)) {
        desktop.connection.update({ online: merged.online, backend: merged.backend, realtime: isStoreSyncConnected() }).catch(() => {});
      }
      return merged;
    });
  }, [desktop, isMain]);

  const probeHealth = useCallback(async () => {
    const state = healthRef.current;
    window.clearTimeout(state.timer);
    state.timer = null;
    try {
      // Só mede se o servidor responde: 'no-cors' não depende do CORS do /health.
      await fetch(`${String(API_BASE_URL).replace(/\/+$/, '')}/health`, { cache: 'no-store', mode: 'no-cors' });
      state.attempt = 0;
      state.failures = 0;
      setRetryAt(null);
      report({ backend: 'ok', online: true });
      // O mesmo ciclo de sempre: imprime e também avisa dos pedidos que chegaram durante a queda.
      tickRef.current?.();
    } catch {
      const delay = HEALTH_BACKOFF_MS[Math.min(state.attempt, HEALTH_BACKOFF_MS.length - 1)];
      state.attempt += 1;
      setRetryAt(Date.now() + delay);
      report({ backend: 'down' });
      state.timer = window.setTimeout(probeHealth, delay);
    }
  }, [report]);

  const markFailure = useCallback(() => {
    const state = healthRef.current;
    state.failures += 1;
    // Duas falhas seguidas antes de bloquear: um soluço da rede não trava o caixa.
    if (state.failures >= 2 && !state.timer) probeHealth();
  }, [probeHealth]);

  const markSuccess = useCallback(() => {
    const state = healthRef.current;
    state.failures = 0;
    if (state.timer) {
      window.clearTimeout(state.timer);
      state.timer = null;
    }
    setRetryAt(null);
    report({ backend: 'ok' });
  }, [report]);

  // Internet do computador.
  useEffect(() => {
    if (!desktop) return undefined;
    const goOffline = () => report({ online: false });
    const goOnline = () => {
      report({ online: true });
      probeHealth();
    };
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    const offSocket = onStoreSyncConnection((connected) => {
      if (connected) markSuccess();
    });
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
      offSocket();
      window.clearTimeout(healthRef.current.timer);
      healthRef.current.timer = null;
    };
  }, [desktop, report, probeHealth, markSuccess]);

  // Motor: pedido novo → notificação, alarme com a janela escondida e impressão automática.
  useEffect(() => {
    if (!desktop || !isMain || !storeId || !info) return undefined;
    const kitchenAccess = canAccessRoute(getCurrentUser(), PATHS.APP_COZINHA);
    if (!kitchenAccess) return undefined;

    const estimate = createEstimateCache();
    const engine = createAutoPrintEngine({
      desktop,
      storeId,
      getPrinting: () => printingRef.current,
      fetchOrders: async () => {
        try {
          const response = await axios.get('/kitchen/orders');
          markSuccess();
          return response.data;
        } catch (error) {
          if (isNetworkError(error)) markFailure();
          throw error;
        }
      },
      claim: createClaimer({ deviceId: info.deviceId, deviceLabel: info.deviceLabel }),
      marketplacePrints: readMarketplacePrints,
      marketplacePrints: readMarketplacePrints,
      buildHtml: async (order, _sector, plan, printing) => {
        const account = { orders: [order] };
        const options = { paper: printing.paper, placeLabel: placeLabelFor(order) };
        if (plan.copy) options.copy = plan.copy;
        if (isDeliveryReceiptAccount(account)) Object.assign(options, await estimate());
        if (plan.needsQr) {
          const extra = await loadDeliveryReceiptOptions(account);
          if (!extra?.routeQrByOrderId?.[order.id]) throw new Error('QR da entrega indisponível.');
          Object.assign(options, extra);
        }
        return receiptHtml(account, options);
      },
    });

    let stopped = false;
    const tick = () => engine.run().then((summary) => {
      if (stopped || !summary?.newOrders?.length) return;
      if (appSettingsRef.current.nativeNotifications !== false) {
        summary.newOrders.slice(0, 5).forEach((order) => {
          desktop.notify.order(orderNoticeFor(storeId, order)).catch(() => {});
        });
      }
      // Com a janela visível o alerta da tela já toca; escondida na bandeja, toca daqui.
      if (document.hidden && appSettingsRef.current.soundAlerts !== false) playNewOrderBeep();
    }).catch(() => {});

    // Um WebSocket só por janela (o mesmo do alerta da tela); o intervalo é contingência.
    const stop = startAdaptivePoll(tick, { fastMs: FALLBACK_POLL_MS, slowMs: CONNECTED_POLL_MS, debounceMs: 800 });
    tickRef.current = tick;
    tick();
    return () => {
      stopped = true;
      stop();
      tickRef.current = null;
    };
  }, [desktop, isMain, storeId, info, markFailure, markSuccess]);

  if (!desktop) return null;
  const blocked = !connection.online || connection.backend === 'down';
  if (!blocked) {
    const onAbout = location.pathname.startsWith(`${PATHS.APP_CONFIGURACOES}/sobre`);
    return isMain && desktop.updates && !onAbout
      ? <DesktopUpdateNotice onOpenAbout={() => navigate(`${PATHS.APP_CONFIGURACOES}/sobre`)} />
      : null;
  }
  return (
    <OfflineNotice
      online={connection.online}
      retryAt={retryAt}
      onRetry={() => {
        healthRef.current.attempt = 0;
        setRetryAt(null);
        probeHealth();
      }}
    />
  );
}
