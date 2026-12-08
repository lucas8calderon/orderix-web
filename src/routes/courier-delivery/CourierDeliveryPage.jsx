import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Dialog, Drawer } from '@mui/material';
import {
  CheckCircleRounded as CheckIcon,
  ErrorOutlineRounded as ErrorIcon,
  HourglassEmptyRounded as WaitIcon,
  NavigationRounded as NavigationIcon,
  TwoWheeler as BikeIcon,
} from '@mui/icons-material';
import {
  completeDeliveryRun,
  getDeliveryRun,
  isDeliveryRunToken,
  startDeliveryRun,
} from '../../services/deliveryRunApi';
import { newIdempotencyKey } from '../../services/deliveryRouteApi';
import { addressLines, courierGoogleMapsUrl, courierWazeUrl } from './courierDeliveryLinks';
import './CourierDeliveryPage.css';

export const COURIER_TEXT = {
  unavailable: 'Este link de entrega não está mais disponível. Solicite uma nova impressão ao estabelecimento.',
  cancelled: 'Este pedido foi cancelado. Entre em contato com o estabelecimento.',
  network: 'Não foi possível atualizar o pedido. Verifique sua conexão e tente novamente.',
  actionsDisabled: 'A atualização da entrega pelo QR Code foi desativada pelo estabelecimento.',
};

const REFRESH_MS = 20000;

const STATUS_CHIP = {
  RECEIVED: { label: 'Recebido', tone: 'neutral' },
  IN_PREPARATION: { label: 'Em produção', tone: 'production' },
  READY: { label: 'Pronto', tone: 'production' },
  OUT_FOR_DELIVERY: { label: 'Em rota', tone: 'route' },
};

const money = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function reducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** Mantém uma meta enquanto a página está aberta e devolve o valor anterior ao sair. */
function useMeta(name, content) {
  useEffect(() => {
    let meta = document.querySelector(`meta[name="${name}"]`);
    const created = !meta;
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', name);
      document.head.appendChild(meta);
    }
    const previous = meta.getAttribute('content');
    meta.setAttribute('content', content);
    return () => {
      if (created) meta.remove();
      else if (previous == null) meta.removeAttribute('content');
      else meta.setAttribute('content', previous);
    };
  }, [name, content]);
}

function errorKind(error) {
  const status = error?.response?.status;
  if (!error?.response) return 'network';
  if (status === 404) return 'unavailable';
  if (status === 429) return 'network';
  return 'conflict';
}

function Shell({ children }) {
  return (
    <div className="courier-delivery">
      <header className="courier-delivery__brand" aria-label="Weper">
        weper<span>.</span>
      </header>
      <main className="courier-delivery__main">{children}</main>
      <footer className="courier-delivery__footer">Tecnologia Weper • Do pedido ao resultado</footer>
    </div>
  );
}

function Notice({ icon: Icon = ErrorIcon, tone = 'neutral', title, text }) {
  return (
    <section className={`courier-delivery__notice tone-${tone}`} aria-live="polite">
      <span className="courier-delivery__notice-icon" aria-hidden><Icon /></span>
      {title ? <h1 className="courier-delivery__title">{title}</h1> : null}
      <p className="courier-delivery__text">{text}</p>
    </section>
  );
}

function Skeleton() {
  return (
    <div className="courier-delivery__skeleton" aria-busy="true" aria-label="Carregando pedido">
      <span className="sk sk--circle" />
      <span className="sk sk--title" />
      <span className="sk sk--line" />
      <span className="sk sk--card" />
      <span className="sk sk--button" />
    </div>
  );
}

function PaymentLine({ payment }) {
  if (!payment) return null;
  const collect = Number(payment.amountToCollect || 0);
  return (
    <div className="courier-delivery__row">
      <span className="courier-delivery__label">Pagamento</span>
      <span className="courier-delivery__value">
        <strong className={payment.paid ? 'is-paid' : ''}>{payment.label}</strong>
        {!payment.paid && collect > 0 ? <span className="courier-delivery__collect">Receber na entrega: {money(collect)}</span> : null}
        {Number(payment.changeAmount) > 0 ? (
          <span className="courier-delivery__collect">Troco para {money(payment.changeFor)}: levar {money(payment.changeAmount)}</span>
        ) : null}
      </span>
    </div>
  );
}

function OrderCard({ run, chip }) {
  const lines = addressLines(run.address);
  return (
    <section className="courier-delivery__card" aria-label="Dados da entrega">
      <div className="courier-delivery__card-head">
        <span className="courier-delivery__order">Pedido {run.orderNumber ? `#${run.orderNumber}` : ''}</span>
        {chip ? <span className={`courier-delivery__chip tone-${chip.tone}`}>{chip.label}</span> : null}
      </div>
      {run.customerName ? (
        <div className="courier-delivery__row">
          <span className="courier-delivery__label">Cliente</span>
          <span className="courier-delivery__value">{run.customerName}</span>
        </div>
      ) : null}
      {lines.length ? (
        <div className="courier-delivery__row">
          <span className="courier-delivery__label">Endereço</span>
          <span className="courier-delivery__value">
            {lines.map((line) => <span key={line} className="courier-delivery__address-line">{line}</span>)}
          </span>
        </div>
      ) : null}
      <PaymentLine payment={run.payment} />
    </section>
  );
}

export default function CourierDeliveryPage() {
  const { token } = useParams();
  const validToken = isDeliveryRunToken(token);
  const [run, setRun] = useState(null);
  const [loading, setLoading] = useState(validToken);
  const [fatal, setFatal] = useState(validToken ? '' : 'unavailable');
  const [actionError, setActionError] = useState('');
  const [sending, setSending] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [finished, setFinished] = useState(false);
  const attemptKey = useRef({ action: '', key: '' });
  const busy = useRef(false);
  const motion = reducedMotion() ? 0 : undefined;

  useMeta('robots', 'noindex, nofollow');
  useMeta('referrer', 'no-referrer');

  const load = useCallback((quiet = false) => {
    if (!validToken) return Promise.resolve();
    if (!quiet) setLoading(true);
    return getDeliveryRun(token)
      .then((response) => {
        setRun(response?.data || null);
        setFatal('');
      })
      .catch((error) => {
        const kind = errorKind(error);
        // Sem conexão numa atualização silenciosa: mantém a tela que já está aberta.
        if (quiet && kind === 'network') return;
        setRun(null);
        setFatal(kind === 'unavailable' ? 'unavailable' : 'network');
      })
      .finally(() => { if (!quiet) setLoading(false); });
  }, [token, validToken]);

  useEffect(() => { load(); }, [load]);

  // Mudanças feitas no painel aparecem aqui: ao voltar para a aba e a cada 20 s.
  useEffect(() => {
    if (!validToken) return undefined;
    const refresh = () => {
      if (document.visibilityState === 'visible' && !busy.current) load(true);
    };
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [load, validToken]);

  const keyFor = (action) => {
    if (attemptKey.current.action !== action || !attemptKey.current.key) {
      attemptKey.current = { action, key: newIdempotencyKey() };
    }
    return attemptKey.current.key;
  };

  const act = (action) => {
    if (busy.current) return;
    busy.current = true;
    setSending(true);
    setActionError('');
    const request = action === 'start' ? startDeliveryRun : completeDeliveryRun;
    request(token, keyFor(action))
      .then((response) => {
        attemptKey.current = { action: '', key: '' };
        const data = response?.data || null;
        setRun(data);
        setSheetOpen(false);
        setConfirmOpen(false);
        if (action === 'complete' && data?.state === 'DELIVERED') setFinished(true);
      })
      .catch((error) => {
        const kind = errorKind(error);
        if (kind === 'network') {
          // Mesma chave na próxima tentativa: o servidor não repete a ação.
          setActionError(COURIER_TEXT.network);
          return;
        }
        attemptKey.current = { action: '', key: '' };
        setSheetOpen(false);
        setConfirmOpen(false);
        if (kind === 'unavailable') {
          setRun(null);
          setFatal('unavailable');
          return;
        }
        setActionError(error?.response?.data?.message || COURIER_TEXT.network);
        load(true);
      })
      .finally(() => {
        busy.current = false;
        setSending(false);
      });
  };

  if (loading) return <Shell><Skeleton /></Shell>;

  if (fatal === 'unavailable') {
    return <Shell><Notice title="Link indisponível" text={COURIER_TEXT.unavailable} /></Shell>;
  }

  if (fatal === 'network' || !run) {
    return (
      <Shell>
        <Notice title="Sem conexão" text={COURIER_TEXT.network} />
        <button type="button" className="courier-delivery__button is-secondary" onClick={() => load()}>Tentar novamente</button>
      </Shell>
    );
  }

  if (finished) {
    return (
      <Shell>
        <section className="courier-delivery__success" aria-live="polite">
          <span className="courier-delivery__success-icon" aria-hidden><CheckIcon /></span>
          <h1 className="courier-delivery__title">Entrega concluída com sucesso!</h1>
          <p className="courier-delivery__text">Obrigado pelo seu trabalho. Tenha um excelente dia e boas entregas!</p>
        </section>
      </Shell>
    );
  }

  if (run.state === 'CANCELLED') {
    return <Shell><Notice tone="danger" title="Pedido cancelado" text={COURIER_TEXT.cancelled} /></Shell>;
  }

  if (run.state === 'DELIVERED') {
    return <Shell><Notice icon={CheckIcon} tone="success" title="Pedido já entregue" text="Esta entrega já foi concluída. Nenhuma ação é necessária." /></Shell>;
  }

  const actionsOff = run.actionsEnabled === false;
  const inRoute = run.state === 'IN_ROUTE';
  const waiting = run.state === 'WAITING_PAYMENT';
  const mapsUrl = courierGoogleMapsUrl(run.address);
  const wazeUrl = courierWazeUrl(run.address);
  const chip = inRoute ? STATUS_CHIP.OUT_FOR_DELIVERY : STATUS_CHIP[run.trackingStatus];

  return (
    <Shell>
      <section className="courier-delivery__hero">
        <span className={`courier-delivery__bike${inRoute ? ' is-moving' : ''}`} aria-hidden><BikeIcon /></span>
        {inRoute ? (
          <>
            <h1 className="courier-delivery__title">Entrega em andamento</h1>
            <p className="courier-delivery__text">O cliente já foi informado que seu pedido está a caminho. Boa entrega!</p>
          </>
        ) : (
          <>
            <h1 className="courier-delivery__title">Pronto para sair?</h1>
            <p className="courier-delivery__text">Confirme a saída para avisar o cliente que seu pedido está a caminho.</p>
          </>
        )}
      </section>

      <OrderCard run={run} chip={chip} />

      {waiting ? (
        <Notice icon={WaitIcon} tone="warning" text="O pedido ainda aguarda a confirmação do pagamento. Aguarde a liberação do estabelecimento." />
      ) : null}
      {actionsOff ? <p className="courier-delivery__inline-alert" role="alert">{COURIER_TEXT.actionsDisabled}</p> : null}
      {actionError ? <p className="courier-delivery__inline-alert" role="alert">{actionError}</p> : null}

      <div className="courier-delivery__actions">
        {inRoute ? (
          <>
            {mapsUrl ? (
              <a className="courier-delivery__button is-secondary" href={mapsUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
                <NavigationIcon aria-hidden /> Abrir no Google Maps
              </a>
            ) : null}
            {wazeUrl ? (
              <a className="courier-delivery__button is-secondary" href={wazeUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
                <NavigationIcon aria-hidden /> Abrir no Waze
              </a>
            ) : null}
            {run.completionEnabled && !actionsOff ? (
              <button
                type="button"
                className="courier-delivery__button is-primary"
                onClick={() => { setActionError(''); setConfirmOpen(true); }}
                disabled={sending || run.canComplete === false}
              >
                Confirmar entrega
              </button>
            ) : null}
          </>
        ) : (
          <button
            type="button"
            className="courier-delivery__button is-primary"
            onClick={() => { setActionError(''); setSheetOpen(true); }}
            disabled={sending || actionsOff || waiting || run.canStart === false}
          >
            Iniciar entrega
          </button>
        )}
      </div>

      <Drawer
        anchor="bottom"
        open={sheetOpen}
        onClose={() => { if (!sending) setSheetOpen(false); }}
        transitionDuration={motion}
        PaperProps={{ className: 'courier-delivery__sheet', role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'courier-start-title' }}
      >
        <span className="courier-delivery__sheet-handle" aria-hidden />
        <h2 id="courier-start-title" className="courier-delivery__sheet-title">Confirma a saída do pedido?</h2>
        <p className="courier-delivery__text">O status será atualizado automaticamente e o cliente poderá acompanhar a entrega.</p>
        {actionError && sheetOpen ? <p className="courier-delivery__inline-alert" role="alert">{actionError}</p> : null}
        <button type="button" className="courier-delivery__button is-primary" onClick={() => act('start')} disabled={sending}>
          {sending ? 'Atualizando…' : 'Sim, estou a caminho.'}
        </button>
        <button type="button" className="courier-delivery__button is-ghost" onClick={() => setSheetOpen(false)} disabled={sending}>
          Cancelar
        </button>
      </Drawer>

      <Dialog
        open={confirmOpen}
        onClose={() => { if (!sending) setConfirmOpen(false); }}
        transitionDuration={motion}
        aria-labelledby="courier-complete-title"
        PaperProps={{ className: 'courier-delivery__modal' }}
      >
        <h2 id="courier-complete-title" className="courier-delivery__sheet-title">Pedido entregue?</h2>
        <p className="courier-delivery__text">Confirme que o pedido foi entregue ao cliente. Essa ação finalizará o pedido.</p>
        {actionError && confirmOpen ? <p className="courier-delivery__inline-alert" role="alert">{actionError}</p> : null}
        <button type="button" className="courier-delivery__button is-success" onClick={() => act('complete')} disabled={sending}>
          {sending ? 'Atualizando…' : 'Sim, pedido entregue.'}
        </button>
        <button type="button" className="courier-delivery__button is-ghost" onClick={() => setConfirmOpen(false)} disabled={sending}>
          Voltar
        </button>
      </Dialog>
    </Shell>
  );
}
