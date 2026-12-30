import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Dialog, IconButton } from '@mui/material';
import { CalendarClock, CircleCheck, Clock, TriangleAlert, X } from 'lucide-react';
import { RenewalOfferDialog } from '../../billing/addons/RenewalOfferDialog';
import { useRenewalCheckout } from '../../billing/addons/useRenewalCheckout';
import { SubscriptionPixPayModal } from '../../billing/SubscriptionPixPayModal';
import { formatDay, formatMoney } from '../../billing/subscriptionBillingModel';
import { GraceBillingNotice } from '../GraceBillingNotice';
import {
  bannerCopy, isActive, isLate, paymentTexts, popupCopy, remainingLabel, remainingPercent, RENEWED_TITLE, renewedText, urgency,
} from './renewalCopy';
import { isOperational } from './useRenewalReminder';
import './RenewalReminder.css';

const BILLING_PATH = '/app/configuracoes/empresa#mensalidades';

function RemainingBar({ view }) {
  return (
    <div className="renewal-remaining">
      <strong id="renewal-remaining">{remainingLabel(view)}</strong>
      <div
        className="renewal-bar"
        role="progressbar"
        aria-labelledby="renewal-remaining"
        aria-valuemin={0}
        aria-valuemax={view.windowDays}
        aria-valuenow={view.daysRemaining}
        aria-valuetext={remainingLabel(view)}
      >
        <span style={{ width: `${remainingPercent(view)}%` }} />
      </div>
    </div>
  );
}

function RenewalPopup({ view, open, busy, error, onRenew, onClose }) {
  const copy = popupCopy(view);
  return (
    <Dialog
      open={open}
      onClose={() => onClose('CLOSED')}
      fullWidth
      PaperProps={{ className: 'renewal-paper', sx: { maxWidth: 440 } }}
      aria-labelledby="renewal-title"
      aria-describedby="renewal-text"
    >
      <div className={`renewal is-${urgency(view)}`}>
        <IconButton className="renewal__close" aria-label="Fechar" onClick={() => onClose('CLOSED')}><X size={20} /></IconButton>
        <header>
          <span className="renewal-icon" aria-hidden="true">{isLate(view) ? <Clock /> : <CalendarClock />}</span>
          <h2 id="renewal-title">{copy.title}</h2>
          <p id="renewal-text">{copy.text}</p>
          {copy.detail ? <p>{copy.detail}</p> : null}
        </header>
        <RemainingBar view={view} />
        <dl>
          <div><dt>{isLate(view) ? 'Venceu em' : 'Vencimento'}</dt><dd>{formatDay(view.dueDate)}</dd></div>
          <div><dt>Valor da renovação</dt><dd>{formatMoney(view.amount)}</dd></div>
        </dl>
        {error ? <p className="renewal__error" role="alert">{error}</p> : null}
        <footer>
          <Button variant="contained" disabled={busy} onClick={onRenew}>{busy ? 'Preparando...' : copy.action}</Button>
          <Button variant="text" onClick={() => onClose('LATER')}>Lembrar mais tarde</Button>
          <small>Pagamento seguro e acesso sem interrupções.</small>
        </footer>
      </div>
    </Dialog>
  );
}

function RenewalBanner({ view, busy, error, onRenew }) {
  const copy = bannerCopy(view);
  const tone = view.processing ? 'info' : urgency(view);
  const waiting = view.processing ? Clock : CalendarClock;
  const Icon = tone === 'critical' ? TriangleAlert : waiting;
  return (
    <section className={`renewal-banner is-${tone}`} aria-label="Renovação da assinatura">
      <Icon size={20} aria-hidden="true" />
      <div>
        <p role="status">{copy.text}</p>
        {error ? <p className="renewal__error" role="alert">{error}</p> : null}
      </div>
      {copy.action ? (
        <Button size="small" variant="outlined" disabled={busy} onClick={onRenew}>{busy ? 'Preparando...' : copy.action}</Button>
      ) : null}
    </section>
  );
}

/** Pop-up, faixa e pagamento da renovação. Sem o lembrete ligado, vale o aviso de tolerância de sempre. */
export function RenewalReminder({ reminder, section, addon }) {
  const navigate = useNavigate();
  const { view, popupOpen, renewedUntil, refresh, prepare, closePopup, hidePopup, dismissRenewed } = reminder;
  const [payment, setPayment] = useState(null);
  const [payOpen, setPayOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const checkout = useRenewalCheckout({
    addon,
    // O módulo aceito muda o valor da mensalidade aberta.
    reload: async () => {
      const next = await refresh();
      if (next?.amount) setPayment((current) => (current ? { ...current, amount: next.amount } : current));
    },
    openPayment: () => setPayOpen(true),
  });

  async function renew(origin) {
    if (busy) return;
    setError('');
    if (!view.payable) {
      navigate(BILLING_PATH);
      return;
    }
    setBusy(true);
    try {
      const invoiceId = await prepare(origin);
      if (!invoiceId) throw new Error('Mensalidade não informada pelo servidor.');
      setPayment({ invoiceId, amount: view.amount, late: isLate(view) });
      hidePopup();
      checkout.start();
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Não foi possível abrir o pagamento agora. Tente de novo em instantes.');
      refresh();
    } finally {
      setBusy(false);
    }
  }

  function finishPayment() {
    setPayOpen(false);
    refresh();
  }

  const active = isActive(view);
  const operational = isOperational(section);
  // Com o lembrete ligado e a loja em dia, não há aviso antigo a mostrar.
  const oldNotice = active ? operational && isLate(view) : !view?.enabled;

  return (
    <>
      {oldNotice ? <GraceBillingNotice /> : null}
      {active && !operational && !popupOpen ? (
        <RenewalBanner view={view} busy={busy} error={error} onRenew={() => renew('RENEW_BANNER')} />
      ) : null}
      {renewedUntil && !payOpen && !operational ? (
        <section className="renewal-banner is-done" aria-label="Assinatura renovada">
          <CircleCheck size={20} aria-hidden="true" />
          <div><p role="status"><strong>{RENEWED_TITLE}</strong> {renewedText(renewedUntil)}</p></div>
          <IconButton size="small" aria-label="Fechar confirmação" onClick={dismissRenewed}><X size={18} /></IconButton>
        </section>
      ) : null}
      {active ? (
        <RenewalPopup
          view={view}
          open={popupOpen && !operational}
          busy={busy}
          error={error}
          onRenew={() => renew('RENEW_POPUP')}
          onClose={closePopup}
        />
      ) : null}
      <RenewalOfferDialog {...checkout.offerProps} />
      <SubscriptionPixPayModal
        open={payOpen}
        invoiceId={payment?.invoiceId}
        amount={payment?.amount}
        texts={paymentTexts(payment?.late, renewedUntil)}
        onConfirmed={refresh}
        onClose={finishPayment}
        onPaid={() => {
          dismissRenewed();
          setPayOpen(false);
        }}
      />
    </>
  );
}
