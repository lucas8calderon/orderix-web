import React, { useCallback, useEffect, useState } from 'react';
import { Button, Dialog, Menu, MenuItem } from '@mui/material';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import axios from 'axios';
import '../../../../services/apiConfig';
import { getCurrentUser } from '../../../../services/authService';
import { getToken, saveSession } from '../../../../services/session';
import { SubscriptionPixPayModal } from '../../../billing/SubscriptionPixPayModal';
import { AddonSection } from '../../../billing/addons/AddonSection';
import { RenewalOfferDialog } from '../../../billing/addons/RenewalOfferDialog';
import { useRenewalCheckout } from '../../../billing/addons/useRenewalCheckout';
import { useWeperConnect } from '../../../../services/addonService';
import {
  attentionCopy,
  canPay,
  formatDateTime,
  formatDay,
  formatMoney,
  payableInstallment,
  previewInstallments,
} from '../../../billing/subscriptionBillingModel';
import './SubscriptionBillingCenter.css';

const STORE_ADMIN_ROLES = new Set(['ADMIN', 'STORE_ADMIN']);

function errorMessage(error, fallback) {
  const message = error?.response?.data?.message;
  return typeof message === 'string' && message.trim() ? message : fallback;
}

export function SubscriptionBillingCenter() {
  const role = getCurrentUser()?.role;
  const [center, setCenter] = useState(null);
  const [error, setError] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState(null);
  const [payOpen, setPayOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [confirmResume, setConfirmResume] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const response = await axios.get('/api/billing/subscription/center');
    setCenter(response?.data || null);
    return response?.data;
  }, []);

  useEffect(() => {
    if (!STORE_ADMIN_ROLES.has(role)) return undefined;
    let alive = true;
    load().catch(() => {
      if (alive) setError('Não foi possível carregar a assinatura agora.');
    });
    return () => {
      alive = false;
    };
  }, [role, load]);

  const { addon, setAddon, refresh: refreshAddon } = useWeperConnect(STORE_ADMIN_ROLES.has(role));
  const openPayment = useCallback(() => setPayOpen(true), []);
  const renewal = useRenewalCheckout({ addon, reload: load, openPayment });

  if (!STORE_ADMIN_ROLES.has(role)) return null;

  const banner = attentionCopy(center);
  const payable = canPay(center);
  const invoice = payableInstallment(center);
  const rows = center?.installments || [];
  const visible = showAll ? [...rows].sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || ''))) : previewInstallments(rows);
  const price = formatMoney(center?.price);
  const canResume = Boolean(center?.renewalResumeSupported) && !payable;
  const contract = addon?.contract;
  // Entra na próxima mensalidade: módulo ativo que renova, ou o que a loja deixou para a renovação.
  const moduleRenews = Boolean(contract?.autoRenew)
    && (contract.status === 'ACTIVE' || (contract.status === 'PENDING_PAYMENT' && !addon.checkout));

  async function refreshAccess() {
    try {
      const response = await axios.get('/api/auth/me');
      const token = getToken();
      if (token && response?.data) {
        saveSession(token, { ...(getCurrentUser() || {}), ...response.data });
      }
    } catch {
      // O acesso continua valendo a próxima navegação, quando o backend for consultado de novo.
    }
    await load().catch(() => {});
    await refreshAddon();
  }

  async function cancelRenewal() {
    if (canceling) return;
    setCanceling(true);
    setError('');
    setNotice('');
    try {
      await axios.post('/api/billing/subscription/cancel');
      setConfirmCancel(false);
      await load();
      await refreshAddon();
    } catch (requestError) {
      setError(errorMessage(requestError, 'Não foi possível encerrar a renovação. Tente de novo.'));
    } finally {
      setCanceling(false);
    }
  }

  async function resumeRenewal() {
    if (resuming) return;
    setResuming(true);
    setError('');
    try {
      await axios.post('/api/billing/subscription/resume');
      setConfirmResume(false);
      setNotice('Renovação reativada. O Pix da próxima mensalidade aparece aqui alguns dias antes do vencimento.');
      await load().catch(() => {});
      await refreshAddon();
    } catch (requestError) {
      setError(errorMessage(requestError, 'Não foi possível reativar a renovação. Tente de novo.'));
    } finally {
      setResuming(false);
    }
  }

  return (
    <section className="billing-center" id="mensalidades" aria-label="Assinatura da loja">
      {banner ? (
        <div className={`billing-banner billing-banner--${banner.tone}`} role="status">
          <span className="billing-banner__icon" aria-hidden="true"><AccessTimeIcon /></span>
          <div className="billing-banner__copy">
            <h2>{banner.title}</h2>
            <p>{center?.cardNotice || banner.description}</p>
          </div>
          {payable && banner.action ? (
            <Button variant="contained" onClick={renewal.start}>{banner.action}</Button>
          ) : null}
          {canResume ? (
            <Button variant="contained" onClick={() => { setError(''); setConfirmResume(true); }}>Reativar renovação</Button>
          ) : null}
        </div>
      ) : null}

      {notice ? <p className="billing-center__notice" role="status">{notice}</p> : null}
      {error && !confirmResume ? <p className="billing-center__error" role="alert">{error}</p> : null}

      <div className="billing-grid">
        <article className="billing-card">
          <header className="billing-card__header">
            <h2>Sua assinatura</h2>
            {!center?.renewalCanceled ? (
              <button type="button" className="billing-text-button" onClick={(event) => setMenuAnchor(event.currentTarget)}>
                Gerenciar
              </button>
            ) : null}
          </header>
          {center ? (
            <>
              {center.planLabel ? <p className="billing-plan">{center.planLabel}</p> : null}
              {price ? <p className="billing-price">{price}<span>/mês</span></p> : null}
              <dl className="billing-facts">
                <div><dt>Forma de cobrança</dt><dd>{center.billingMethodLabel}</dd></div>
                <div><dt>Renovação</dt><dd>{center.automaticRenewal ? 'Automática' : 'Manual'}</dd></div>
                <div><dt>{center.nextChargeLabel}</dt><dd>{formatDay(center.nextChargeDate)}</dd></div>
                <div><dt>Situação</dt><dd>{center.situation}</dd></div>
              </dl>
            </>
          ) : (
            <p className="billing-muted">Carregando assinatura...</p>
          )}
        </article>

        <article className="billing-card">
          <header className="billing-card__header">
            <div>
              <h2>Histórico de mensalidades</h2>
              <p className="billing-muted">Acompanhe o status dos seus pagamentos.</p>
            </div>
          </header>
          {visible.length === 0 ? (
            <p className="billing-muted">Nenhuma mensalidade registrada ainda.</p>
          ) : (
            <ul className="billing-history">
              {visible.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={item.needsAttention ? 'billing-row billing-row--attention' : 'billing-row'}
                    onClick={() => setSelected(item)}
                  >
                    <span>{item.competenceLabel}</span>
                    <span>{formatMoney(item.amount) || '—'}</span>
                    <span className={`billing-status billing-status--${String(item.status || '').toLowerCase()}`}>
                      {item.statusLabel}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {rows.length > 3 ? (
            <button type="button" className="billing-text-button" onClick={() => setShowAll((current) => !current)}>
              {showAll ? 'Ver menos' : 'Ver histórico completo'}
            </button>
          ) : null}
        </article>
      </div>

      <AddonSection
        addon={addon}
        onChange={(next) => {
          setAddon(next);
          load().catch(() => {});
        }}
      />
      <RenewalOfferDialog {...renewal.offerProps} />

      <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
        <MenuItem onClick={() => { setMenuAnchor(null); setConfirmCancel(true); }}>Cancelar renovação</MenuItem>
      </Menu>

      <Dialog open={confirmCancel} onClose={() => setConfirmCancel(false)} aria-labelledby="cancel-renewal-title">
        <div className="billing-dialog">
          <h2 id="cancel-renewal-title">Encerrar renovação</h2>
          <p>A renovação para agora. O acesso continua até o fim do ciclo pago. Esta ação não suspende a loja.</p>
          <div className="billing-dialog__actions">
            <Button variant="text" disabled={canceling} onClick={() => setConfirmCancel(false)}>Manter renovação</Button>
            <Button variant="contained" disabled={canceling} onClick={cancelRenewal}>Encerrar renovação</Button>
          </div>
        </div>
      </Dialog>

      <Dialog open={confirmResume} onClose={resuming ? undefined : () => setConfirmResume(false)} aria-labelledby="resume-renewal-title">
        <div className="billing-dialog">
          <h2 id="resume-renewal-title">Reativar renovação</h2>
          <p>
            Nada é cobrado agora. A próxima mensalidade vence em {formatDay(center?.nextChargeDate)}
            {price ? `, no valor de ${price}` : ''}
            {moduleRenews ? ` mais ${formatMoney(contract.monthlyPrice)} do Weper Connect` : ''}.
            O Pix aparece nesta página alguns dias antes.
          </p>
          {contract?.status === 'CANCEL_AT_PERIOD_END' ? (
            <p>O Weper Connect continua com o encerramento marcado. Para mantê-lo, reative também em Módulos adicionais.</p>
          ) : null}
          {error ? <p className="billing-center__error" role="alert">{error}</p> : null}
          <div className="billing-dialog__actions">
            <Button variant="text" disabled={resuming} onClick={() => setConfirmResume(false)}>Voltar</Button>
            <Button variant="contained" disabled={resuming} onClick={resumeRenewal}>Reativar renovação</Button>
          </div>
        </div>
      </Dialog>

      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} aria-labelledby="invoice-detail-title">
        {selected ? (
          <div className="billing-dialog">
            <h2 id="invoice-detail-title">{selected.competenceLabel}</h2>
            <dl className="billing-facts">
              <div><dt>Vencimento</dt><dd>{formatDay(selected.dueDate)}</dd></div>
              <div><dt>Valor</dt><dd>{formatMoney(selected.amount) || '—'}</dd></div>
              <div><dt>Pagamento</dt><dd>{selected.paidAt ? formatDateTime(selected.paidAt) : '—'}</dd></div>
              <div><dt>Forma de pagamento</dt><dd>{selected.paymentMethod || '—'}</dd></div>
              <div><dt>Situação</dt><dd>{selected.statusLabel}</dd></div>
              {selected.receipt ? <div><dt>Comprovante</dt><dd>{selected.receipt}</dd></div> : null}
            </dl>
            <div className="billing-dialog__actions">
              <Button variant="text" onClick={() => setSelected(null)}>Fechar</Button>
            </div>
          </div>
        ) : null}
      </Dialog>

      <SubscriptionPixPayModal
        open={payOpen}
        invoiceId={center?.payableInvoiceId}
        competenceLabel={invoice?.competenceLabel}
        amount={invoice?.amount}
        onClose={() => setPayOpen(false)}
        onPaid={() => {
          setPayOpen(false);
          refreshAccess();
        }}
      />
    </section>
  );
}
