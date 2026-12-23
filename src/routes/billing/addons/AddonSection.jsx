import React, { useState } from 'react';
import { Button, Dialog } from '@mui/material';
import {
  addonErrorMessage, announceAddonChange, cancelAddonRenewal, reactivateAddon,
} from '../../../services/addonService';
import { formatDateTime, formatDay, formatMoney } from '../subscriptionBillingModel';
import { ConnectLines } from './ConnectFeatures';
import { WeperConnectOffer } from './WeperConnectOffer';
import { cancelScheduledText, contractTone, FEATURES, monthly } from './weperConnectModel';
import './WeperConnect.css';

/** Minha assinatura: módulo contratado (ou a oferta) e o que entra na próxima cobrança. */
export function AddonSection({ addon, onChange }) {
  const [confirming, setConfirming] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!addon) return null;
  const { contract, courtesy, nextCharge } = addon;
  const hasModules = Boolean(contract || courtesy || addon.offerAvailable);
  if (!hasModules) return null;
  const scheduled = contract?.status === 'CANCEL_AT_PERIOD_END';
  const pending = contract?.status === 'PENDING_PAYMENT';

  async function run(action, fallback) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      onChange(await action());
      setConfirming(false);
      announceAddonChange();
    } catch (requestError) {
      setError(addonErrorMessage(requestError, fallback));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="billing-grid" id="modulos">
      <article className="billing-card" aria-label="Módulos adicionais">
        <header className="billing-card__header">
          <h2>Módulos adicionais</h2>
          {contract ? (
            <span className={`billing-status billing-status--${contractTone(contract.status)}`}>{contract.statusLabel}</span>
          ) : null}
          {!contract && courtesy ? <span className="billing-status billing-status--paid">Cortesia</span> : null}
        </header>
        <p className="billing-plan">{addon.name}</p>
        <p className="connect-card__features">{FEATURES}</p>

        {contract ? (
          <ConnectLines rows={[
            ['Valor', monthly(contract.monthlyPrice)],
            ['Contratado em', formatDateTime(contract.contractedAt) || '—'],
            ...(contract.periodEnd ? [['Válido até', formatDay(contract.periodEnd)]] : []),
            ...(pending ? [] : [['Renovação', contract.autoRenew ? 'Junto da assinatura' : 'Cancelada']]),
          ]} />
        ) : null}
        {courtesy ? (
          <p className="billing-muted">
            Liberado pela Weper sem cobrança{courtesy.endsOn ? ` até ${formatDay(courtesy.endsOn)}` : ''}.
          </p>
        ) : null}
        {!contract && !courtesy ? (
          <p className="billing-muted">
            {addon.enforcementStartsOn
              ? `Você usa estes recursos sem cobrança até ${formatDay(addon.enforcementStartsOn)}. Depois, eles passam a fazer parte do módulo, por ${monthly(addon.monthlyPrice)}.`
              : `Automatize seu atendimento e centralize seus canais de vendas por ${monthly(addon.monthlyPrice)}.`}
          </p>
        ) : null}
        {scheduled ? (
          <p className="billing-muted" role="status" style={{ marginTop: 12 }}>
            {cancelScheduledText(contract.cancellationEffectiveAt || contract.periodEnd)}
          </p>
        ) : null}
        {error && !confirming ? <p className="connect-error" role="alert">{error}</p> : null}

        <div className="connect-card__actions">
          {contract?.canReactivate ? (
            <Button
              variant="contained"
              disabled={busy}
              onClick={() => run(() => reactivateAddon(), 'Não foi possível reativar a renovação. Tente de novo.')}
            >
              Reativar renovação
            </Button>
          ) : null}
          {addon.offerAvailable ? (
            <Button variant="contained" onClick={() => setOfferOpen(true)}>
              {pending ? 'Ver pagamento' : 'Conhecer o Weper Connect'}
            </Button>
          ) : null}
          {contract?.canCancelRenewal ? (
            <Button variant="text" disabled={busy} onClick={() => { setError(''); setConfirming(true); }}>
              {pending ? 'Desistir da contratação' : 'Cancelar renovação do módulo'}
            </Button>
          ) : null}
        </div>
      </article>

      {nextCharge ? (
        <article className="billing-card" aria-label="Próxima cobrança">
          <header className="billing-card__header">
            <div>
              <h2>Próxima cobrança</h2>
              <p className="billing-muted">{formatDay(nextCharge.date)}{nextCharge.automatic ? ', cobrada automaticamente' : ''}</p>
            </div>
          </header>
          <ConnectLines
            rows={nextCharge.items.map((item) => [item.label, formatMoney(item.amount)])}
            total={['Total', formatMoney(nextCharge.total)]}
          />
          {addon.syncNotice ? <p className="connect-note" role="status" style={{ marginTop: 12 }}>{addon.syncNotice}</p> : null}
        </article>
      ) : null}

      <Dialog open={confirming} onClose={busy ? undefined : () => setConfirming(false)} PaperProps={{ sx: { maxWidth: 480 } }} aria-labelledby="cancel-addon-title">
        <div className="billing-dialog">
          <h2 id="cancel-addon-title">{pending ? 'Desistir do Weper Connect' : 'Cancelar a renovação do módulo'}</h2>
          <p>
            {pending
              ? 'A contratação é desfeita e nada é cobrado. Sua assinatura principal continua igual.'
              : cancelScheduledText(contract?.periodEnd)}
          </p>
          {!pending ? <p>Suas configurações e integrações continuam salvas.</p> : null}
          {error ? <p className="connect-error" role="alert">{error}</p> : null}
          <div className="billing-dialog__actions">
            <Button variant="text" disabled={busy} onClick={() => setConfirming(false)}>Voltar</Button>
            <Button
              variant="contained"
              disabled={busy}
              onClick={() => run(() => cancelAddonRenewal(), 'Não foi possível cancelar agora. Tente de novo.')}
            >
              {pending ? 'Desistir' : 'Cancelar renovação do módulo'}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog open={offerOpen && addon.offerAvailable} onClose={() => setOfferOpen(false)} fullWidth PaperProps={{ sx: { maxWidth: 960 } }} aria-label="Weper Connect">
        <div className="connect-dialog">
          <WeperConnectOffer addon={addon} onChange={onChange} headingLevel="h2" />
          <div className="connect-dialog__actions"><Button variant="text" onClick={() => setOfferOpen(false)}>Fechar</Button></div>
        </div>
      </Dialog>
    </div>
  );
}
