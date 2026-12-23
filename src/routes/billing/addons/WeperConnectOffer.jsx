import React, { useState } from 'react';
import { Button } from '@mui/material';
import {
  addonErrorMessage, announceAddonChange, contractAddon, getAddonCheckout,
} from '../../../services/addonService';
import { formatDay, formatMoney } from '../subscriptionBillingModel';
import { SubscriptionPixPayModal } from '../SubscriptionPixPayModal';
import { ConnectFeatures, ConnectLines } from './ConnectFeatures';
import { CHANNEL_NOTE, monthly } from './weperConnectModel';
import './WeperConnect.css';

const PIX_TEXTS = {
  title: 'Ativar Weper Connect',
  image: 'QR Code Pix do Weper Connect',
  hint: 'Cobrança única. O módulo é liberado assim que o pagamento for confirmado.',
  processing: 'Recebemos seu pagamento e estamos conferindo a ativação. Nossa equipe acompanha.',
  confirmedTitle: 'Weper Connect ativado!',
  confirmedText: 'WhatsApp e integrações já estão liberados para a sua loja.',
  confirmedAction: 'Começar a usar',
};

/**
 * Tela comercial do módulo. Aparece no lugar do WhatsApp e das Integrações quando a loja não tem acesso,
 * e em Minha assinatura. Todos os valores vêm do servidor.
 */
export function WeperConnectOffer({ addon, onChange, onBrowse, headingLevel: Heading = 'h1' }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [payOpen, setPayOpen] = useState(false);
  const quote = addon?.quote;
  const renewal = addon?.renewal;
  const contract = addon?.contract;
  const suspended = contract?.status === 'SUSPENDED';
  const renewalRequested = contract?.status === 'PENDING_PAYMENT' && !addon?.checkout?.pix
    && addon?.checkout?.status !== 'OPEN';
  const reviewing = addon?.checkout?.status === 'REVIEW' && contract?.status === 'PENDING_PAYMENT';

  async function contractWith(mode, expectedAmount) {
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

  if (!addon) return null;

  return (
    <section className="connect-offer" aria-label="Weper Connect">
      <header>
        <Heading>Desbloqueie todo o potencial da sua loja.</Heading>
        <p className="connect-text">
          Automatize seu atendimento e centralize seus canais de vendas com o Weper Connect.
        </p>
      </header>

      <div className="connect-offer__layout">
        <div>
          <ConnectFeatures />
          <p className="connect-note" style={{ marginTop: 20 }}>{CHANNEL_NOTE}</p>
        </div>

        <aside className="connect-summary" aria-label="Resumo da contratação">
          <h2>Weper Connect</h2>
          <ConnectLines
            rows={[
              ['Valor mensal', monthly(addon.monthlyPrice)],
              ...(quote?.available ? [
                ['Válido até', formatDay(quote.cycleEnd)],
                ['Próxima renovação', formatMoney(renewal?.total)],
              ] : []),
            ]}
            total={quote?.available ? ['Hoje, proporcional', formatMoney(quote.amount)] : null}
          />

          {quote?.available ? (
            <p className="connect-note">
              O valor proporcional é uma cobrança única, por {quote.remainingDays} de {quote.cycleDays} dias. Depois, o módulo
              entra na mesma renovação da sua assinatura. O vencimento não muda.
            </p>
          ) : null}
          {suspended ? <p className="connect-note">O módulo está suspenso nesta loja. Fale com o suporte da Weper.</p> : null}
          {reviewing ? <p className="connect-note" role="status">{PIX_TEXTS.processing}</p> : null}
          {renewalRequested && !reviewing ? (
            <p className="connect-note" role="status">
              O módulo está na sua próxima renovação, em {formatDay(renewal?.date)}. Ele é liberado quando ela for paga.
            </p>
          ) : null}
          {!quote?.available && !renewal?.available && !suspended ? (
            <p className="connect-note">{quote?.unavailableReason}</p>
          ) : null}
          {!quote?.available && renewal?.available && !renewalRequested ? (
            <p className="connect-note">
              {quote?.unavailableReason} Próxima renovação em {formatDay(renewal.date)}: {formatMoney(renewal.total)}.
            </p>
          ) : null}
          {error ? <p className="connect-error" role="alert">{error}</p> : null}

          <div className="connect-actions">
            {quote?.available && !reviewing ? (
              <Button variant="contained" disabled={Boolean(busy)} onClick={() => contractWith('NOW', quote.amount)}>
                {busy === 'NOW' ? 'Gerando o Pix...' : 'Ativar Weper Connect'}
              </Button>
            ) : null}
            {renewal?.available && !renewalRequested && !reviewing ? (
              <Button
                variant={quote?.available ? 'text' : 'contained'}
                disabled={Boolean(busy)}
                onClick={() => contractWith('RENEWAL', renewal.total)}
              >
                {busy === 'RENEWAL' ? 'Incluindo...' : 'Incluir só na próxima renovação'}
              </Button>
            ) : null}
            {onBrowse ? <Button variant="text" onClick={onBrowse}>Consultar histórico e configurações</Button> : null}
          </div>
          {quote?.available ? (
            <p className="connect-note">Pagamento por Pix. Sem fidelidade: você cancela só o módulo quando quiser.</p>
          ) : null}
        </aside>
      </div>

      <SubscriptionPixPayModal
        open={payOpen}
        invoiceId={addon.checkout?.id}
        amount={addon.checkout?.amount}
        texts={PIX_TEXTS}
        source={{
          generate: async () => {
            const current = await getAddonCheckout();
            if (current.checkout?.pix || current.checkout?.status !== 'OPEN') return current.checkout;
            return (await contractAddon({ mode: 'NOW', expectedAmount: current.quote.amount })).checkout;
          },
          read: async () => (await getAddonCheckout()).checkout,
        }}
        onClose={() => { setPayOpen(false); announceAddonChange(); }}
        onPaid={() => { setPayOpen(false); announceAddonChange(); }}
      />
    </section>
  );
}
