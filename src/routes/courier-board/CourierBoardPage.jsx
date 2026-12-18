import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getKitchenOrders } from '../dashboard/kitchen/kitchenService';
import { startAdaptivePoll } from '../../services/storeSyncSocket';
import { rememberServerDate } from '../../services/orderSla';
import { getCurrentUser } from '../../services/session';
import { PATHS } from '../../services/accessControl';
import {
  ALL_PLATFORM_IDS,
  buildCourierBoard,
  COURIER_PLATFORMS,
  DEFAULT_READY_LIMIT,
  detectNewlyReady,
  READY_LIMITS,
  readySpeechText,
} from './courierBoardOrders';
import { useOrderClock } from '../dashboard/kitchen/hooks/useOrderClock';
import {
  canSpeak,
  playCourierChime,
  speakCourierCall,
  unlockCourierBoardAudio,
} from './courierBoardAlert';
import './CourierBoard.css';

const POLL_MS = 10000;
const CALL_MS = 8000;
/** Com fila (horário de pico), cada aviso fica menos tempo e junta até 4 números. */
const CALL_BUSY_MS = 5000;
const CALL_BATCH = 4;
/** Tamanhos que o quadro tenta, do maior ao menor, até todos os cards caberem na coluna. */
const FIT_SCALES = [1, 0.85, 0.72, 0.62, 0.54];
const PREFS_KEY = 'courierBoard.prefs';
const ROTATIONS = [0, 90, 180, 270];
export const THEMES = [
  { id: 'escuro', label: 'Escuro' },
  { id: 'claro', label: 'Claro' },
];
export const SOUND_MODES = [
  { id: 'voz', label: 'Campainha + voz' },
  { id: 'campainha', label: 'Só campainha' },
  { id: 'mudo', label: 'Sem som' },
];

function readPlatforms(value) {
  const list = Array.isArray(value) ? ALL_PLATFORM_IDS.filter((id) => value.includes(id)) : [];
  return list.length ? list : ALL_PLATFORM_IDS;
}

function readPrefs() {
  try {
    const parsed = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    return {
      rotation: ROTATIONS.includes(parsed.rotation) ? parsed.rotation : 0,
      sound: SOUND_MODES.some((m) => m.id === parsed.sound) ? parsed.sound : 'voz',
      theme: THEMES.some((t) => t.id === parsed.theme) ? parsed.theme : 'escuro',
      readyLimit: READY_LIMITS.includes(parsed.readyLimit) ? parsed.readyLimit : DEFAULT_READY_LIMIT,
      platforms: readPlatforms(parsed.platforms),
    };
  } catch {
    return { rotation: 0, sound: 'voz', theme: 'escuro', readyLimit: DEFAULT_READY_LIMIT, platforms: ALL_PLATFORM_IDS };
  }
}

function useWakeLock() {
  useEffect(() => {
    let lock = null;
    let cancelled = false;
    const request = () => {
      if (cancelled || document.visibilityState !== 'visible' || !navigator.wakeLock?.request) return;
      navigator.wakeLock.request('screen').then((l) => { lock = l; }).catch(() => {});
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', request);
      lock?.release?.().catch?.(() => {});
    };
  }, []);
}

function useWallClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/** O card mostra só o número e a plataforma de origem, na cor da marca. */
function OrderCard({ order }) {
  const ready = order.column === 'pronto';
  return (
    <li className={`cb-card${ready ? ' cb-card--ready' : ''}`} data-testid={ready ? 'courier-ready-card' : 'courier-preparing-card'}>
      <span className="cb-card__code">{order.code}</span>
      <span className="cb-card__meta">
        <span className={`cb-tag cb-tag--${order.platform}`}>{order.platformLabel}</span>
      </span>
    </li>
  );
}

function useElementSize(ref) {
  const [size, setSize] = useState('');
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window.ResizeObserver !== 'function') return undefined;
    const observer = new window.ResizeObserver(() => setSize(`${el.clientWidth}x${el.clientHeight}`));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/**
 * Grade que encolhe os cards até todos caberem. Se nem no menor tamanho couber,
 * mostra os mais antigos e um card "+N" no lugar dos que ficaram de fora.
 */
function FitGrid({ orders }) {
  const ref = useRef(null);
  const size = useElementSize(ref);
  const measureKey = `${orders.map((o) => o.id).join(',')}|${size}`;
  const [fit, setFit] = useState({ key: null, scale: 1, visible: orders.length });
  const active = fit.key === measureKey ? fit : null;

  useLayoutEffect(() => {
    if (active) return;
    const el = ref.current;
    if (!el) return;
    const fits = () => el.scrollHeight <= el.clientHeight + 1;
    let scale = FIT_SCALES[FIT_SCALES.length - 1];
    for (const candidate of FIT_SCALES) {
      el.style.fontSize = `${candidate}em`;
      if (fits()) { scale = candidate; break; }
    }
    el.style.fontSize = `${scale}em`;
    let visible = orders.length;
    if (!fits()) {
      const bottom = el.clientHeight + 1;
      const whole = Array.from(el.children).filter((child) => child.offsetTop + child.offsetHeight <= bottom).length;
      visible = Math.max(0, whole - 1);
    }
    setFit({ key: measureKey, scale, visible });
  }, [active, measureKey, orders.length]);

  const shown = active && active.visible < orders.length ? orders.slice(0, active.visible) : orders;
  const hidden = orders.length - shown.length;
  return (
    <ul className="cb-grid" ref={ref} style={active ? { fontSize: `${active.scale}em` } : undefined}>
      {shown.map((order) => <OrderCard key={order.id} order={order} />)}
      {hidden > 0 ? (
        <li className="cb-card cb-card--more" data-testid="courier-more-card">
          <span className="cb-card__code">+{hidden}</span>
          <span className="cb-card__more">pedidos</span>
        </li>
      ) : null}
    </ul>
  );
}

export function CourierBoardPage() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const wall = useWallClock();
  const nowMs = useOrderClock();
  const [prefs, setPrefs] = useState(readPrefs);
  const [rawOrders, setRawOrders] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [audioArmed, setAudioArmed] = useState(false);
  const [calling, setCalling] = useState(null);
  const queueRef = useRef([]);
  const seenRef = useRef(null);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  useWakeLock();

  useEffect(() => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }, [prefs]);

  const board = useMemo(
    () => buildCourierBoard(rawOrders, { readyLimitMin: prefs.readyLimit, nowMs, platforms: prefs.platforms }),
    [rawOrders, prefs.readyLimit, prefs.platforms, nowMs],
  );

  const announce = useCallback((codes) => {
    const mode = prefsRef.current.sound;
    if (mode === 'mudo') return;
    const chimeMs = playCourierChime();
    if (mode === 'voz' && canSpeak()) {
      window.setTimeout(() => speakCourierCall(readySpeechText(codes)), chimeMs ? chimeMs - 300 : 0);
    }
  }, []);

  const callingRef = useRef(null);
  const showNext = useCallback(() => {
    const batch = queueRef.current.splice(0, CALL_BATCH);
    const next = batch.length ? { codes: batch.map((o) => o.code), busy: queueRef.current.length > 0 } : null;
    callingRef.current = next;
    setCalling(next);
    if (next) announce(next.codes);
  }, [announce]);

  const enqueue = useCallback((orders) => {
    queueRef.current.push(...orders);
    if (!callingRef.current) showNext();
  }, [showNext]);

  useEffect(() => {
    if (!calling) return undefined;
    const timer = window.setTimeout(showNext, calling.busy ? CALL_BUSY_MS : CALL_MS);
    return () => window.clearTimeout(timer);
  }, [calling, showNext]);

  const load = useCallback(() => getKitchenOrders({ period: 'TODAY' })
    .then((response) => {
      rememberServerDate(response.headers?.date);
      setRawOrders(Array.isArray(response.data) ? response.data : []);
      setLoaded(true);
      setLoadError(false);
    })
    .catch(() => setLoadError(true)), []);

  useEffect(() => {
    load();
    return startAdaptivePoll(load, { fastMs: POLL_MS });
  }, [load]);

  useEffect(() => {
    if (!loaded) return;
    const { fresh, seen } = detectNewlyReady(board.readyAll, seenRef.current);
    seenRef.current = seen;
    // Só anuncia plataforma que a TV mostra.
    const shown = fresh.filter((o) => prefsRef.current.platforms.includes(o.platform));
    if (shown.length) enqueue(shown);
  }, [board.readyAll, loaded, enqueue]);

  const armAudio = () => {
    unlockCourierBoardAudio();
    setAudioArmed(true);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch?.(() => {});
    else document.documentElement.requestFullscreen?.().catch?.(() => {});
  };

  const testCall = () => {
    armAudio();
    const sample = board.ready[0] || board.preparing[0] || { id: 'teste', code: '0042' };
    enqueue([{ ...sample, id: `teste-${Date.now()}` }]);
  };

  const time = wall.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const rawDate = wall.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', '');
  const date = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);
  const storeName = String(user?.storeName || '').trim();

  return (
    <div className={`cb-viewport${prefs.theme === 'claro' ? ' cb-theme-light' : ''}`} data-theme={prefs.theme}>
      <div className={`cb-root cb-rot-${prefs.rotation}`} data-testid="courier-board">
        <header className="cb-header">
          <div className="cb-header__side cb-header__side--prep">
            <span className="cb-pill cb-pill--prep">Em preparo</span>
            <p>Pedido de entrega sendo <strong>preparado</strong></p>
          </div>
          <div className="cb-header__center">
            {storeName ? <span className="cb-store">{storeName}</span> : null}
            <span className="cb-clock">{time}</span>
            <span className="cb-date">{date}</span>
          </div>
          <div className="cb-header__side cb-header__side--ready">
            <span className="cb-pill cb-pill--ready">Pronto</span>
            <p>Motoboy, pode <strong>retirar</strong> no balcão</p>
          </div>
          <button type="button" className="cb-gear" onClick={() => setSettingsOpen((v) => !v)} aria-label="Configurações do painel">
            ⚙
          </button>
        </header>

        {loadError ? <div className="cb-banner" role="status">Sem conexão com a Weper. Tentando de novo…</div> : null}

        <main className="cb-columns">
          <section className="cb-column cb-column--prep" aria-label="Em preparo">
            <h2>Em preparo <span>{board.preparing.length}</span></h2>
            <FitGrid orders={board.preparing} />
          </section>
          <section className="cb-column cb-column--ready" aria-label="Pronto">
            <h2>Pronto <span>{board.ready.length}</span></h2>
            <FitGrid orders={board.ready} />
          </section>
        </main>

        <footer className="cb-footer">
          {!audioArmed && prefs.sound !== 'mudo' ? (
            <button type="button" className="cb-gate__btn" onClick={armAudio} autoFocus>
              Toque aqui (ou OK no controle) para ligar o som do painel
            </button>
          ) : (
            <>Motoboy: quando o número aparecer em <strong>Pronto</strong>, retire o pedido no <strong>balcão</strong>.</>
          )}
        </footer>

        {calling ? (
          <div className="cb-call" role="alert" data-testid="courier-call">
            <div className="cb-call__box">
              <span className="cb-call__title">{calling.codes.length > 1 ? 'Pedidos prontos' : 'Pedido pronto'}</span>
              <span className={`cb-call__codes${calling.codes.length > 1 ? ' cb-call__codes--many' : ''}`}>
                {calling.codes.map((code) => <span key={code} className="cb-call__code">{code}</span>)}
              </span>
              <span className="cb-call__hint">Retire no balcão</span>
            </div>
          </div>
        ) : null}

        {settingsOpen ? (
          <div className="cb-settings" role="dialog" aria-label="Configurações do painel">
            <h3>Painel do motoboy</h3>
            <fieldset>
              <legend>Som quando ficar pronto</legend>
              {SOUND_MODES.map((mode) => (
                <label key={mode.id}>
                  <input
                    type="radio"
                    name="cb-sound"
                    checked={prefs.sound === mode.id}
                    onChange={() => setPrefs((p) => ({ ...p, sound: mode.id }))}
                  />
                  {mode.label}
                </label>
              ))}
            </fieldset>
            <fieldset>
              <legend>Plataformas na tela</legend>
              <div className="cb-settings__row">
                {COURIER_PLATFORMS.map((platform) => {
                  const on = prefs.platforms.includes(platform.id);
                  return (
                    <button
                      key={platform.id}
                      type="button"
                      aria-pressed={on}
                      className={`cb-platform-toggle cb-platform-toggle--${platform.id}${on ? ' is-on' : ''}`}
                      onClick={() => setPrefs((p) => {
                        const next = on ? p.platforms.filter((id) => id !== platform.id) : [...p.platforms, platform.id];
                        // Pelo menos uma fica ligada, senão a TV ficaria vazia sem motivo aparente.
                        return next.length ? { ...p, platforms: ALL_PLATFORM_IDS.filter((id) => next.includes(id)) } : p;
                      })}
                    >
                      {on ? '✓ ' : ''}{platform.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <fieldset>
              <legend>Tirar do Pronto depois de</legend>
              <div className="cb-settings__row">
                {READY_LIMITS.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    aria-pressed={prefs.readyLimit === minutes}
                    className={prefs.readyLimit === minutes ? 'is-active' : ''}
                    onClick={() => setPrefs((p) => ({ ...p, readyLimit: minutes }))}
                  >
                    {minutes ? `${minutes} min` : 'Nunca'}
                  </button>
                ))}
              </div>
              <p className="cb-settings__note">Só some da TV. Na cozinha o pedido continua como está.</p>
            </fieldset>
            <fieldset>
              <legend>Tema</legend>
              <div className="cb-settings__row">
                {THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    aria-pressed={prefs.theme === theme.id}
                    className={prefs.theme === theme.id ? 'is-active' : ''}
                    onClick={() => setPrefs((p) => ({ ...p, theme: theme.id }))}
                  >
                    {theme.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Girar a tela (TV em pé = 90° ou 270°)</legend>
              <div className="cb-settings__row">
                {ROTATIONS.map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    className={prefs.rotation === deg ? 'is-active' : ''}
                    onClick={() => setPrefs((p) => ({ ...p, rotation: deg }))}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="cb-settings__row">
              <button type="button" onClick={testCall}>Testar aviso de pronto</button>
              <button type="button" onClick={toggleFullscreen}>Tela cheia</button>
            </div>
            {!canSpeak() ? <p className="cb-settings__note">Este navegador não tem voz; toca só a campainha.</p> : null}
            <div className="cb-settings__row">
              <button type="button" onClick={() => navigate(PATHS.APP_COZINHA)}>Voltar para a cozinha</button>
              <button type="button" onClick={() => setSettingsOpen(false)}>Fechar</button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default CourierBoardPage;
