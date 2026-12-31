import React, { useCallback, useEffect, useState } from 'react';
import { Button } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import '../../services/apiConfig';
import { logout, getCurrentUser } from '../../services/authService';
import { getToken, saveSession } from '../../services/session';
import {
  getPostLoginPath,
  isLimitedSubscription,
  isStoreAdmin,
  isSubscriptionActive,
  PATHS,
  ROLES,
} from '../../services/accessControl';
import { ThemeToggleButton } from '../../commons/components/ThemeToggleButton';
import { WeperMark } from '../home/components/WeperMark';
import { SubscriptionPixPayModal } from '../billing/SubscriptionPixPayModal';
import { RenewalOfferDialog } from '../billing/addons/RenewalOfferDialog';
import { useRenewalCheckout } from '../billing/addons/useRenewalCheckout';
import { useWeperConnect } from '../../services/addonService';
import { canPay, formatMoney, payableInstallment } from '../billing/subscriptionBillingModel';
import {
  ACCESS_POLL_MS,
  REACTIVATION_REDIRECT_MS,
  clearPayReturn,
  readPayReturn,
  rememberPayReturn,
  supportWhatsAppUrl,
} from './subscriptionBlockedModel';
import './SubscriptionBlocked.css';

function secondaryLinks(user) {
  if (isStoreAdmin(user)) {
    return [
      { to: PATHS.APP_DASHBOARD, label: 'Consultar minha loja' },
      { to: PATHS.APP_ATENDIMENTO, label: 'Concluir pedidos em andamento' },
    ];
  }
  if (user?.role === ROLES.KITCHEN) {
    return [{ to: PATHS.APP_COZINHA, label: 'Consultar e concluir pedidos em andamento' }];
  }
  if (user?.role === ROLES.CASHIER || user?.role === ROLES.WAITER) {
    return [{ to: user.role === ROLES.WAITER ? PATHS.APP_GARCOM : PATHS.APP_ATENDIMENTO, label: 'Consultar e concluir pedidos em andamento' }];
  }
  return [];
}

export default function SubscriptionBlocked() {
  const navigate = useNavigate();
  const [user, setUser] = useState(() => getCurrentUser());
  const [center, setCenter] = useState(null);
  const [billingState, setBillingState] = useState(() => (
    isStoreAdmin(getCurrentUser()) && isLimitedSubscription(getCurrentUser()) ? 'loading' : 'idle'
  ));
  const [reactivated, setReactivated] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [awaitingPayment, setAwaitingPayment] = useState(() => readPayReturn());

  const limited = isLimitedSubscription(user);
  const admin = isStoreAdmin(user);
  const links = limited ? secondaryLinks(user) : [];
  const invoice = payableInstallment(center);
  const payable = canPay(center);
  const attention = (center?.installments || []).find((item) => item.needsAttention) || invoice;
  const amount = formatMoney(attention?.amount ?? center?.price);
  const competence = attention?.competenceLabel;

  const applyProfile = useCallback((profile) => {
    if (!profile) return false;
    const token = getToken();
    const next = { ...(getCurrentUser() || {}), ...profile };
    if (token) saveSession(token, next);
    setUser((current) => {
      const previous = current || {};
      if (
        previous.subscriptionActive === next.subscriptionActive
        && previous.subscriptionStatus === next.subscriptionStatus
        && previous.role === next.role
      ) {
        return current;
      }
      return next;
    });
    if (isSubscriptionActive(next)) {
      clearPayReturn();
      setAwaitingPayment(false);
      setPayOpen(false);
      setReactivated(true);
      return true;
    }
    return false;
  }, []);

  const refreshAccess = useCallback(async () => {
    const response = await axios.get('/api/auth/me');
    return applyProfile(response?.data);
  }, [applyProfile]);

  useEffect(() => {
    refreshAccess().catch(() => {});
  }, [refreshAccess]);

  useEffect(() => {
    if (!admin || !limited || reactivated) return undefined;
    let alive = true;
    setBillingState('loading');
    axios.get('/api/billing/subscription/center')
      .then((response) => {
        if (!alive) return;
        setCenter(response?.data || null);
        setBillingState('ready');
      })
      .catch(() => {
        if (!alive) return;
        setCenter(null);
        setBillingState('error');
      });
    return () => {
      alive = false;
    };
  }, [admin, limited, reactivated]);

  useEffect(() => {
    if (reactivated || (!awaitingPayment && !payOpen)) return undefined;
    const timer = window.setInterval(() => {
      refreshAccess().catch(() => {});
    }, ACCESS_POLL_MS);
    return () => window.clearInterval(timer);
  }, [awaitingPayment, payOpen, reactivated, refreshAccess]);

  useEffect(() => {
    if (!reactivated) return undefined;
    const timer = window.setTimeout(() => {
      navigate(getPostLoginPath(getCurrentUser()));
    }, REACTIVATION_REDIRECT_MS);
    return () => window.clearTimeout(timer);
  }, [reactivated, navigate]);

  const { addon } = useWeperConnect(Boolean(admin && limited));
  const openPayment = useCallback(() => {
    rememberPayReturn();
    setAwaitingPayment(true);
    setPayOpen(true);
  }, []);
  const reloadCenter = useCallback(async () => {
    const response = await axios.get('/api/billing/subscription/center');
    setCenter(response?.data || null);
  }, []);
  const renewal = useRenewalCheckout({ addon, reload: reloadCenter, openPayment });

  return (
    <main className="blocked-page">
      <div className="blocked-page__toggle">
        <ThemeToggleButton className="header-theme-toggle" />
      </div>
      <section className="blocked-card" aria-live="polite">
        <WeperMark size={40} />
        {reactivated ? (
          <>
            <h1>Pagamento confirmado!</h1>
            <p>Sua assinatura foi regularizada e você já pode voltar a utilizar todos os recursos da Weper.</p>
            <Button variant="contained" onClick={() => navigate(getPostLoginPath(getCurrentUser()))}>
              Continuar utilizando a Weper
            </Button>
          </>
        ) : (
          <>
            <h1>{limited ? 'Sua assinatura está suspensa' : 'Assinatura indisponível'}</h1>
            <p>
              {limited
                ? 'Regularize sua mensalidade para recuperar o acesso completo à plataforma.'
                : 'Entre em contato com o administrador para regularizar sua assinatura.'}
            </p>
            {limited && !admin ? (
              <p className="blocked-note">A regularização da mensalidade fica com o administrador da loja.</p>
            ) : null}
            {limited && admin && billingState === 'error' ? (
              <p className="blocked-note" role="status">
                Não foi possível carregar os dados da mensalidade. As ações abaixo continuam disponíveis.
              </p>
            ) : null}
            {limited && admin && amount ? <p className="blocked-amount">{amount}</p> : null}
            {limited && admin && competence ? <p className="blocked-note">{competence}</p> : null}
            {limited && admin && center?.cardNotice ? <p className="blocked-note">{center.cardNotice}</p> : null}
            {limited && awaitingPayment && !reactivated ? (
              <p className="blocked-note" role="status">
                Seu pagamento ainda está em confirmação. O acesso volta somente quando a Weper confirmar a compensação.
              </p>
            ) : null}
            <div className="blocked-actions">
              {limited && admin && payable ? (
                <Button variant="contained" onClick={renewal.start}>Regularizar assinatura</Button>
              ) : null}
              {limited && admin && billingState === 'error' ? (
                <Button component={Link} to={`${PATHS.APP_CONFIGURACOES}/empresa#mensalidades`} variant="contained">
                  Regularizar assinatura
                </Button>
              ) : null}
              {links.map((link) => (
                <Button key={link.to} component={Link} to={link.to} variant="outlined">{link.label}</Button>
              ))}
            </div>
            <a className="blocked-support" href={supportWhatsAppUrl()} target="_blank" rel="noopener noreferrer">
              Falar com o suporte
            </a>
            <Button variant="text" onClick={() => { logout(); navigate(PATHS.LOGIN); }}>Sair da conta</Button>
          </>
        )}
      </section>
      <RenewalOfferDialog {...renewal.offerProps} />
      <SubscriptionPixPayModal
        open={payOpen}
        invoiceId={center?.payableInvoiceId}
        competenceLabel={invoice?.competenceLabel}
        amount={invoice?.amount}
        onClose={() => setPayOpen(false)}
        onPaid={() => {
          setPayOpen(false);
          refreshAccess().catch(() => {});
        }}
      />
    </main>
  );
}
