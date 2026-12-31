import { useState } from 'react';
import { addonErrorMessage, announceAddonChange, contractAddon } from '../../../services/addonService';

/** Situação e ações da contratação. Os valores vêm do servidor; aqui só se confirma o que foi exibido. */
export function useConnectContract(addon, onChange) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [payOpen, setPayOpen] = useState(false);
  const quote = addon?.quote;
  const renewal = addon?.renewal;
  const contract = addon?.contract;
  const checkout = addon?.checkout;
  const pending = contract?.status === 'PENDING_PAYMENT';
  const suspended = contract?.status === 'SUSPENDED';
  const reviewing = pending && checkout?.status === 'REVIEW';
  const renewalRequested = pending && !checkout?.pix && checkout?.status !== 'OPEN';
  const canPayNow = Boolean(quote?.available && !reviewing);
  const canRenew = Boolean(renewal?.available && !renewalRequested && !reviewing);

  async function submit(mode, expectedAmount) {
    if (busy) return;
    setBusy(mode);
    setError('');
    try {
      const next = await contractAddon({ mode, expectedAmount });
      onChange?.(next);
      if (mode === 'NOW') setPayOpen(true);
    } catch (requestError) {
      setError(addonErrorMessage(requestError, 'Não foi possível concluir agora. Nada foi cobrado. Tente de novo.'));
      // O valor pode ter mudado de um dia para o outro: busca o atual antes da próxima tentativa.
      announceAddonChange();
    } finally {
      setBusy('');
    }
  }

  return {
    quote,
    renewal,
    checkout,
    suspended,
    reviewing,
    renewalRequested,
    canPayNow,
    canRenew,
    awaitingPix: Boolean(pending && checkout?.pix && checkout?.status === 'OPEN'),
    // Sem cotação nem renovação, a consulta falhou: a tela não inventa valor.
    unknownAmounts: !quote && !renewal,
    busy,
    error,
    payOpen,
    payNow: () => submit('NOW', quote.amount),
    includeInRenewal: () => submit('RENEWAL', renewal.total),
    closePay: () => { setPayOpen(false); announceAddonChange(); },
    retry: announceAddonChange,
  };
}
