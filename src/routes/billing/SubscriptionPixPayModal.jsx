import React, { useEffect, useRef, useState } from 'react';
import { Button, Dialog } from '@mui/material';
import { QRCodeSVG } from 'qrcode.react';
import axios from 'axios';
import '../../services/apiConfig';
import { formatDateTime, formatMoney } from './subscriptionBillingModel';
import './SubscriptionPixPayModal.css';
import { copyText } from '../../commons/clipboard';

export const PIX_POLL_MS = 10000;

function qrImage(base64) {
  const value = String(base64 || '').trim();
  if (!value) return '';
  return value.startsWith('data:image/') ? value : `data:image/png;base64,${value}`;
}

function errorMessage(error) {
  const message = error?.response?.data?.message;
  return typeof message === 'string' && message.trim()
    ? message
    : 'Não foi possível gerar o Pix agora. Tente de novo em alguns minutos.';
}

const INVOICE_TEXTS = {
  title: 'Regularizar mensalidade',
  image: 'QR Code Pix da mensalidade',
  hint: 'Após a confirmação do pagamento, seu acesso será atualizado automaticamente.',
  processing: 'Pagamento em processamento...',
  confirmedTitle: 'Pagamento confirmado!',
  confirmedText: 'Sua assinatura foi regularizada e você já pode voltar a utilizar todos os recursos da Weper.',
  confirmedAction: 'Continuar utilizando a Weper',
};

/** Mensalidade: gera ou reaproveita o QR e consulta a situação. */
function invoiceSource(invoiceId) {
  return {
    generate: async () => (await axios.post(`/api/billing/subscription/invoices/${invoiceId}/pix`))?.data,
    read: async () => ((await axios.get('/api/billing/subscription/invoices'))?.data?.invoices || [])
      .find((item) => item.id === invoiceId),
  };
}

/**
 * Modal de regularização, também usado na cobrança avulsa de um módulo (`source` e `texts`). Fechar não cancela o Pix.
 * A confirmação só aparece quando o backend devolve a mensalidade paga.
 */
export function SubscriptionPixPayModal({
  open,
  invoiceId,
  competenceLabel,
  amount,
  onClose,
  onPaid,
  onConfirmed,
  source,
  texts = INVOICE_TEXTS,
}) {
  const sourceRef = useRef(null);
  sourceRef.current = source || invoiceSource(invoiceId);
  const [phase, setPhase] = useState('generating');
  const [pix, setPix] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !invoiceId) return undefined;
    let alive = true;
    setPhase('generating');
    setPix(null);
    setError('');
    setCopied(false);

    async function load(generate) {
      try {
        const invoice = await (generate ? sourceRef.current.generate() : sourceRef.current.read());
        if (!alive) return;
        applyInvoice(invoice);
      } catch (requestError) {
        if (!alive) return;
        setPhase('failed');
        setError(errorMessage(requestError));
      }
    }

    function applyInvoice(invoice) {
      if (!invoice) return;
      if (invoice.status === 'PAID') {
        setPhase('confirmed');
        setPix(null);
        return;
      }
      if (invoice.status === 'REVIEW') {
        setPhase('processing');
        setPix(null);
        return;
      }
      if (invoice.pix?.qrCode) {
        setPix(invoice.pix);
        setPhase('waiting');
        setError('');
        return;
      }
      setPix(null);
      setPhase('expired');
    }

    load(true);
    return () => {
      alive = false;
    };
  }, [open, invoiceId]);

  useEffect(() => {
    if (!open || (phase !== 'waiting' && phase !== 'processing')) {
      return undefined;
    }
    let alive = true;
    const timer = window.setInterval(async () => {
      try {
        const invoice = await sourceRef.current.read();
        if (!alive || !invoice) return;
        if (invoice.status === 'PAID') {
          setPhase('confirmed');
          setPix(null);
          return;
        }
        if (invoice.status === 'REVIEW') {
          setPhase('processing');
          return;
        }
        if (invoice.pix?.qrCode) {
          setPix(invoice.pix);
          setPhase((current) => (current === 'confirmed' ? current : 'waiting'));
        } else if (invoice.status === 'OPEN' || invoice.status === 'CANCELED') {
          setPix(null);
          setPhase('expired');
        }
      } catch {
        // A conciliação do webhook segue mesmo se esta consulta falhar.
      }
    }, PIX_POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [open, phase, invoiceId]);

  const confirmedRef = useRef(null);
  confirmedRef.current = onConfirmed;
  useEffect(() => {
    if (open && phase === 'confirmed') confirmedRef.current?.();
  }, [open, phase]);

  async function regenerate() {
    if (busy || !invoiceId) return;
    setBusy(true);
    setError('');
    setPhase('generating');
    try {
      const invoice = await sourceRef.current.generate();
      if (invoice?.status === 'PAID') {
        setPhase('confirmed');
        setPix(null);
      } else if (invoice?.pix?.qrCode) {
        setPix(invoice.pix);
        setPhase('waiting');
      } else {
        setPhase('expired');
      }
    } catch (requestError) {
      setPhase('failed');
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function copyCode() {
    if (!pix?.qrCode || busy) return;
    if (await copyText(pix.qrCode)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      setCopied(false);
    }
  }

  const image = qrImage(pix?.qrCodeBase64);
  const money = formatMoney(amount);

  return (
    <Dialog open={open} onClose={onClose} fullWidth PaperProps={{ sx: { maxWidth: 444 } }} aria-labelledby="pix-pay-title">
      <div className="pix-pay">
        {phase === 'confirmed' ? (
          <>
            <h2 id="pix-pay-title">{texts.confirmedTitle}</h2>
            <p>{texts.confirmedText}</p>
            <Button variant="contained" onClick={onPaid}>{texts.confirmedAction}</Button>
          </>
        ) : (
          <>
            <h2 id="pix-pay-title">{texts.title}</h2>
            {competenceLabel ? <p className="pix-pay__competence">{competenceLabel}</p> : null}
            {money ? <p className="pix-pay__amount">{money}</p> : null}

            {phase === 'generating' ? <p className="pix-pay__status" role="status">Gerando pagamento...</p> : null}
            {phase === 'waiting' ? <p className="pix-pay__status" role="status">Aguardando pagamento...</p> : null}
            {phase === 'processing' ? <p className="pix-pay__status" role="status">{texts.processing}</p> : null}
            {phase === 'expired' ? <p className="pix-pay__status" role="status">Pix expirado.</p> : null}
            {phase === 'failed' ? <p className="pix-pay__status pix-pay__status--error" role="alert">{error || 'Falha ao gerar pagamento.'}</p> : null}

            {phase === 'waiting' && pix?.qrCode ? (
              <div className="pix-pay__qr">
                {image ? (
                  <img src={image} alt={texts.image} width={220} height={220} />
                ) : (
                  <QRCodeSVG value={pix.qrCode} size={220} />
                )}
              </div>
            ) : null}

            {phase === 'waiting' && pix?.expiresAt ? (
              <p className="pix-pay__hint">Válido até {formatDateTime(pix.expiresAt)}.</p>
            ) : null}

            {phase === 'waiting' ? (
              <Button variant="contained" onClick={copyCode} disabled={busy}>
                {copied ? 'Código copiado' : 'Copiar código Pix'}
              </Button>
            ) : null}

            {phase === 'expired' || phase === 'failed' ? (
              <Button variant="contained" onClick={regenerate} disabled={busy}>
                {busy ? 'Gerando...' : 'Gerar novo Pix'}
              </Button>
            ) : null}

            <p className="pix-pay__hint">{texts.hint}</p>
            <p className="pix-pay__footer">Pagamento processado pelo Mercado Pago.</p>
            <button type="button" className="pix-pay__close" onClick={onClose}>Fechar</button>
          </>
        )}
      </div>
    </Dialog>
  );
}
