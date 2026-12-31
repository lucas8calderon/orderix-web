import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import { formatPrice } from '../../config/pricingTiers';
import { PATHS } from '../../services/accessControl';
import { trackGenerateLead } from '../../analytics/analyticsService';
import CommercialField from '../../commons/commercial/CommercialField';
import {
  attemptKey,
  captureSubscriptionLead,
  maskWhatsApp,
  validateName,
  validateWhatsApp,
} from '../../services/subscriptionLead';
import '../../commons/commercial/commercial.css';
import './SubscriptionCaptureModal.css';

/** Registra o contato no CRM antes do pagamento. O plano já vem escolhido e pode ser trocado em /contratar. */
export default function SubscriptionCaptureModal({ plan, open, onClose, onReady, source = 'homepage_modal' }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const nameRef = useRef(null);
  const phoneRef = useRef(null);
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [errors, setErrors] = useState({});
  const [requestError, setRequestError] = useState('');
  const [pending, setPending] = useState(false);
  const latest = useRef({});
  latest.current = { onClose, pending };

  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    nameRef.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape' && !latest.current.pending) latest.current.onClose();
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const items = [...dialogRef.current.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled)')];
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, [open]);

  if (!open || !plan) return null;

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const next = { name: validateName(name), whatsapp: validateWhatsApp(whatsapp) };
    setErrors(next);
    setRequestError('');
    if (next.name || next.whatsapp) {
      (next.name ? nameRef : phoneRef).current?.focus();
      return;
    }
    setPending(true);
    try {
      const lead = await captureSubscriptionLead({
        name,
        whatsapp,
        planCode: plan.code,
        marketingOptIn: false,
        source,
        idempotencyKey: attemptKey(source === 'homepage_modal' ? `home:${plan.code}` : `${source}:${plan.code}`),
      });
      if (lead.created) trackGenerateLead('subscription_modal', plan.code);
      onReady(lead);
    } catch (failure) {
      setRequestError(failure?.response?.data?.message
        || 'Não foi possível registrar seus dados. Eles continuam nesta tela; tente de novo.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div
      className="wc lead-modal__backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !pending) onClose();
      }}
    >
      <div className="lead-modal" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={dialogRef}>
        <div className="lead-modal__head">
          <h2 id={titleId}>Com quem falamos sobre a contratação?</h2>
          <button className="lead-modal__close" type="button" aria-label="Fechar" onClick={onClose} disabled={pending}>
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <p>Na próxima tela você informa os dados da loja e escolhe como pagar.</p>
        </div>
        <div className="lead-modal__plan">
          <p className="wc-leader"><span>Plano {plan.name}</span><span>{formatPrice(plan.monthlyPrice)}/mês</span></p>
          <p className="wc-note">{plan.label} de faturamento mensal</p>
        </div>
        <form onSubmit={submit} noValidate>
          <CommercialField
            id="lead-name"
            inputRef={nameRef}
            label="Nome completo"
            value={name}
            error={errors.name}
            autoComplete="name"
            required
            onChange={(event) => { setName(event.target.value); setErrors((current) => ({ ...current, name: '' })); }}
          />
          <CommercialField
            id="lead-whatsapp"
            inputRef={phoneRef}
            label="WhatsApp"
            hint="Usado para ajudar você durante a contratação."
            type="tel"
            value={whatsapp}
            error={errors.whatsapp}
            autoComplete="tel-national"
            placeholder="(00) 00000-0000"
            required
            onChange={(event) => { setWhatsapp(maskWhatsApp(event.target.value)); setErrors((current) => ({ ...current, whatsapp: '' })); }}
          />
          {requestError ? <p className="wc-field-error" role="alert">{requestError}</p> : null}
          <button className="wc-button wc-button--block" type="submit" disabled={pending} aria-busy={pending}>
            {pending ? 'Registrando' : 'Continuar a contratação'}
            {!pending ? <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /> : null}
          </button>
          <p className="wc-note">
            Veja como cuidamos dos seus dados na{' '}
            <Link className="wc-link" to={PATHS.PRIVACY} target="_blank" rel="noreferrer">Política de Privacidade</Link>.
          </p>
        </form>
      </div>
    </div>
  );
}
