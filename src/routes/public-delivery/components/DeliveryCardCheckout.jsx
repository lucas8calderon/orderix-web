import { useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { formatCurrency } from '../../../services/accessControl';
import {
  chargeWithFeeConfirmation,
  createDeliveryCardPayment,
  getDeliveryPixPayment,
  isPixPaid,
  tokenizeDeliveryAsaasCard,
} from '../../../services/deliveryPaymentService';
import { loadMercadoPago } from '../../../services/mercadoPagoSdk';
import { useServiceFeeConfirm } from './useServiceFeeConfirm';
import './DeliveryCardCheckout.css';

const PAGBANK_SDK_URL = 'https://assets.pagseguro.com.br/checkout-sdk-js/rc/dist/browser/pagseguro.min.js';

function paintThenContinue() {
  return new Promise((resolve) => {
    const afterPaint = () => {
      window.setTimeout(resolve, 0);
    };
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(afterPaint);
      return;
    }
    afterPaint();
  });
}

function newKey() {
  if (window.crypto && window.crypto.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random()}`;
}

function loadPagBank() {
  if (window.PagSeguro && typeof window.PagSeguro.encryptCard === 'function') {
    return Promise.resolve(window.PagSeguro);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-pagbank-sdk="1"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.PagSeguro), { once: true });
      existing.addEventListener('error', () => reject(new Error('sdk')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = PAGBANK_SDK_URL;
    script.async = true;
    script.dataset.pagbankSdk = '1';
    script.onload = () => resolve(window.PagSeguro);
    script.onerror = () => reject(new Error('sdk'));
    document.body.appendChild(script);
  });
}

/**
 * Tokeniza no Asaas via backend Weper (API key nunca no navegador).
 * Exige customer Asaas — o proxy cria/reutiliza e devolve providerCustomerId.
 */
export async function tokenizeAsaasCard({
  slug,
  orderId,
  holder,
  number,
  expMonth,
  expYear,
  securityCode,
}) {
  const response = await tokenizeDeliveryAsaasCard(slug, orderId, {
    holderName: holder,
    number: String(number || '').replace(/\D/g, ''),
    expiryMonth: String(expMonth || '').padStart(2, '0'),
    expiryYear: String(expYear || ''),
    ccv: String(securityCode || ''),
  });
  const token = response?.data?.creditCardToken;
  const providerCustomerId = response?.data?.providerCustomerId;
  if (!token || !providerCustomerId) {
    throw new Error('tokenize');
  }
  return { token: String(token), providerCustomerId: String(providerCustomerId) };
}

export default function DeliveryCardCheckout({
  open,
  slug,
  orderId,
  orderCode,
  amount,
  serviceFee = 0,
  publicKey,
  provider = 'MERCADOPAGO',
  asaasEnvironment = 'prod',
  payerEmail,
  onClose,
  onApproved,
  onChooseOther,
}) {
  const reactId = useId().replace(/:/g, '');
  const containerId = `card-brick-${reactId}`;
  const keyRef = useRef(newKey());
  const feeOptionsRef = useRef({});
  const [confirmServiceFee, serviceFeeDialog] = useServiceFeeConfirm();
  const [confirmedTotal, setConfirmedTotal] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState('form');
  const [error, setError] = useState('');
  const [payment, setPayment] = useState(null);
  const [loadingBrick, setLoadingBrick] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [holder, setHolder] = useState('');
  const [number, setNumber] = useState('');
  const [expMonth, setExpMonth] = useState('');
  const [expYear, setExpYear] = useState('');
  const [securityCode, setSecurityCode] = useState('');
  const pagbank = provider === 'PAGBANK';
  const asaas = provider === 'ASAAS';
  const manualCardForm = pagbank || asaas;
  const providerLabel = asaas ? 'Asaas' : pagbank ? 'PagBank' : 'Mercado Pago';

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    setPhase('form');
    setError('');
    setPayment(null);
    setProcessing(false);
    keyRef.current = newKey();
    feeOptionsRef.current = { displayedServiceFee: Number(serviceFee) || 0 };
    setConfirmedTotal(null);
  }, [open, orderId, serviceFee]);

  useEffect(() => {
    if (!open || phase !== 'form' || !publicKey || !orderId || manualCardForm) {
      return undefined;
    }
    let cancelled = false;
    let controller;
    setLoadingBrick(true);
    setError('');
    loadMercadoPago()
      .then((MercadoPago) => {
        if (cancelled || !MercadoPago) return null;
        const mp = new MercadoPago(publicKey, { locale: 'pt-BR' });
        return mp.bricks().create('cardPayment', containerId, {
          initialization: {
            amount: Number(amount),
            payer: payerEmail ? { email: payerEmail } : undefined,
          },
          customization: {
            visual: { hideFormTitle: true },
            paymentMethods: {
              maxInstallments: 12,
              types: { excluded: ['debit_card', 'prepaid_card'] },
            },
          },
          callbacks: {
            onReady: () => {
              if (!cancelled) setLoadingBrick(false);
            },
            onError: () => {
              if (!cancelled) {
                setLoadingBrick(false);
                setError('Não foi possível carregar o pagamento com cartão.');
              }
            },
            onSubmit: (formData) => submitCard(formData),
          },
        });
      })
      .then((created) => {
        if (cancelled && created && typeof created.unmount === 'function') {
          created.unmount();
          return;
        }
        controller = created;
      })
      .catch(() => {
        if (!cancelled) {
          setLoadingBrick(false);
          setError('Não foi possível carregar o Mercado Pago.');
        }
      });
    return () => {
      cancelled = true;
      if (controller && typeof controller.unmount === 'function') {
        controller.unmount();
      }
    };
  }, [open, phase, publicKey, orderId, amount, payerEmail, attempt, containerId, manualCardForm]);

  useEffect(() => {
    if (!open || phase !== 'pending' || !payment?.id) {
      return undefined;
    }
    const timer = window.setInterval(async () => {
      try {
        const response = await getDeliveryPixPayment(slug, orderId, payment.id);
        const status = response.data?.status;
        if (isPixPaid(status)) {
          setPayment(response.data);
          setPhase('approved');
        } else if (status === 'FAILED' || status === 'DECLINED' || status === 'CANCELLED') {
          setPayment(response.data);
          setPhase('failed');
          setError(response.data?.statusMessage || 'Não foi possível concluir o pagamento com este cartão.');
        }
      } catch {
        // continua em análise
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [open, phase, payment?.id, slug, orderId]);

  const submitCard = (formData) => {
    const payload = {
      cardToken: formData?.token,
      paymentMethodId: formData?.payment_method_id,
      installments: Number(formData?.installments),
      identificationType: formData?.payer?.identification?.type,
      identificationNumber: formData?.payer?.identification?.number,
      providerCustomerId: formData?.providerCustomerId,
    };
    const applyCardResponse = (response) => {
      const data = response.data || {};
      setPayment(data);
      if (isPixPaid(data.status)) {
        setPhase('approved');
        return undefined;
      }
      if (data.status === 'FAILED' || data.status === 'DECLINED' || data.status === 'CANCELLED') {
        setPhase('failed');
        setError(data.statusMessage || 'Não foi possível concluir o pagamento com este cartão.');
        return Promise.reject(new Error('declined'));
      }
      setPhase('pending');
      return undefined;
    };

    return chargeWithFeeConfirmation(
      (options) => createDeliveryCardPayment(slug, orderId, keyRef.current, { ...payload, ...options }),
      feeOptionsRef.current,
      (adjustment) => confirmServiceFee(adjustment).then((accepted) => {
        if (accepted) {
          keyRef.current = newKey();
        }
        return accepted;
      })
    )
      .then(({ response, options, total }) => {
        feeOptionsRef.current = options;
        if (total != null) {
          setConfirmedTotal(total);
        }
        return applyCardResponse(response);
      })
      .catch((err) => {
        if (err?.message === 'declined') {
          return Promise.reject(err);
        }
        if (!err?.response) {
          setPhase('unknown');
          setError('Não confirmamos o resultado. Aguarde antes de tentar outro pagamento.');
        } else {
          setPhase('failed');
          setError(err?.response?.data?.message || 'Não foi possível concluir o pagamento com este cartão.');
        }
        return Promise.reject(err);
      });
  };

  const submitManualCard = async (event) => {
    event.preventDefault();
    if (processing) {
      return;
    }
    flushSync(() => {
      setError('');
      setProcessing(true);
    });
    await paintThenContinue();
    let sent = false;
    try {
      let token;
      let providerCustomerId;
      if (asaas) {
        const tokenized = await tokenizeAsaasCard({
          slug,
          orderId,
          holder,
          number,
          expMonth,
          expYear,
          securityCode,
        });
        token = tokenized.token;
        providerCustomerId = tokenized.providerCustomerId;
      } else {
        const pagseguro = await loadPagBank();
        const result = pagseguro.encryptCard({
          publicKey,
          holder,
          number: String(number || '').replace(/\D/g, ''),
          expMonth,
          expYear,
          securityCode,
        });
        const encrypted = result && (result.encryptedCard || result.encrypted);
        if (!encrypted || result.hasErrors) {
          setError('Não foi possível proteger os dados do cartão.');
          return;
        }
        token = encrypted;
      }
      setNumber('');
      setSecurityCode('');
      sent = true;
      await submitCard({
        token,
        payment_method_id: 'credit',
        installments: 1,
        providerCustomerId,
      });
    } catch {
      setNumber('');
      setSecurityCode('');
      if (!sent) {
        setError(asaas
          ? 'Não foi possível tokenizar o cartão no Asaas.'
          : 'Não foi possível carregar o PagBank.');
      }
    } finally {
      setProcessing(false);
    }
  };

  const tryAnotherCard = () => {
    keyRef.current = newKey();
    setPayment(null);
    setError('');
    setPhase('form');
    setAttempt((value) => value + 1);
  };

  return (
    <>
    {serviceFeeDialog}
    <Dialog open={open} onClose={phase === 'form' ? onClose : undefined} fullWidth maxWidth="sm" className="delivery-card-dialog">
      <DialogTitle className="delivery-card-title">
        <span>Cartão de crédito</span>
        <IconButton
          aria-label="Fechar"
          onClick={() => {
            if (phase === 'approved') {
              onApproved(payment);
              return;
            }
            onClose();
          }}
          size="small"
          disabled={processing}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent className="delivery-card-content" inert={processing ? '' : undefined}>
        <p className="delivery-card-amount">
          <span className="delivery-card-amount-kicker">Total</span>
          <span className="delivery-card-amount-value">{formatCurrency(confirmedTotal ?? amount)}</span>
        </p>
        {error && phase !== 'approved' ? <Alert severity={phase === 'unknown' ? 'warning' : 'error'} sx={{ mb: 2 }}>{error}</Alert> : null}
        {phase === 'form' && manualCardForm ? (
          <Box component="form" onSubmit={submitManualCard} className="delivery-card-brick delivery-card-form" aria-busy={processing}>
            <TextField label="Nome impresso no cartão" value={holder} onChange={(e) => setHolder(e.target.value)} fullWidth required disabled={processing} autoComplete="cc-name" />
            <TextField label="Número do cartão" value={number} onChange={(e) => setNumber(e.target.value)} fullWidth required disabled={processing} inputProps={{ inputMode: 'numeric', autoComplete: 'cc-number' }} />
            <Box className="delivery-card-fields">
              <TextField label="Mês" value={expMonth} onChange={(e) => setExpMonth(e.target.value)} required disabled={processing} inputProps={{ inputMode: 'numeric', maxLength: 2, autoComplete: 'cc-exp-month' }} />
              <TextField label="Ano" value={expYear} onChange={(e) => setExpYear(e.target.value)} required disabled={processing} inputProps={{ inputMode: 'numeric', maxLength: 4, autoComplete: 'cc-exp-year' }} />
              <TextField label="CVV" value={securityCode} onChange={(e) => setSecurityCode(e.target.value)} required disabled={processing} type="password" inputProps={{ inputMode: 'numeric', maxLength: 4, autoComplete: 'cc-csc' }} />
            </Box>
            <Button
              className="delivery-card-pay"
              type="submit"
              variant="contained"
              fullWidth
              disabled={(!asaas && !publicKey) || processing}
            >
              Pagar à vista
            </Button>
            <Typography className="delivery-card-trust" component="p">
              {asaas
                ? 'Dados do cartão tokenizados no Asaas via conexão segura Weper.'
                : `Dados do cartão tokenizados antes de sair do aparelho (${providerLabel}).`}
            </Typography>
          </Box>
        ) : null}
        {phase === 'form' && !manualCardForm ? (
          <>
            {loadingBrick ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <CircularProgress size={22} />
                <Typography>Carregando pagamento…</Typography>
              </Box>
            ) : null}
            <div id={containerId} className="delivery-card-brick" />
            <Typography className="delivery-card-trust" component="p">
              Dados do cartão criptografados antes de sair do aparelho.
            </Typography>
          </>
        ) : null}
        {phase === 'approved' ? (
          <Box className="delivery-card-result" role="status">
            <Typography variant="h6">Pagamento aprovado</Typography>
            <Typography>Recebemos seu pagamento.</Typography>
            <Typography>Pedido #{orderCode || orderId}</Typography>
            <Button variant="contained" onClick={() => onApproved(payment)}>Acompanhar pedido</Button>
          </Box>
        ) : null}
        {phase === 'failed' ? (
          <Box className="delivery-card-result" role="status">
            <Typography variant="h6">Pagamento não aprovado</Typography>
            <Typography>Não conseguimos concluir o pagamento.</Typography>
            <Box className="delivery-card-actions">
              <Button variant="contained" onClick={tryAnotherCard}>Tentar outro cartão</Button>
              <Button variant="outlined" onClick={onChooseOther}>Escolher outra forma de pagamento</Button>
            </Box>
          </Box>
        ) : null}
        {phase === 'pending' || phase === 'unknown' ? (
          <Box className="delivery-card-result" role="status">
            <Typography variant="h6">Pagamento em análise</Typography>
            <Typography>Estamos aguardando a confirmação do {providerLabel}.</Typography>
            {phase === 'pending' ? <CircularProgress size={22} sx={{ alignSelf: 'center' }} /> : null}
          </Box>
        ) : null}
      </DialogContent>
      {processing ? (
        <Box className="delivery-card-processing" role="status" aria-live="polite">
          <CircularProgress size={28} />
          <Typography component="p">Processando...</Typography>
        </Box>
      ) : null}
    </Dialog>
    </>
  );
}
