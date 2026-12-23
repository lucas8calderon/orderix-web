import React, { useEffect, useState } from 'react';
import { Button, Dialog, Switch } from '@mui/material';
import { addonErrorMessage, contractAddon } from '../../../services/addonService';
import { formatMoney } from '../subscriptionBillingModel';
import { ConnectFeatures, ConnectLines } from './ConnectFeatures';
import { CHANNEL_NOTE } from './weperConnectModel';
import './WeperConnect.css';

/** Oferta única antes de pagar a renovação. Vem desligada: sem marcar, a renovação segue como sempre. */
export function RenewalOfferDialog({ open, addon, onClose, onContinue, onAccepted }) {
  const [selected, setSelected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const renewal = addon?.renewal;

  useEffect(() => {
    if (open) {
      setSelected(false);
      setError('');
    }
  }, [open]);

  async function accept() {
    if (busy || !selected) return;
    setBusy(true);
    setError('');
    try {
      onAccepted(await contractAddon({ mode: 'RENEWAL', expectedAmount: renewal.total }));
    } catch (requestError) {
      setError(addonErrorMessage(requestError, 'Não foi possível incluir o módulo. Sua renovação continua sem ele.'));
    } finally {
      setBusy(false);
    }
  }

  if (!renewal) return null;
  const base = Number(renewal.total) - Number(renewal.addonAmount);

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth PaperProps={{ sx: { maxWidth: 640 } }} aria-labelledby="renewal-offer-title">
      <div className="connect-dialog">
        <header>
          <h2 id="renewal-offer-title">Pronto para vender ainda mais?</h2>
          <p className="connect-text">Automatize seu atendimento e centralize seus canais de vendas com o Weper Connect.</p>
        </header>
        <ConnectFeatures />
        <p className="connect-price">Tudo isso por apenas {formatMoney(renewal.addonAmount)}/mês.</p>
        <label className="connect-toggle">
          <span>
            <strong>Incluir Weper Connect</strong>
            <small>Sem fidelidade. Você cancela só o módulo quando quiser.</small>
          </span>
          <Switch
            checked={selected}
            disabled={busy}
            onChange={(event) => setSelected(event.target.checked)}
            inputProps={{ 'aria-label': 'Incluir Weper Connect na renovação' }}
          />
        </label>
        <ConnectLines
          rows={[
            ['Assinatura principal', formatMoney(base)],
            ...(selected ? [['Weper Connect', formatMoney(renewal.addonAmount)]] : []),
          ]}
          total={['Total da renovação', formatMoney(selected ? renewal.total : base)]}
        />
        <p className="connect-note">{CHANNEL_NOTE}</p>
        {error ? <p className="connect-error" role="alert">{error}</p> : null}
        <div className="connect-dialog__actions">
          <Button variant="text" disabled={busy} onClick={onContinue}>Continuar somente com minha assinatura</Button>
          <Button variant="contained" disabled={busy || !selected} onClick={accept}>
            {busy ? 'Incluindo...' : 'Renovar com Weper Connect'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
