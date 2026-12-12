import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  Check,
  ClipboardList,
  CreditCard,
  Gauge,
  Info,
  LayoutDashboard,
  Lock,
  Percent,
  QrCode,
  ShieldCheck,
  Smartphone,
  Store,
  TabletSmartphone,
  UtensilsCrossed,
  WalletCards,
  X,
} from 'lucide-react';
import { formatPrice, getPlanTier, getSignupPlanOptions, TEST_PLAN } from '../../config/pricingTiers';
import { loadCommercialPlans } from '../../services/commercialPlans';
import { capturePartnerRef, getStoredPartnerRef, normalizePartnerRef } from '../../services/partnerReferral';
import { PATHS } from '../../services/accessControl';
import { trackMetaEvent } from '../../services/metaPixel';
import { CONSENT_EVENT } from '../../analytics/analyticsConsent';
import { trackGenerateLead, trackPlanSelected } from '../../analytics/analyticsService';
import {
  attemptKey,
  captureSubscriptionLead,
  maskWhatsApp,
  readLeadSession,
  validateName,
  validateWhatsApp,
} from '../../services/subscriptionLead';
import { trackBeginCheckout, trackConfirmedPurchase } from '../../analytics/conversionTracking';
import { createMercadoPagoCardToken, fetchSignupGateway } from '../../services/mercadoPagoSdk';
import WeperMark from '../home/components/WeperMark';
import SignupConfirmation from './SignupConfirmation';
import ecosystemDevicesWebp from '../../assets/images/landing/ecosystem-devices.webp';
import ecosystemDevicesJpg from '../../assets/images/landing/ecosystem-devices.jpg';
import '../home/styles/Rebrand.css';
import './SignupPage.css';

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
  person: 'FISICA',
  name: '',
  document: '',
  email: '',
  phone: '',
  postalCode: '',
  addressNumber: '',
  holderName: '',
  number: '',
  expiryMonth: '',
  expiryYear: '',
  ccv: '',
};

const FEATURES = [
  {
    title: 'Delivery próprio',
    description: 'Receba pedidos diretamente dos seus clientes, sem comissões por venda cobradas pela Weper.',
    Icon: Bike,
  },
  {
    title: 'Cardápio Digital',
    description: 'Apresente seus produtos com a identidade da sua marca.',
    Icon: TabletSmartphone,
  },
  {
    title: 'Autoatendimento',
    description: 'Ofereça mais autonomia e praticidade aos seus clientes.',
    Icon: Smartphone,
  },
  {
    title: 'Mesas e Comandas',
    description: 'Organize os atendimentos e tenha mais controle da operação.',
    Icon: UtensilsCrossed,
  },
  {
    title: 'Aplicativo de Garçom',
    description: 'Agilize o lançamento e o acompanhamento dos pedidos.',
    Icon: ClipboardList,
  },
  {
    title: 'Painel de Cozinha (KDS)',
    description: 'Acompanhe cada pedido em tempo real.',
    Icon: LayoutDashboard,
  },
  {
    title: 'Controle de Estoque',
    description: 'Monitore seus produtos e reduza desperdícios.',
    Icon: Store,
  },
  {
    title: 'Relatórios e Dashboard',
    description: 'Acompanhe vendas, faturamento e desempenho.',
    Icon: Gauge,
  },
  {
    title: 'Integrações de Pagamento',
    description: 'Conecte soluções de pagamento compatíveis com sua operação.',
    Icon: WalletCards,
  },
];

function onlyDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

/** Mesma regra do backend (dígitos verificadores). */
function isValidCpfOrCnpj(raw) {
  const digits = onlyDigits(raw);
  if (digits.length !== 11 && digits.length !== 14) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  const weightsFirst = digits.length === 11
    ? [10, 9, 8, 7, 6, 5, 4, 3, 2]
    : [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const check = (weights, length) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(digits[i]) * weights[i];
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };
  const first = check(weightsFirst, digits.length - 2);
  const secondWeights = [weightsFirst[0] + 1, ...weightsFirst];
  const second = check(secondWeights, digits.length - 1);
  return first === Number(digits[digits.length - 2]) && second === Number(digits[digits.length - 1]);
}

function maskCpf(value) {
  const digits = onlyDigits(value).slice(0, 11);
  return digits
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

function maskCnpj(value) {
  const digits = onlyDigits(value).slice(0, 14);
  return digits
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}





function maskCep(value) {
  const digits = onlyDigits(value).slice(0, 8);
  return digits.replace(/(\d{5})(\d{1,3})$/, '$1-$2');
}

function maskCardNumber(value) {
  const digits = onlyDigits(value).slice(0, 19);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

function CheckoutSteps({ phase, paymentConfirmed }) {
  const steps = [
    { id: 'dados', label: 'Seus dados' },
    { id: 'pagamento', label: 'Pagamento' },
    { id: 'confirmacao', label: 'Confirmação' },
  ];
  const activeIndex = phase === 'result' ? (paymentConfirmed ? 2 : 1) : 0;

  return (
    <div className="ct-steps" aria-label="Etapas da contratação">
      {steps.map((step, index) => {
        const isActive = index === activeIndex;
        const isDone = index < activeIndex;
        return (
          <div key={step.id} style={{ display: 'contents' }}>
            {index > 0 ? (
              <span className={`ct-step-line${isDone || isActive ? ' is-done' : ''}`} aria-hidden="true" />
            ) : null}
            <div className={`ct-step${isActive ? ' is-active' : ''}${isDone ? ' is-done' : ''}`}>
              <span className="ct-step-index">
                {isActive && index === steps.length - 1 && paymentConfirmed
                  ? <Check size={14} strokeWidth={3} aria-label="Concluída" />
                  : index + 1}
              </span>
              <span className="ct-step-label">{step.label}</span>
            </div>
          </div>
        );
      })}
    </div>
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
  const testPlanRequested = requestedPlan === TEST_PLAN.code;
  const includeTestPlan = testPlanRequested || isStagingHost();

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
    [includeTestPlan, catalogTick],
  );

  const initialPlan = useMemo(() => {
    if (!requestedPlan) return '';
    return getPlanTier(requestedPlan) && (requestedPlan !== TEST_PLAN.code || includeTestPlan)
      ? requestedPlan
      : '';
  }, [requestedPlan, includeTestPlan]);

  const [planCode, setPlanCode] = useState(initialPlan);
  // Cartão vem selecionado (cobrança automática); Pix continua disponível, pago mês a mês.
  const [billingType, setBillingType] = useState('CREDIT_CARD');
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(() => (
    requestedPlan && !getPlanTier(requestedPlan)
      ? 'Esse plano não está disponível. Escolha outra faixa de faturamento.'
      : ''
  ));
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(() => readStoredSignupResult());
  const [copied, setCopied] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(() => Boolean(readStoredSignupResult()?.paid));
  const [qrImageFailed, setQrImageFailed] = useState(false);
  const [referralCodeInput, setReferralCodeInput] = useState(
    () => normalizePartnerRef(params.get('ref')) || getStoredPartnerRef() || '',
  );
  const [planHintOpen, setPlanHintOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(() => (
    typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(min-width: 961px)').matches
  ));
  const referralEdited = useRef(false);
  const pollRef = useRef(null);
  const [consentEpoch, setConsentEpoch] = useState(0);
  const [checkoutGateway, setCheckoutGateway] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchSignupGateway().then((value) => {
      if (!cancelled) setCheckoutGateway(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const mercadoPago = checkoutGateway?.gateway === 'MERCADO_PAGO';
  // Pix mensal do Mercado Pago só fica disponível com a conta da Weper conectada.
  const pixUnavailable = mercadoPago && checkoutGateway?.pixAvailable === false;
  const [pixError, setPixError] = useState(false);

  useEffect(() => {
    if (pixUnavailable) setBillingType('CREDIT_CARD');
  }, [pixUnavailable]);

  function selectBilling(next) {
    setBillingType(next);
    setPixError(false);
    setError('');
  }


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

  const plan = getPlanTier(planCode);
  const planSelected = Boolean(plan) && signupPlans.some((tier) => tier.code === planCode);
  const isTestPlan = plan?.code === TEST_PLAN.code;
  const card = billingType === 'CREDIT_CARD';
  const isPj = form.person === 'JURIDICA';
  const pixFields = normalizeSignupPix(result);
  const pixQrSrc = pixQrImageSrc(pixFields.pixEncodedImage);
  const showGeneratedQr = Boolean(pixFields.pixPayload) && (!pixQrSrc || qrImageFailed);
  const showPixBox = Boolean(pixFields.pixPayload) || Boolean(pixQrSrc && !qrImageFailed);
  const showPublicInvoice = Boolean(pixFields.invoiceUrl)
    && !pixFields.pixPayload
    && !pixQrSrc
    && isPublicAsaasInvoiceUrl(pixFields.invoiceUrl);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia('(min-width: 961px)');
    const sync = () => setMoreOpen(media.matches);
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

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
    trackMetaEvent('Subscribe', plan ? { value: plan.monthlyPrice, currency: 'BRL', content_name: plan.code } : {});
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

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateDocument(value) {
    update('document', isPj ? maskCnpj(value) : maskCpf(value));
  }

  function selectPlan(code) {
    setPlanCode(code);
    setError('');
    if (code) trackPlanSelected(code, 'signup_form');
  }

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    setError('');
    setPixError(false);
    if (!planSelected) {
      setError('Selecione a faixa de faturamento para continuar.');
      return;
    }
    const storeName = form.storeName.trim().replace(/\s+/g, ' ');
    if (storeName.length < 2) {
      setError('Informe o nome do estabelecimento. É ele que aparece na sua loja e no delivery.');
      return;
    }
    if (storeName.length > 120) {
      setError('O nome do estabelecimento pode ter até 120 caracteres.');
      return;
    }
    const contactError = validateName(form.name) || validateWhatsApp(form.phone);
    if (contactError) {
      setError(contactError);
      return;
    }
    const documentDigits = onlyDigits(form.document);
    if (!isValidCpfOrCnpj(documentDigits)) {
      setError(isPj
        ? 'CNPJ inválido. Confira os números e tente de novo.'
        : 'CPF inválido. Confira os números e tente de novo.');
      return;
    }
    if (card && (!form.phone.trim() || !form.postalCode.trim() || !form.addressNumber.trim())) {
      setError('No cartão, informe telefone, CEP e número do responsável financeiro.');
      return;
    }
    if (card && (!form.number.trim() || !form.ccv.trim() || !form.expiryMonth.trim() || !form.expiryYear.trim())) {
      setError('Informe os dados do cartão para repasse. Eles não ficam salvos nesta tela.');
      return;
    }
    if (mercadoPago && card && !checkoutGateway.available) {
      setError(checkoutGateway.message || 'A contratação com cartão está temporariamente indisponível.');
      return;
    }
    const typedReferral = referralCodeInput.trim();
    const partnerReferralCode = typedReferral || undefined;
    const payload = {
      planCode,
      billingType,
      storeName,
      name: form.name.trim(),
      document: form.document.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      postalCode: card ? form.postalCode.trim() : undefined,
      addressNumber: card ? form.addressNumber.trim() : undefined,
      partnerReferralCode,
      card: card && !mercadoPago
        ? {
            holderName: form.holderName.trim() || form.name.trim(),
            number: onlyDigits(form.number),
            expiryMonth: form.expiryMonth.trim(),
            expiryYear: form.expiryYear.trim(),
            ccv: form.ccv.trim(),
            email: form.email.trim(),
            cpfCnpj: form.document.trim(),
            postalCode: form.postalCode.trim(),
            addressNumber: form.addressNumber.trim(),
            phone: form.phone.trim(),
          }
        : undefined,
    };
    setPending(true);
    if (mercadoPago && card) {
      try {
        payload.creditCardToken = await createMercadoPagoCardToken(checkoutGateway.mercadoPagoPublicKey, {
          holderName: form.holderName.trim() || form.name.trim(),
          number: form.number,
          expiryMonth: form.expiryMonth,
          expiryYear: form.expiryYear,
          ccv: form.ccv,
          document: form.document,
        });
      } catch {
        setError('Não foi possível validar o cartão. Confira número, validade, CVV e CPF/CNPJ.');
        setPending(false);
        return;
      }
    }
    try {
      const stored = readLeadSession();
      const sameAttempt = stored && stored.planCode === planCode && stored.idempotencyKey;
      const lead = await captureSubscriptionLead({
        name: form.name,
        whatsapp: form.phone,
        planCode,
        marketingOptIn: false,
        source: params.get('lead') ? 'homepage_modal' : 'signup_page',
        idempotencyKey: sameAttempt ? stored.idempotencyKey : attemptKey(`signup:${planCode}`),
      });
      if (lead.created && !isTestPlan) trackGenerateLead('signup_page', planCode);
      payload.leadToken = lead.token;
      const response = await axios.post('/api/public/billing/signup', payload);
      setPaymentConfirmed(false);
      const pix = normalizeSignupPix(response.data);
      setResult({
        ...response.data,
        pixPayload: pix.pixPayload || response.data?.pixPayload || '',
        pixEncodedImage: pix.pixEncodedImage || response.data?.pixEncodedImage || '',
        invoiceUrl: pix.invoiceUrl || response.data?.invoiceUrl || '',
      });
      setForm((current) => ({ ...current, number: '', ccv: '' }));
      if (!isTestPlan) {
        trackMetaEvent('InitiateCheckout', { value: plan.monthlyPrice, currency: 'BRL', content_name: plan.code });
        trackBeginCheckout({ signupId: response.data?.signupId, planCode });
      }
    } catch (requestError) {
      if (billingType === 'PIX' && mercadoPago) {
        // Mantém o formulário e mostra a causa quando a API já devolveu texto seguro (ex.: rate limit).
        setPixError(true);
        const apiMessage = String(requestError?.response?.data?.message || '').trim();
        setError(apiMessage || '');
      } else {
        const message = requestError?.response?.data?.message || 'Não foi possível iniciar a contratação.';
        setError(message);
      }
    } finally {
      setPending(false);
    }
  }

  async function copyPix() {
    if (!pixFields.pixPayload) return;
    try {
      await navigator.clipboard.writeText(pixFields.pixPayload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <main className="wp-site ct-page">
      <header className="ct-header">
        <div className="ct-header-inner">
          <Link to="/" className="ct-brand" aria-label="Weper — voltar ao site">
            <WeperMark size={34} showWordmark={false} />
            <span className="ct-brand-copy">
              <strong>Weper</strong>
              <span>Do pedido ao resultado</span>
            </span>
          </Link>
          <div className="ct-header-actions">
            <div className="ct-secure-pill">
              <Lock size={16} aria-hidden="true" />
              <span>
                Ambiente seguro
                <small>Seus dados protegidos</small>
              </span>
            </div>
            <Link to="/" className="ct-back-link">
              <ArrowLeft size={16} aria-hidden="true" />
              Voltar para o site
            </Link>
          </div>
        </div>
      </header>

      <div className="ct-shell">
        <div className="ct-layout">
          <section className="ct-intro" aria-labelledby="ct-hero-title">
            <span className="ct-badge">SUA OPERAÇÃO SEM LIMITES</span>
            <h1 id="ct-hero-title">
              Todas as ferramentas para o seu estabelecimento,{' '}
              <em>SEM COMISSÕES POR VENDA.</em>
            </h1>
            <p className="ct-lead">
              Com a Weper, você tem uma plataforma completa para vender mais, organizar sua operação e fortalecer sua própria marca.
              Diferentemente de marketplaces como iFood, Keeta e 99Food, a Weper não cobra comissões por pedido.
            </p>

            <aside className="ct-diff-card">
              <div className="ct-diff-icon" aria-hidden="true">
                <Percent size={22} />
              </div>
              <div>
                <h2>Seu negócio vende. O resultado fica com você!</h2>
                <ul>
                  <li><Check size={16} aria-hidden="true" /> 0% de comissão cobrada pela Weper.</li>
                  <li><Check size={16} aria-hidden="true" /> Sem taxas por pedido cobradas pela Weper.</li>
                  <li><Check size={16} aria-hidden="true" /> Sem percentual sobre o faturamento.</li>
                  <li><Check size={16} aria-hidden="true" /> Mais autonomia para o estabelecimento.</li>
                  <li><Check size={16} aria-hidden="true" /> Mensalidade transparente.</li>
                </ul>
              </div>
            </aside>

            <div className="ct-mini-benefits" aria-label="Benefícios resumidos">
              <article className="ct-mini-benefit">
                <strong>Sem comissões por venda</strong>
                <span>Mais previsibilidade para o seu negócio.</span>
              </article>
              <article className="ct-mini-benefit">
                <strong>Tudo em um só lugar</strong>
                <span>Ferramentas integradas para sua operação.</span>
              </article>
              <article className="ct-mini-benefit">
                <strong>Suporte especializado</strong>
                <span>Estamos aqui para ajudar você a começar.</span>
              </article>
            </div>
          </section>

          <section className="ct-checkout" aria-labelledby="ct-checkout-title">
            <div className="ct-card">
              <CheckoutSteps phase={result ? 'result' : 'form'} paymentConfirmed={paymentConfirmed} />

              {result ? (
                <div className="ct-result">
                  {paymentConfirmed ? (
                    <SignupConfirmation inviteStatus={result.inviteStatus} maskedEmail={result.maskedEmail} />
                  ) : result.billingType === 'CREDIT_CARD' ? (
                    <div className="ct-processing" role="status" data-testid="signup-card-processing">
                      <h2 id="ct-checkout-title">Confirmando seu pagamento</h2>
                      <p>
                        Estamos aguardando a confirmação do cartão. Isso costuma levar poucos minutos.
                        Mantenha esta página aberta.
                      </p>
                    </div>
                  ) : (
                    <>
                      <h2 id="ct-checkout-title">Pague com Pix para ativar</h2>
                      <p>
                        Escaneie o QR ou copie o código no app do banco. Fique nesta página até a confirmação.
                        O convite e o login só ficam disponíveis depois do pagamento.
                      </p>
                      {showPixBox ? (
                        <div className="ct-pix-box">
                          {pixQrSrc && !qrImageFailed ? (
                            <img
                              className="ct-pix-qr-img"
                              src={pixQrSrc}
                              alt="QR Code do Pix"
                              width={180}
                              height={180}
                              onError={() => setQrImageFailed(true)}
                            />
                          ) : null}
                          {showGeneratedQr ? (
                            <QRCodeSVG
                              value={pixFields.pixPayload}
                              size={180}
                              level="M"
                              includeMargin
                              title="QR Code do Pix"
                            />
                          ) : null}
                          {pixFields.pixPayload ? (
                            <>
                              <p className="ct-pix-code" data-testid="pix-payload">{pixFields.pixPayload}</p>
                              <button type="button" className="ct-copy-btn" onClick={copyPix}>
                                {copied ? 'Código copiado' : 'Copiar código Pix'}
                              </button>
                            </>
                          ) : null}
                        </div>
                      ) : (
                        <p className="ct-alert" role="status" data-testid="pix-missing">
                          Ainda não recebemos o código Pix. Aguarde alguns segundos ou tente novamente.
                        </p>
                      )}
                      {showPublicInvoice ? (
                        <p>
                          <a className="ct-invoice-link" href={pixFields.invoiceUrl} target="_blank" rel="noreferrer">
                            Abrir fatura pública
                            <ArrowRight size={16} aria-hidden="true" />
                          </a>
                        </p>
                      ) : null}
                      <p className="ct-status" data-testid="signup-waiting">
                        Aguardando o pagamento do Pix. A loja ainda não está ativa.
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <>
                  <h2 id="ct-checkout-title">Contratar a Weper</h2>
                  <p className="ct-card-lead">
                    Escolha seu plano e preencha seus dados para ativar sua assinatura. Sua loja será liberada após a confirmação do pagamento.
                  </p>
                  {isTestPlan ? (
                    <p className="ct-alert" role="status">
                      Plano de homologação Mercado Pago (R$ 5,00). Não é oferta comercial.
                    </p>
                  ) : null}

                  <form className="ct-form" onSubmit={submit} data-clarity-mask="true">
                    <div className="ct-field">
                      <div className="ct-field-label-row">
                        <label htmlFor="plan">
                          {isTestPlan
                            ? 'Plano selecionado'
                            : 'Qual é o faturamento mensal do seu estabelecimento?'}
                        </label>
                        <button
                          type="button"
                          className="ct-hint"
                          aria-expanded={planHintOpen}
                          aria-controls="plan-hint"
                          onClick={() => setPlanHintOpen((open) => !open)}
                        >
                          <Info size={16} aria-hidden="true" />
                          <span className="sr-only">Explicar a faixa de faturamento</span>
                        </button>
                      </div>
                      <p id="plan-hint" className="ct-hint-text" hidden={!planHintOpen}>
                        O faturamento mensal é a referência para escolher a faixa. Ele não bloqueia pedidos se o movimento crescer.
                      </p>
                      <p className="ct-hint-text">
                        Todos os planos continuam oferecendo todas as funcionalidades, suporte 24h e nenhuma comissão por pedido.
                      </p>
                      <select
                        id="plan"
                        value={planCode}
                        onChange={(event) => selectPlan(event.target.value)}
                        required
                        className={planSelected ? undefined : 'is-placeholder'}
                        aria-invalid={Boolean(error && !planSelected)}
                      >
                        <option value="" disabled>
                          Selecione a faixa de faturamento
                        </option>
                        {signupPlans.map((tier) => (
                          <option key={tier.code} value={tier.code}>
                            {tier.name} · {tier.label} — {formatPrice(tier.monthlyPrice)}/mês
                          </option>
                        ))}
                      </select>
                    </div>

                    <div
                      className={`ct-plan-summary${planSelected ? '' : ' is-empty'}`}
                      aria-live="polite"
                    >
                      <div className="ct-plan-summary-top">
                        <div>
                          <span>{isTestPlan ? 'Plano de teste' : (plan?.name || 'Seu plano Weper')}</span>
                          {planSelected ? (
                            <strong>
                              {formatPrice(plan.monthlyPrice)}
                              <small>/mês</small>
                            </strong>
                          ) : (
                            <strong className="ct-plan-summary-placeholder">Selecione um plano</strong>
                          )}
                        </div>
                        {planSelected ? (
                          <span className="ct-plan-badge">{isTestPlan ? 'Homologação' : plan.code}</span>
                        ) : null}
                      </div>
                      {planSelected ? (
                        <ul>
                          {isTestPlan ? (
                            <>
                              <li><Check size={15} aria-hidden="true" /> Validação do fluxo Asaas (Pix ou cartão).</li>
                              <li><Check size={15} aria-hidden="true" /> Cobrança de R$ 5,00 — sandbox ou conta Weper.</li>
                              <li><Check size={15} aria-hidden="true" /> Loja liberada após confirmação do pagamento.</li>
                            </>
                          ) : (
                            <>
                              <li><Check size={15} aria-hidden="true" /> Funcionalidades incluídas no plano.</li>
                              <li><Check size={15} aria-hidden="true" /> Sem comissões da Weper por venda.</li>
                              <li><Check size={15} aria-hidden="true" /> Suporte pelo WhatsApp, em todas as faixas.</li>
                              <li><Check size={15} aria-hidden="true" /> Atualizações da plataforma.</li>
                            </>
                          )}
                        </ul>
                      ) : null}
                    </div>

                    <div className="ct-field">
                      <label htmlFor="storeName">Nome do estabelecimento</label>
                      <input
                        id="storeName"
                        value={form.storeName}
                        onChange={(event) => update('storeName', event.target.value)}
                        autoComplete="organization"
                        maxLength={120}
                        placeholder="Ex.: Pizzaria Bella Napoli"
                        aria-describedby="storeName-note"
                        required
                      />
                      <p className="ct-field-note" id="storeName-note">
                        Nome que aparece na sua loja, no cardápio e no delivery.
                      </p>
                    </div>

                    <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
                      <legend className="ct-legend" style={{ marginBottom: 8 }}>Responsável financeiro</legend>
                      <div className="ct-person-toggle">
                        <label>
                          <input
                            type="radio"
                            name="person"
                            checked={form.person === 'FISICA'}
                            onChange={() => {
                              setForm((current) => ({
                                ...current,
                                person: 'FISICA',
                                document: maskCpf(current.document),
                              }));
                            }}
                          />
                          Pessoa física
                        </label>
                        <label>
                          <input
                            type="radio"
                            name="person"
                            checked={form.person === 'JURIDICA'}
                            onChange={() => {
                              setForm((current) => ({
                                ...current,
                                person: 'JURIDICA',
                                document: maskCnpj(current.document),
                              }));
                            }}
                          />
                          Pessoa jurídica
                        </label>
                      </div>
                    </fieldset>

                    <div className="ct-field">
                      <label htmlFor="name">Nome completo</label>
                      <input
                        id="name"
                        value={form.name}
                        onChange={(event) => update('name', event.target.value)}
                        autoComplete="name"
                        required
                      />
                    </div>

                    <div className="ct-field">
                      <label htmlFor="whatsapp">WhatsApp</label>
                      <input
                        id="whatsapp"
                        value={form.phone}
                        onChange={(event) => update('phone', maskWhatsApp(event.target.value))}
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder="(00) 00000-0000"
                        required
                      />
                    </div>

                    <div className="ct-field-row">
                      <div className="ct-field">
                        <label htmlFor="document">{isPj ? 'CNPJ' : 'CPF'}</label>
                        <input
                          id="document"
                          value={form.document}
                          onChange={(event) => updateDocument(event.target.value)}
                          inputMode="numeric"
                          autoComplete="off"
                          placeholder={isPj ? '00.000.000/0000-00' : '000.000.000-00'}
                          required
                        />
                      </div>
                      <div className="ct-field">
                        <label htmlFor="email">E-mail</label>
                        <input
                          id="email"
                          type="email"
                          value={form.email}
                          onChange={(event) => update('email', event.target.value)}
                          autoComplete="email"
                          required
                        />
                      </div>
                    </div>

                    <div className="ct-field">
                      <label htmlFor="partnerReferralCode">Indicação? Insira o código</label>
                      <input
                        id="partnerReferralCode"
                        className="ct-code-input"
                        value={referralCodeInput}
                        onChange={(event) => {
                          referralEdited.current = true;
                          setReferralCodeInput(event.target.value.toUpperCase().replace(/\s+/g, ''));
                        }}
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        maxLength={16}
                        placeholder="Ex.: K7M4NP"
                      />
                      <p className="ct-field-note">Opcional. Você pode alterar o código antes de pagar.</p>
                    </div>

                    <div className="ct-pay-section">
                      <div className="ct-pay-head">
                        <p className="ct-legend" id="pay-legend">Forma de pagamento</p>
                        <span className="ct-pay-hint">Escolha como pagar</span>
                      </div>
                      <div className="ct-pay-options" role="radiogroup" aria-labelledby="pay-legend">
                        <label className={`ct-pay-option${card ? ' is-selected' : ''}`}>
                          <input
                            type="radio"
                            name="billing"
                            className="ct-pay-radio"
                            value="CREDIT_CARD"
                            checked={card}
                            onChange={() => selectBilling('CREDIT_CARD')}
                            aria-label="Cartão de crédito"
                            aria-describedby="pay-card-desc"
                          />
                          <span className="ct-pay-row">
                            <CreditCard size={18} aria-hidden="true" className="ct-pay-icon" />
                            <strong>Cartão de crédito</strong>
                            <span className="ct-pay-check" aria-hidden="true" />
                          </span>
                          <span className="ct-pay-tags">
                            <em className="ct-pay-badge">Recomendado</em>
                            <span className="ct-pay-tag">Renovação automática</span>
                          </span>
                          <span className="ct-pay-desc" id="pay-card-desc">Pague automaticamente todos os meses.</span>
                        </label>
                        <label className={`ct-pay-option${billingType === 'PIX' ? ' is-selected' : ''}${pixUnavailable ? ' is-disabled' : ''}`}>
                          <input
                            type="radio"
                            name="billing"
                            className="ct-pay-radio"
                            value="PIX"
                            checked={billingType === 'PIX'}
                            onChange={() => selectBilling('PIX')}
                            disabled={pixUnavailable}
                            aria-label="Pix"
                            aria-describedby="pay-pix-desc"
                          />
                          <span className="ct-pay-row">
                            <QrCode size={18} aria-hidden="true" className="ct-pay-icon" />
                            <strong>Pix</strong>
                            <span className="ct-pay-check" aria-hidden="true" />
                          </span>
                          <span className="ct-pay-desc" id="pay-pix-desc">
                            {pixUnavailable
                              ? 'Indisponível no momento. Use o cartão de crédito.'
                              : 'Pague sua mensalidade manualmente a cada vencimento.'}
                          </span>
                        </label>
                      </div>
                      <p className="ct-pay-note" data-testid="pay-note" aria-live="polite">
                        <Info size={14} aria-hidden="true" />
                        {card
                          ? 'Seu cartão será cobrado automaticamente a cada renovação, conforme as condições contratadas.'
                          : 'Você receberá uma nova cobrança Pix a cada mês e deverá realizar o pagamento manualmente.'}
                      </p>
                    </div>

                    {card ? (
                      <div className="ct-card-fields">
                        <p>
                          Dados do cartão são enviados apenas para processar a assinatura. Eles não ficam salvos nesta tela.
                        </p>
                        <div className="ct-field">
                          <label htmlFor="holderName">Nome do titular</label>
                          <input
                            id="holderName"
                            value={form.holderName}
                            onChange={(event) => update('holderName', event.target.value)}
                            autoComplete="cc-name"
                          />
                        </div>
                        <div className="ct-field">
                          <label htmlFor="cardNumber">Número do cartão</label>
                          <input
                            id="cardNumber"
                            autoComplete="off"
                            value={form.number}
                            onChange={(event) => update('number', maskCardNumber(event.target.value))}
                            inputMode="numeric"
                          />
                        </div>
                        <div className="ct-field-row ct-field-row--compact">
                          <div className="ct-field">
                            <label htmlFor="expiryMonth">Mês</label>
                            <input
                              id="expiryMonth"
                              value={form.expiryMonth}
                              onChange={(event) => update('expiryMonth', onlyDigits(event.target.value).slice(0, 2))}
                              placeholder="MM"
                              inputMode="numeric"
                            />
                          </div>
                          <div className="ct-field">
                            <label htmlFor="expiryYear">Ano</label>
                            <input
                              id="expiryYear"
                              value={form.expiryYear}
                              onChange={(event) => update('expiryYear', onlyDigits(event.target.value).slice(0, 4))}
                              placeholder="AAAA"
                              inputMode="numeric"
                            />
                          </div>
                        </div>
                        <div className="ct-field">
                          <label htmlFor="ccv">CVV</label>
                          <input
                            id="ccv"
                            autoComplete="off"
                            value={form.ccv}
                            onChange={(event) => update('ccv', onlyDigits(event.target.value).slice(0, 4))}
                            inputMode="numeric"
                          />
                        </div>
                        <div className="ct-field-row ct-field-row--compact">
                          <div className="ct-field">
                            <label htmlFor="postalCode">CEP</label>
                            <input
                              id="postalCode"
                              value={form.postalCode}
                              onChange={(event) => update('postalCode', maskCep(event.target.value))}
                              inputMode="numeric"
                              autoComplete="postal-code"
                            />
                          </div>
                          <div className="ct-field">
                            <label htmlFor="addressNumber">Número</label>
                            <input
                              id="addressNumber"
                              value={form.addressNumber}
                              onChange={(event) => update('addressNumber', event.target.value)}
                              autoComplete="address-line2"
                            />
                          </div>
                        </div>
                      </div>
                    ) : null}

                    {error && !(pixError && !card) ? <p className="ct-alert" role="alert">{error}</p> : null}

                    {pixError && !card ? (
                      <div className="ct-pix-error" role="alert" data-testid="pix-error">
                        <strong>Não conseguimos gerar seu Pix.</strong>
                        <span>
                          {error
                            || 'Tente novamente em alguns instantes ou escolha cartão de crédito.'}
                        </span>
                        <div className="ct-pix-error-actions">
                          <button
                            type="button"
                            className="ct-pix-retry"
                            onClick={() => {
                              setError('');
                              submit({ preventDefault() {} });
                            }}
                            disabled={pending}
                          >
                            Tentar novamente
                          </button>
                          <button type="button" className="ct-pix-switch" onClick={() => selectBilling('CREDIT_CARD')}>
                            Usar cartão de crédito
                          </button>
                        </div>
                      </div>
                    ) : null}

                    <button className="ct-submit" type="submit" disabled={pending || !planSelected} aria-busy={pending}>
                      {pending ? 'Processando…' : (card ? 'Assinar com cartão' : 'Continuar com Pix')}
                      {!pending ? <ArrowRight size={18} aria-hidden="true" /> : null}
                    </button>

                    <div className="ct-trust">
                      <article>
                        <ShieldCheck size={16} aria-hidden="true" />
                        <strong>Ambiente seguro</strong>
                        <span>Seus dados são protegidos.</span>
                      </article>
                      <article>
                        <Lock size={16} aria-hidden="true" />
                        <strong>Privacidade</strong>
                        <span>Informações utilizadas para sua contratação.</span>
                      </article>
                      <article>
                        <CreditCard size={16} aria-hidden="true" />
                        <strong>Pagamento seguro</strong>
                        <span>Processado por parceiro financeiro.</span>
                      </article>
                    </div>

                    <p className="ct-legal">
                      Ao continuar, você concorda com os{' '}
                      <Link to={PATHS.TERMS}>Termos de Uso</Link>
                      {' '}e a{' '}
                      <Link to={PATHS.PRIVACY}>Política de Privacidade</Link>.
                    </p>
                  </form>
                </>
              )}
            </div>
          </section>

          <section className="ct-more" aria-label="Mais sobre a Weper">
            <details
              className="ct-more-details"
              open={moreOpen}
              onToggle={(event) => setMoreOpen(event.currentTarget.open)}
            >
              <summary>Ver o que a plataforma inclui</summary>
            <div>
              <h2 className="ct-section-title">Tudo o que você precisa para operar</h2>
              <div className="ct-features">
                {FEATURES.map(({ title, description, Icon }) => (
                  <article key={title} className="ct-feature">
                    <div className="ct-feature-icon" aria-hidden="true">
                      <Icon size={20} />
                    </div>
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </article>
                ))}
              </div>
            </div>

            <figure className="ct-mockups">
              <picture>
                <source srcSet={ecosystemDevicesWebp} type="image/webp" />
                <img
                  src={ecosystemDevicesJpg}
                  alt="Weper em notebook, smartphone e tablet — dashboard, cardápio e operação"
                  width={1200}
                  height={720}
                  loading="lazy"
                  decoding="async"
                />
              </picture>
              <figcaption className="ct-mockups-caption">
                Dashboard, aplicativo e cardápio digital em uma só plataforma.
              </figcaption>
            </figure>

            <div className="ct-compare">
              <div className="ct-compare-grid">
                <div className="ct-compare-col ct-compare-col--market">
                  <h3>Marketplaces de delivery</h3>
                  <p style={{ margin: '0 0 12px', fontSize: 12, color: '#64748b' }}>
                    Exemplos: iFood, Keeta e 99Food
                  </p>
                  <ul>
                    <li><X size={15} aria-hidden="true" /> Podem cobrar comissões por venda.</li>
                    <li><X size={15} aria-hidden="true" /> Podem aplicar taxas conforme o contrato.</li>
                    <li><X size={15} aria-hidden="true" /> O estabelecimento depende das regras do marketplace.</li>
                  </ul>
                </div>
                <div className="ct-compare-vs" aria-hidden="true">VS</div>
                <div className="ct-compare-col ct-compare-col--weper">
                  <h3>Weper</h3>
                  <ul>
                    <li><Check size={15} aria-hidden="true" /> 0% de comissão da Weper sobre vendas.</li>
                    <li><Check size={15} aria-hidden="true" /> Sem taxas por pedido cobradas pela Weper.</li>
                    <li><Check size={15} aria-hidden="true" /> Mensalidade definida pelo plano.</li>
                    <li><Check size={15} aria-hidden="true" /> Delivery próprio.</li>
                    <li><Check size={15} aria-hidden="true" /> Maior autonomia comercial.</li>
                    <li><Check size={15} aria-hidden="true" /> Fortalecimento da marca do estabelecimento.</li>
                  </ul>
                </div>
              </div>
              <p className="ct-compare-note">
                Taxas de processamento de pagamentos cobradas por instituições financeiras podem ser aplicáveis.
              </p>
            </div>

            <div className="ct-benefit-row">
              <article className="ct-benefit-card">
                <Percent size={20} aria-hidden="true" />
                <strong>Sem comissões por venda</strong>
                <span>Mais previsibilidade para o seu negócio.</span>
              </article>
              <article className="ct-benefit-card">
                <LayoutDashboard size={20} aria-hidden="true" />
                <strong>Tudo em um só lugar</strong>
                <span>Ferramentas integradas para sua operação.</span>
              </article>
              <article className="ct-benefit-card">
                <ShieldCheck size={20} aria-hidden="true" />
                <strong>Suporte especializado</strong>
                <span>Estamos aqui para ajudar você a começar.</span>
              </article>
            </div>
            </details>
          </section>
        </div>
      </div>
    </main>
  );
}
