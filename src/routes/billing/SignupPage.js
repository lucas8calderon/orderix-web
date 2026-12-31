import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { formatPrice, getPlanTier, getSignupPlanOptions, TEST_PLAN } from '../../config/pricingTiers';
import { loadCommercialPlans } from '../../services/commercialPlans';
import { capturePartnerRef, getStoredPartnerRef, normalizePartnerRef } from '../../services/partnerReferral';
import { PATHS } from '../../services/accessControl';
import { getOfferedAddons, WEPER_CONNECT } from '../../services/addonService';
import { trackMetaEvent } from '../../services/metaPixel';
import { CONSENT_EVENT } from '../../analytics/analyticsConsent';
import { EVENTS } from '../../analytics/analyticsEvents';
import { trackCheckoutEvent, trackGenerateLead, trackPlanSelected } from '../../analytics/analyticsService';
import { attemptKey, captureSubscriptionLead, maskWhatsApp, readLeadSession } from '../../services/subscriptionLead';
import { trackBeginCheckout, trackConfirmedPurchase } from '../../analytics/conversionTracking';
import { createMercadoPagoCardToken, fetchSignupGateway } from '../../services/mercadoPagoSdk';
import CommercialField from '../../commons/commercial/CommercialField';
import PlanPicker from '../../commons/commercial/PlanPicker';
import PlanTicket from '../../commons/commercial/PlanTicket';
import { openWhatsApp } from '../home/landingAssets';
import WeperMark from '../home/components/WeperMark';
import { backToSalesUrl } from '../sales/salesUrl';
import SignupConfirmation from './SignupConfirmation';
import {
  FIELD_LABELS, maskCardNumber, maskCep, maskDocument, maskExpiry, onlyDigits, splitExpiry, validateSignup,
} from './signupFields';
import '../home/styles/Rebrand.css';
import '../../commons/commercial/commercial.css';
import './SignupPage.css';
import { copyText } from '../../commons/clipboard';

export const SIGNUP_PIX_POLL_MS = 5000;
const SIGNUP_RESULT_STORAGE_KEY = 'weper.signupResult';

function isStagingHost() {
  if (typeof window === 'undefined') return false;
  return String(window.location.hostname || '').toLowerCase().includes('staging');
}

/** Só fatura pública Asaas (/i/…). Evita cair no login do portal Asaas. */
export function isPublicAsaasInvoiceUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (!host.endsWith('asaas.com')) return false;
    return parsed.pathname.includes('/i/');
  } catch {
    return false;
  }
}

/** Aceita data URL ou base64 puro do Asaas (encodedImage). */
export function pixQrImageSrc(encodedImage) {
  if (encodedImage == null) return '';
  const value = String(encodedImage).trim();
  if (!value) return '';
  if (value.startsWith('data:image/')) return value;
  if (/^https?:\/\//i.test(value)) return '';
  if (/^data:/i.test(value)) return '';
  return `data:image/png;base64,${value}`;
}

export function normalizeSignupPix(data) {
  if (!data || typeof data !== 'object') {
    return { pixPayload: '', pixEncodedImage: '', invoiceUrl: '' };
  }
  const pixPayload = String(data.pixPayload || data.pixCopyPaste || data.payload || '').trim();
  const pixEncodedImage = String(data.pixEncodedImage || data.encodedImage || '').trim();
  const invoiceUrl = String(data.invoiceUrl || '').trim();
  return { pixPayload, pixEncodedImage, invoiceUrl };
}

function readStoredSignupResult() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SIGNUP_RESULT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.signupId) return null;
    return parsed;
  } catch {
    return null;
  }
}

function persistSignupResult(value) {
  if (typeof window === 'undefined') return;
  try {
    if (!value) {
      window.sessionStorage.removeItem(SIGNUP_RESULT_STORAGE_KEY);
      return;
    }
    window.sessionStorage.setItem(SIGNUP_RESULT_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // sessionStorage indisponível: segue só em memória.
  }
}

const EMPTY = {
  storeName: '',
  name: '',
  document: '',
  email: '',
  phone: '',
  postalCode: '',
  addressNumber: '',
  holderName: '',
  number: '',
  expiry: '',
  ccv: '',
};

const SUPPORT_TEXT = 'Olá! Estou contratando a Weper e preciso de ajuda.';

function SupportLink({ children = 'Falar com a equipe no WhatsApp' }) {
  return <button type="button" className="wc-link" onClick={() => openWhatsApp(SUPPORT_TEXT)}>{children}</button>;
}

function PaymentOption({ value, selected, onSelect, label, description, disabled = false }) {
  return (
    <label className={`wc-plan${selected ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}`}>
      <input
        type="radio"
        name="billing"
        value={value}
        checked={selected}
        disabled={disabled}
        onChange={() => onSelect(value)}
        aria-label={label}
        aria-describedby={`pay-${value}`}
      />
      <span className="wc-plan-body">
        <strong className="co-pay-name">{label}</strong>
        <span className="wc-plan-meta" id={`pay-${value}`}>{description}</span>
      </span>
    </label>
  );
}

export default function SignupPage() {
  const [params] = useSearchParams();
  useEffect(() => {
    const search = params.toString() ? `?${params.toString()}` : window.location.search;
    const captured = capturePartnerRef(search);
    if (!referralEdited.current && captured) setReferralCodeInput(captured);
  }, [params]);

  const requestedPlan = params.get('plan');
  const includeTestPlan = requestedPlan === TEST_PLAN.code || isStagingHost();

  const [catalogTick, setCatalogTick] = useState(0);
  useEffect(() => {
    let active = true;
    loadCommercialPlans().then((plans) => {
      if (active && plans) setCatalogTick((value) => value + 1);
    });
    return () => {
      active = false;
    };
  }, []);

  const signupPlans = useMemo(
    () => getSignupPlanOptions({ includeTest: includeTestPlan }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- o catálogo é um módulo; o tick avisa que ele mudou.
    [includeTestPlan, catalogTick],
  );

  const [planCode, setPlanCode] = useState(() => (getPlanTier(requestedPlan) ? requestedPlan : ''));
  // Quem chega com o plano escolhido vê só a comanda; "Trocar plano" abre a lista.
  const [pickerOpen, setPickerOpen] = useState(() => !getPlanTier(requestedPlan));
  // Cartão vem selecionado (cobrança automática); Pix continua disponível, pago mês a mês.
  const [billingType, setBillingType] = useState('CREDIT_CARD');
  const [form, setForm] = useState(EMPTY);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(() => (
    requestedPlan && !getPlanTier(requestedPlan)
      ? 'Esse plano não está disponível. Escolha outra faixa de faturamento.'
      : ''
  ));
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(() => readStoredSignupResult());
  const [copyState, setCopyState] = useState('');
  const [paymentConfirmed, setPaymentConfirmed] = useState(() => Boolean(readStoredSignupResult()?.paid));
  const [qrImageFailed, setQrImageFailed] = useState(false);
  const [referralCodeInput, setReferralCodeInput] = useState(
    () => normalizePartnerRef(params.get('ref')) || getStoredPartnerRef() || '',
  );
  const [referralOpen, setReferralOpen] = useState(() => Boolean(referralCodeInput));
  const referralEdited = useRef(false);
  const pollRef = useRef(null);
  const submitting = useRef(false);
  const resultHeading = useRef(null);
  const justSubmitted = useRef(false);
  const [consentEpoch, setConsentEpoch] = useState(0);
  const [checkoutGateway, setCheckoutGateway] = useState(null);
  const [pixError, setPixError] = useState(false);

  useEffect(() => {
    const title = document.title;
    document.title = 'Contratar a Weper';
    // Vindo da seção de planos, a rolagem da home continuaria aqui.
    document.documentElement.scrollTo?.({ top: 0, behavior: 'instant' });
    return () => { document.title = title; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchSignupGateway().then((value) => {
      if (!cancelled) setCheckoutGateway(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Módulo opcional: só aparece quando está à venda e começa sempre desmarcado.
  const [connectOffer, setConnectOffer] = useState(null);
  const [withConnect, setWithConnect] = useState(() => params.get('connect') === '1');
  useEffect(() => {
    let active = true;
    getOfferedAddons().then((addons) => {
      if (active) setConnectOffer(addons.find((item) => item.code === WEPER_CONNECT) || null);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const mercadoPago = checkoutGateway?.gateway === 'MERCADO_PAGO';
  // Pix mensal do Mercado Pago só fica disponível com a conta da Weper conectada.
  const pixUnavailable = mercadoPago && checkoutGateway?.pixAvailable === false;

  useEffect(() => {
    if (pixUnavailable) setBillingType('CREDIT_CARD');
  }, [pixUnavailable]);

  useEffect(() => {
    const stored = readLeadSession();
    const token = params.get('lead');
    if (!stored || !token || stored.token !== token) return;
    setForm((current) => ({
      ...current,
      name: current.name || stored.name || '',
      phone: current.phone || stored.whatsapp || '',
    }));
  }, [params]);

  // Depois de enviado, vale o plano que o servidor gravou na contratação.
  const plan = getPlanTier(result?.plan) || getPlanTier(planCode);
  const planSelected = Boolean(plan) && signupPlans.some((tier) => tier.code === planCode);
  const isTestPlan = plan?.code === TEST_PLAN.code;
  const card = billingType === 'CREDIT_CARD';
  const pixFields = normalizeSignupPix(result);
  const pixQrSrc = pixQrImageSrc(pixFields.pixEncodedImage);
  const showGeneratedQr = Boolean(pixFields.pixPayload) && (!pixQrSrc || qrImageFailed);
  const showPixBox = Boolean(pixFields.pixPayload) || Boolean(pixQrSrc && !qrImageFailed);
  const showPublicInvoice = Boolean(pixFields.invoiceUrl)
    && !pixFields.pixPayload
    && !pixQrSrc
    && isPublicAsaasInvoiceUrl(pixFields.invoiceUrl);
  // Depois do envio, vale o total devolvido pelo servidor; o módulo aparece separado do plano.
  const connectPrice = result ? Number(result.connectPrice) || 0
    : (withConnect && connectOffer ? Number(connectOffer.monthlyPrice) : 0);
  const totalPrice = Number(result?.price) || (plan ? plan.monthlyPrice + connectPrice : 0);
  const ticketPlan = plan ? { ...plan, monthlyPrice: result?.price ? totalPrice - connectPrice : plan.monthlyPrice } : null;
  const ticketCard = result ? result.billingType === 'CREDIT_CARD' : card;
  const price = ticketPlan ? formatPrice(totalPrice) : '';

  useEffect(() => {
    setQrImageFailed(false);
  }, [pixFields.pixEncodedImage]);

  useEffect(() => {
    persistSignupResult(result ? { ...result, paid: paymentConfirmed } : null);
  }, [result, paymentConfirmed]);

  useEffect(() => {
    const refresh = () => setConsentEpoch((current) => current + 1);
    window.addEventListener(CONSENT_EVENT, refresh);
    return () => window.removeEventListener(CONSENT_EVENT, refresh);
  }, []);

  useEffect(() => {
    if (!paymentConfirmed || !result?.signupId) return;
    trackConfirmedPurchase({
      paid: true,
      signupId: result.signupId,
      planCode: plan?.code,
      isRenewal: false,
    });
  }, [paymentConfirmed, result?.signupId, plan, consentEpoch]);

  useEffect(() => {
    // Anúncios: conta a assinatura uma vez por contratação (o pagamento confirmado pode reaparecer ao recarregar).
    if (!paymentConfirmed || !result?.signupId || isTestPlan) return;
    const key = `weper.pixelSubscribe.${result.signupId}`;
    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, '1');
    } catch {
      return;
    }
    const conversion = plan ? { value: plan.monthlyPrice, currency: 'BRL', content_name: plan.code } : {};
    trackMetaEvent('Subscribe', conversion);
    trackMetaEvent('Purchase', conversion, undefined, undefined, `signup-${result.signupId}`);
  }, [paymentConfirmed, result?.signupId, isTestPlan, plan]);

  useEffect(() => {
    // Depois do pagamento, continua consultando só enquanto o convite ainda está sendo preparado.
    const waitingInvite = paymentConfirmed && (!result?.inviteStatus || result.inviteStatus === 'PENDING');
    if (!result?.signupId || (paymentConfirmed && !waitingInvite)) return undefined;

    let cancelled = false;

    async function pollStatus() {
      try {
        const response = await axios.get(`/api/public/billing/signup/${result.signupId}/status`);
        if (cancelled) return;
        const statusPix = normalizeSignupPix(response.data);
        setResult((current) => {
          if (!current) return current;
          const next = { ...current };
          if (response.data?.storeActive != null) {
            next.storeActive = Boolean(response.data.storeActive);
          }
          if (response.data?.inviteStatus) {
            next.inviteStatus = response.data.inviteStatus;
          }
          if (response.data?.maskedEmail) {
            next.maskedEmail = response.data.maskedEmail;
          }
          if (statusPix.pixPayload && !normalizeSignupPix(current).pixPayload) {
            next.pixPayload = statusPix.pixPayload;
          }
          if (statusPix.pixEncodedImage && !normalizeSignupPix(current).pixEncodedImage) {
            next.pixEncodedImage = statusPix.pixEncodedImage;
          }
          if (statusPix.invoiceUrl && !normalizeSignupPix(current).invoiceUrl) {
            next.invoiceUrl = statusPix.invoiceUrl;
          }
          return next;
        });
        if (response.data?.paid) {
          setPaymentConfirmed(true);
        }
      } catch {
        // Mantém a tela de Pix; webhook/reconciliação continua no servidor.
      }
    }

    pollStatus();
    pollRef.current = window.setInterval(pollStatus, SIGNUP_PIX_POLL_MS);
    return () => {
      cancelled = true;
      if (pollRef.current) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [result?.signupId, paymentConfirmed, result?.inviteStatus]);

  useEffect(() => {
    if (result) return;
    trackCheckoutEvent(EVENTS.CHECKOUT_STARTED, { planCode }, 'checkout_started');
  }, [result, planCode, consentEpoch]);

  // O formulário some ao enviar: leva a leitura para o novo título, em vez de deixar o foco perdido.
  useEffect(() => {
    if (!justSubmitted.current && !paymentConfirmed) return;
    justSubmitted.current = false;
    resultHeading.current?.focus();
  }, [result?.signupId, paymentConfirmed]);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => (current[field] ? { ...current, [field]: '' } : current));
  }

  /** Só avisa ao sair de um campo que já tem conteúdo; campo vazio espera o envio. */
  function checkField(field) {
    if (!form[field]) return;
    const message = validateSignup(form, { planSelected, card })[field] || '';
    setFieldErrors((current) => ({ ...current, [field]: message }));
  }

  function fieldProps(field, mask = (value) => value) {
    return {
      id: field,
      value: form[field],
      error: fieldErrors[field],
      onChange: (event) => update(field, mask(event.target.value)),
      onBlur: () => checkField(field),
    };
  }

  function selectPlan(code) {
    setPlanCode(code);
    setError('');
    setFieldErrors((current) => ({ ...current, plan: '' }));
    if (code) trackPlanSelected(code, 'signup_form');
  }

  function openPicker() {
    setPickerOpen(true);
    window.setTimeout(() => document.querySelector('input[name="plan"]:checked')?.focus(), 0);
  }

  function selectBilling(next) {
    setBillingType(next);
    setPixError(false);
    setError('');
    trackCheckoutEvent(EVENTS.PAYMENT_METHOD_SELECTED, { planCode, paymentMethod: next });
  }

  function focusFirst(field) {
    const node = field === 'plan' ? document.querySelector('input[name="plan"]') : document.getElementById(field);
    node?.focus();
  }

  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    setError('');
    setPixError(false);
    const errors = validateSignup(form, { planSelected, card });
    const invalid = Object.keys(errors);
    setFieldErrors(errors);
    if (invalid.length) {
      setError(invalid.length === 1
        ? errors[invalid[0]]
        : `Revise ${invalid.length} campos: ${invalid.map((field) => FIELD_LABELS[field]).join(', ')}.`);
      trackCheckoutEvent(EVENTS.CHECKOUT_VALIDATION_FAILED, { planCode, errorFields: invalid.join(',') });
      focusFirst(invalid[0]);
      return;
    }
    if (mercadoPago && card && !checkoutGateway.available) {
      setError(checkoutGateway.message || 'A contratação com cartão está temporariamente indisponível.');
      trackCheckoutEvent(EVENTS.PAYMENT_FAILED, { planCode, paymentMethod: billingType, errorStage: 'gateway_unavailable' });
      return;
    }
    const expiry = splitExpiry(form.expiry);
    const holderName = form.holderName.trim() || form.name.trim();
    const payload = {
      planCode,
      billingType,
      storeName: form.storeName.trim().replace(/\s+/g, ' '),
      name: form.name.trim(),
      document: form.document.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      postalCode: card ? form.postalCode.trim() : undefined,
      addressNumber: card ? form.addressNumber.trim() : undefined,
      partnerReferralCode: referralCodeInput.trim() || undefined,
      addons: withConnect && connectOffer ? [connectOffer.code] : undefined,
      card: card && !mercadoPago
        ? {
            holderName,
            number: onlyDigits(form.number),
            ...expiry,
            ccv: form.ccv.trim(),
            email: form.email.trim(),
            cpfCnpj: form.document.trim(),
            postalCode: form.postalCode.trim(),
            addressNumber: form.addressNumber.trim(),
            phone: form.phone.trim(),
          }
        : undefined,
    };
    submitting.current = true;
    setPending(true);
    trackCheckoutEvent(EVENTS.PAYMENT_ATTEMPTED, { planCode, paymentMethod: billingType });
    let stage = 'card_token';
    try {
      if (mercadoPago && card) {
        payload.creditCardToken = await createMercadoPagoCardToken(checkoutGateway.mercadoPagoPublicKey, {
          holderName,
          number: form.number,
          ...expiry,
          ccv: form.ccv,
          document: form.document,
        });
      }
      stage = 'signup_api';
      const stored = readLeadSession();
      const sameAttempt = stored && stored.planCode === planCode && stored.idempotencyKey;
      const lead = await captureSubscriptionLead({
        name: form.name,
        whatsapp: form.phone,
        planCode,
        marketingOptIn: false,
        source: params.get('lead') ? (stored?.source || 'homepage_modal') : 'signup_page',
        idempotencyKey: sameAttempt ? stored.idempotencyKey : attemptKey(`signup:${planCode}`),
      });
      if (lead.created && !isTestPlan) trackGenerateLead('signup_page', planCode);
      payload.leadToken = lead.token;
      const response = await axios.post('/api/public/billing/signup', payload);
      setPaymentConfirmed(false);
      const pix = normalizeSignupPix(response.data);
      justSubmitted.current = true;
      setResult({
        ...response.data,
        connectPrice,
        pixPayload: pix.pixPayload || response.data?.pixPayload || '',
        pixEncodedImage: pix.pixEncodedImage || response.data?.pixEncodedImage || '',
        invoiceUrl: pix.invoiceUrl || response.data?.invoiceUrl || '',
      });
      setForm((current) => ({ ...current, number: '', expiry: '', ccv: '' }));
      if (!isTestPlan) {
        trackMetaEvent('InitiateCheckout', { value: plan.monthlyPrice, currency: 'BRL', content_name: plan.code });
        trackBeginCheckout({ signupId: response.data?.signupId, planCode });
      }
    } catch (requestError) {
      trackCheckoutEvent(EVENTS.PAYMENT_FAILED, { planCode, paymentMethod: billingType, errorStage: stage });
      const apiMessage = String(requestError?.response?.data?.message || '').trim();
      if (stage === 'card_token') {
        setError('Não foi possível validar o cartão. Confira número, validade, CVV e CPF ou CNPJ.');
      } else if (!card && mercadoPago) {
        // Mantém o formulário e mostra a causa quando a API já devolveu texto seguro (ex.: rate limit).
        setPixError(true);
        setError(apiMessage);
      } else {
        setError(apiMessage || 'Não foi possível iniciar a contratação. Seus dados continuam aqui; tente de novo.');
      }
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  async function copyPix() {
    if (await copyText(pixFields.pixPayload)) {
      setCopyState('done');
      window.setTimeout(() => setCopyState(''), 4000);
    } else {
      setCopyState('failed');
    }
  }

  let submitLabel = card ? 'Assinar com cartão' : 'Gerar Pix';
  if (planSelected) submitLabel = card ? `Assinar por ${price}/mês` : `Gerar Pix de ${price}`;

  return (
    <div className="wp-site wc co">
      <header className="co-header">
        <div className="co-header-inner">
          <Link to="/" className="co-brand" aria-label="Weper, voltar ao site"><WeperMark size={32} /></Link>
          <Link to={params.get('de') === 'vendas' ? backToSalesUrl(params) : '/#plans'} className="co-back">
            <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
            Voltar aos planos
          </Link>
        </div>
      </header>

      <main className={`co-main${ticketPlan ? '' : ' co-main--no-ticket'}`}>
        <div className="co-flow">
          {paymentConfirmed && result ? (
            <SignupConfirmation inviteStatus={result.inviteStatus} maskedEmail={result.maskedEmail} headingRef={resultHeading} />
          ) : null}

          {result && !paymentConfirmed && result.billingType === 'CREDIT_CARD' ? (
            <section className="co-result" role="status" data-testid="signup-card-processing">
              <h1 className="wc-title" ref={resultHeading} tabIndex={-1}>Confirmando seu pagamento</h1>
              <p className="wc-lead">
                Estamos aguardando a resposta do cartão, o que costuma levar poucos minutos. Mantenha esta página aberta.
              </p>
              <p className="wc-note">Está demorando? <SupportLink /></p>
            </section>
          ) : null}

          {result && !paymentConfirmed && result.billingType !== 'CREDIT_CARD' ? (
            <section className="co-result">
              <h1 className="wc-title" ref={resultHeading} tabIndex={-1}>Pague com Pix para ativar</h1>
              <p className="wc-lead">
                Leia o QR Code ou copie o código e pague no aplicativo do seu banco. Esta página avisa quando o pagamento for confirmado.
              </p>
              {showPixBox ? (
                <div className="co-pix">
                  <div className="co-pix-qr">
                    {pixQrSrc && !qrImageFailed ? (
                      <img src={pixQrSrc} alt="QR Code do Pix" width={200} height={200} onError={() => setQrImageFailed(true)} />
                    ) : null}
                    {showGeneratedQr ? (
                      <QRCodeSVG value={pixFields.pixPayload} size={200} level="M" includeMargin title="QR Code do Pix" />
                    ) : null}
                  </div>
                  {pixFields.pixPayload ? (
                    <div className="co-pix-copy">
                      <p className="co-pix-label">Pix copia e cola</p>
                      <p className="co-pix-code" data-testid="pix-payload">{pixFields.pixPayload}</p>
                      <button type="button" className="wc-button wc-button--block" onClick={copyPix}>
                        {copyState === 'done' ? 'Código copiado' : 'Copiar código Pix'}
                      </button>
                      <p className="wc-note" role="status">
                        {copyState === 'done' ? 'Cole no aplicativo do seu banco, na opção Pix copia e cola.' : ''}
                        {copyState === 'failed' ? 'O navegador não deixou copiar. Selecione o código acima e copie manualmente.' : ''}
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="co-notice" role="status" data-testid="pix-missing">
                  Ainda não recebemos o código Pix. Ele aparece aqui em alguns segundos.
                </p>
              )}
              {showPublicInvoice ? (
                <p>
                  <a className="wc-link" href={pixFields.invoiceUrl} target="_blank" rel="noreferrer">Abrir fatura pública</a>
                </p>
              ) : null}
              <p className="co-waiting" data-testid="signup-waiting">
                Aguardando o pagamento do Pix. A loja é ativada depois da confirmação.
              </p>
              <p className="wc-note">Já pagou e nada mudou? <SupportLink /></p>
            </section>
          ) : null}

          {!result ? (
            <>
              <div className="co-intro">
                <h1 className="wc-title">Contrate a Weper para o seu estabelecimento</h1>
                <p className="wc-lead">Preencha os dados e escolha como pagar. Com o pagamento confirmado, o acesso chega no seu e-mail.</p>
              </div>
              {isTestPlan ? (
                <p className="co-notice" role="status">Plano de homologação Mercado Pago (R$ 5,00). Não é oferta comercial.</p>
              ) : null}

              <form
                className="co-form"
                onSubmit={submit}
                onChange={() => trackCheckoutEvent(EVENTS.CHECKOUT_FORM_STARTED, { planCode }, 'checkout_form_started')}
                data-clarity-mask="true"
                noValidate
              >
                {pickerOpen || !planSelected ? (
                  <PlanPicker
                    plans={signupPlans}
                    value={planCode}
                    onChange={(next) => selectPlan(next.code)}
                    name="plan"
                    disabled={pending}
                    error={fieldErrors.plan}
                  />
                ) : null}

                <fieldset className="co-group">
                  <legend>Estabelecimento</legend>
                  <CommercialField
                    {...fieldProps('storeName')}
                    label="Nome do estabelecimento"
                    hint="Aparece na sua loja, no cardápio e no delivery."
                    autoComplete="organization"
                    maxLength={120}
                    required
                  />
                </fieldset>

                <fieldset className="co-group">
                  <legend>Responsável pela assinatura</legend>
                  <CommercialField {...fieldProps('name')} label="Nome completo" autoComplete="name" required />
                  <div className="co-row">
                    <CommercialField
                      {...fieldProps('phone', maskWhatsApp)}
                      label="WhatsApp"
                      type="tel"
                      autoComplete="tel-national"
                      placeholder="(00) 00000-0000"
                      required
                    />
                    <CommercialField
                      {...fieldProps('document', maskDocument)}
                      label="CPF ou CNPJ"
                      inputMode="numeric"
                      autoComplete="off"
                      required
                    />
                  </div>
                  <CommercialField
                    {...fieldProps('email')}
                    label="E-mail"
                    hint="O convite de acesso é enviado para este endereço."
                    type="email"
                    autoComplete="email"
                    required
                  />
                  {referralOpen ? (
                    <CommercialField
                      id="partnerReferralCode"
                      label="Código de indicação"
                      hint="Opcional."
                      value={referralCodeInput}
                      onChange={(event) => {
                        referralEdited.current = true;
                        setReferralCodeInput(event.target.value.toUpperCase().replace(/\s+/g, ''));
                      }}
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      maxLength={16}
                    />
                  ) : (
                    <p className="wc-note">
                      <button type="button" className="wc-link" onClick={() => setReferralOpen(true)}>Tenho um código de indicação</button>
                    </p>
                  )}
                </fieldset>

                {connectOffer ? (
                  <fieldset className="co-group">
                    <legend>Módulo adicional (opcional)</legend>
                    <div className="wc-plans-list">
                      <label className={`wc-plan${withConnect ? ' is-selected' : ''}`}>
                        <input
                          type="checkbox"
                          checked={withConnect}
                          disabled={pending}
                          onChange={(event) => setWithConnect(event.target.checked)}
                          aria-label="Incluir Weper Connect"
                          aria-describedby="connect-description"
                        />
                        <span className="wc-plan-body">
                          <span className="wc-leader">
                            <span>Weper Connect</span>
                            <span>{formatPrice(connectOffer.monthlyPrice)}<small>/mês</small></span>
                          </span>
                          <span className="wc-plan-meta" id="connect-description">
                            Mensagens automáticas e promoções pelo WhatsApp e integração com iFood, 99Food e Keeta em um só sistema.
                            Cada aplicativo entra em funcionamento conforme a liberação da própria plataforma.
                          </span>
                        </span>
                      </label>
                    </div>
                    <p className="wc-note">Você pode cancelar só o módulo quando quiser e manter a assinatura.</p>
                  </fieldset>
                ) : null}

                <fieldset className="co-group">
                  <legend>Pagamento</legend>
                  <div className="wc-plans-list">
                    <PaymentOption
                      value="CREDIT_CARD"
                      label="Cartão de crédito"
                      description="Recomendado. A renovação é automática todo mês."
                      selected={card}
                      onSelect={selectBilling}
                    />
                    <PaymentOption
                      value="PIX"
                      label="Pix"
                      description={pixUnavailable
                        ? 'Indisponível no momento. Use o cartão de crédito.'
                        : 'Você recebe uma cobrança nova a cada mês e paga manualmente.'}
                      selected={!card}
                      onSelect={selectBilling}
                      disabled={pixUnavailable}
                    />
                  </div>

                  {card ? (
                    <>
                      <CommercialField
                        {...fieldProps('number', maskCardNumber)}
                        label="Número do cartão"
                        inputMode="numeric"
                        autoComplete="cc-number"
                        required
                      />
                      <div className="co-row co-row--keep">
                        <CommercialField
                          {...fieldProps('expiry', maskExpiry)}
                          label="Validade"
                          inputMode="numeric"
                          autoComplete="cc-exp"
                          placeholder="MM/AA"
                          required
                        />
                        <CommercialField
                          {...fieldProps('ccv', (value) => onlyDigits(value).slice(0, 4))}
                          label="CVV"
                          inputMode="numeric"
                          autoComplete="cc-csc"
                          required
                        />
                      </div>
                      <CommercialField
                        {...fieldProps('holderName')}
                        label="Nome impresso no cartão"
                        hint="Se ficar em branco, usamos o nome do responsável."
                        autoComplete="cc-name"
                      />
                      <div className="co-row co-row--keep">
                        <CommercialField
                          {...fieldProps('postalCode', maskCep)}
                          label="CEP"
                          inputMode="numeric"
                          autoComplete="postal-code"
                          required
                        />
                        <CommercialField
                          {...fieldProps('addressNumber')}
                          label="Número do endereço"
                          autoComplete="off"
                          required
                        />
                      </div>
                    </>
                  ) : null}
                  <p className="wc-note" data-testid="pay-security">
                    {mercadoPago ? 'Pagamento processado pelo Mercado Pago. ' : ''}
                    {mercadoPago && card ? 'Os dados do cartão vão direto para ele e não passam pela Weper.' : ''}
                    {!mercadoPago && card ? 'Os dados do cartão são usados só para processar a assinatura e não ficam salvos nesta tela.' : ''}
                  </p>
                </fieldset>

                <div className="co-finish">
                  {planSelected ? (
                    <div className="co-total">
                      <p className="wc-leader"><span>Total hoje</span><strong>{price}</strong></p>
                      <p className="wc-note" data-testid="pay-note">
                        {card
                          ? `Depois, ${price} por mês, cobrados automaticamente neste cartão até você cancelar a renovação.`
                          : `Depois, uma cobrança Pix de ${price} por mês, que você paga manualmente.`}
                      </p>
                    </div>
                  ) : null}

                  {error && !(pixError && !card) ? <p className="co-alert" role="alert">{error}</p> : null}

                  {pixError && !card ? (
                    <div className="co-alert" role="alert" data-testid="pix-error">
                      <strong>Não conseguimos gerar seu Pix.</strong>
                      <span>{error || 'Tente novamente em alguns instantes ou escolha cartão de crédito.'}</span>
                      <div className="co-alert-actions">
                        <button type="submit" className="wc-button" disabled={pending}>Tentar novamente</button>
                        <button type="button" className="wc-button wc-button--quiet" onClick={() => selectBilling('CREDIT_CARD')}>
                          Usar cartão de crédito
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button className="wc-button wc-button--block" type="submit" disabled={pending} aria-busy={pending}>
                      {pending ? 'Processando' : submitLabel}
                      {!pending ? <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /> : null}
                    </button>
                  )}

                  <p className="wc-note">
                    Ao continuar, você concorda com os{' '}
                    <Link className="wc-link" to={PATHS.TERMS} target="_blank">Termos de Uso</Link>
                    {' '}e a{' '}
                    <Link className="wc-link" to={PATHS.PRIVACY} target="_blank">Política de Privacidade</Link>.
                  </p>
                </div>
              </form>
            </>
          ) : null}
        </div>

        {ticketPlan ? (
          <aside className="co-aside" aria-label="Resumo da contratação">
            <PlanTicket
              titleAs="h2"
              className="co-ticket"
              plan={ticketPlan}
              aside={!result && !pickerOpen ? (
                <button type="button" className="wc-link co-change" onClick={openPicker}>Trocar plano</button>
              ) : null}
              lines={[
                ...(connectPrice ? [['Weper Connect', `+ ${formatPrice(connectPrice)}`]] : []),
                [paymentConfirmed ? 'Total pago' : 'Total hoje', price],
                ['Próximos meses', `${price} ${ticketCard ? 'no cartão' : 'por Pix'}`],
                ['Recursos', 'Todos incluídos'],
                ['Comissão por pedido', 'Nenhuma'],
              ]}
            />
            {!paymentConfirmed ? (
              <div className="co-info">
                <h2>O que acontece depois</h2>
                <p>A confirmação do pagamento libera a loja e envia o convite de acesso por e-mail. A nossa equipe ajuda a montar o cardápio.</p>
                <p>Você cancela a renovação no painel da loja. O acesso continua até o fim do período pago.</p>
                <p><SupportLink>Tirar uma dúvida no WhatsApp</SupportLink></p>
              </div>
            ) : null}
          </aside>
        ) : null}
      </main>
    </div>
  );
}
