import React, { useCallback, useEffect, useState } from 'react';
import { Button, CircularProgress, Skeleton } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import PriorityHighIcon from '@mui/icons-material/PriorityHigh';
import CreditCardOutlinedIcon from '@mui/icons-material/CreditCardOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import BoltOutlinedIcon from '@mui/icons-material/BoltOutlined';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import CheckIcon from '@mui/icons-material/Check';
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
import {
  ACCESS_POLL_MS,
  REACTIVATION_REDIRECT_MS,
  chargeRows,
  clearPayReturn,
  readPayReturn,
  rememberPayReturn,
  selectPendingCharge,
  supportWhatsAppUrl,
} from './subscriptionBlockedModel';
import './SubscriptionBlocked.css';

const BENEFITS = [
  { icon: LockOutlinedIcon, label: 'Novos pedidos', detail: 'Volte a receber pedidos normalmente.' },
  { icon: BoltOutlinedIcon, label: 'Operação completa', detail: 'Recupere o acesso às funcionalidades.' },
  { icon: ShieldOutlinedIcon, label: 'Dados preservados', detail: 'Mantenha seu histórico e configurações.' },
];

function limitedLinks(user) {
  if (isStoreAdmin(user)) {
    return [
      {
        to: `${PATHS.APP_CONFIGURACOES}/empresa#mensalidades`,
        label: 'Regularizar mensalidade',
        icon: 'pay',
        primary: true,
      },
      { to: PATHS.APP_DASHBOARD, label: 'Consultar minha loja', icon: 'store' },
      { to: PATHS.APP_ATENDIMENTO, label: 'Concluir pedidos em andamento', icon: 'orders' },
    ];
  }
  if (user?.role === ROLES.KITCHEN) {
    return [{ to: PATHS.APP_COZINHA, label: 'Consultar e concluir pedidos em andamento', icon: 'orders' }];
  }
  if (user?.role === ROLES.CASHIER) {
    return [{ to: PATHS.APP_ATENDIMENTO, label: 'Consultar e concluir pedidos em andamento', icon: 'orders' }];
  }
  if (user?.role === ROLES.WAITER) {
    return [{ to: PATHS.APP_GARCOM, label: 'Consultar e concluir pedidos em andamento', icon: 'orders' }];
  }
  return [];
}

function ActionIcon({ name }) {
  if (name === 'pay') return <CreditCardOutlinedIcon fontSize="small" aria-hidden="true" />;
  if (name === 'store') return <StorefrontOutlinedIcon fontSize="small" aria-hidden="true" />;
  return <FormatListBulletedIcon fontSize="small" aria-hidden="true" />;
}

function BillingFacts({ state, charge }) {
  if (state === 'idle') return null;

  if (state === 'loading') {
    return (
      <div className="blocked-facts" aria-busy="true" aria-label="Carregando dados da mensalidade">
        <Skeleton height={18} width="70%" />
        <Skeleton height={18} width="55%" />
        <Skeleton height={32} width="40%" />
        <Skeleton height={18} width="60%" />
      </div>
    );
  }

  const rows = chargeRows(charge);
  if (state === 'error' || rows.length === 0) {
    return (
      <p className="blocked-facts__fallback" role="status">
        Não foi possível carregar os dados da mensalidade. As ações abaixo continuam disponíveis.
      </p>
    );
  }

  return (
    <section className="blocked-facts" aria-label="Mensalidade pendente">
      <dl className="blocked-facts__list">
        {rows.map((row) => (
          <div
            key={row.id}
            className={row.emphasis ? 'blocked-facts__row blocked-facts__row--amount' : 'blocked-facts__row'}
          >
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
      {charge.openCount > 1 ? (
        <p className="blocked-facts__more">
          {`Há ${charge.openCount} mensalidades em aberto. O valor é o da cobrança disponível para pagamento.`}
        </p>
      ) : null}
    </section>
  );
}

export default function SubscriptionBlocked() {
  const navigate = useNavigate();
  const [user, setUser] = useState(() => getCurrentUser());
  const [billingState, setBillingState] = useState(() => (
    isStoreAdmin(getCurrentUser()) && isLimitedSubscription(getCurrentUser()) ? 'loading' : 'idle'
  ));
  const [charge, setCharge] = useState(null);
  const [reactivated, setReactivated] = useState(false);
  const [awaitingPayment, setAwaitingPayment] = useState(() => readPayReturn());
  const [confirming, setConfirming] = useState(() => readPayReturn());

  const limited = isLimitedSubscription(user);
  const admin = isStoreAdmin(user);
  const links = limited ? limitedLinks(user) : [];
  const pendingConfirmation = awaitingPayment || Boolean(charge?.pendingConfirmation);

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
      setConfirming(false);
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
    let alive = true;
    refreshAccess()
      .catch(() => {})
      .finally(() => {
        if (!alive) return;
        setConfirming((current) => (current ? false : current));
      });
    return () => {
      alive = false;
    };
  }, [refreshAccess]);

  useEffect(() => {
    if (!admin || !limited || reactivated) return undefined;
    let alive = true;
    setBillingState((current) => (current === 'loading' ? current : 'loading'));
    Promise.allSettled([
      axios.get('/api/billing/subscription'),
      axios.get('/api/billing/subscription/invoices'),
    ]).then(([subscriptionResult, invoiceResult]) => {
      if (!alive) return;
      const subscription = subscriptionResult.status === 'fulfilled' ? subscriptionResult.value?.data : null;
      const invoices = invoiceResult.status === 'fulfilled' ? invoiceResult.value?.data : null;
      if (!subscription && !invoices) {
        setCharge(null);
        setBillingState('error');
        return;
      }
      setCharge(selectPendingCharge(subscription, invoices));
      setBillingState('ready');
    });
    return () => {
      alive = false;
    };
  }, [admin, limited, reactivated]);

  useEffect(() => {
    if (reactivated || (!awaitingPayment && !charge?.pendingConfirmation)) return undefined;
    const timer = window.setInterval(() => {
      refreshAccess().catch(() => {});
    }, ACCESS_POLL_MS);
    return () => window.clearInterval(timer);
  }, [awaitingPayment, charge?.pendingConfirmation, reactivated, refreshAccess]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        refreshAccess().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refreshAccess]);

  useEffect(() => {
    if (!reactivated) return undefined;
    const timer = window.setTimeout(() => {
      navigate(getPostLoginPath(getCurrentUser()));
    }, REACTIVATION_REDIRECT_MS);
    return () => window.clearTimeout(timer);
  }, [reactivated, navigate]);

  const handleLogout = () => {
    logout();
    navigate(PATHS.LOGIN);
  };

  const handlePayClick = () => {
    rememberPayReturn();
    setAwaitingPayment(true);
  };

  return (
    <main className="blocked-page">
      <div className="blocked-page__glow blocked-page__glow--left" aria-hidden="true" />
      <div className="blocked-page__glow blocked-page__glow--right" aria-hidden="true" />
      <div className="blocked-page__toggle">
        <ThemeToggleButton className="header-theme-toggle" />
      </div>

      <div className="blocked-stage">
        <header className="blocked-brand">
          <WeperMark size={40} />
          <p className="blocked-brand__slogan">Do pedido ao resultado</p>
        </header>

        <section className="blocked-card" aria-live="polite">
          {reactivated ? (
            <>
              <div className="blocked-status blocked-status--success" aria-hidden="true">
                <CheckIcon />
              </div>
              <h1>Sua assinatura foi reativada!</h1>
              <p className="blocked-lead">
                Tudo pronto para continuar suas operações. Desejamos ótimas vendas!
              </p>
              <div className="blocked-actions">
                <Button
                  className="blocked-btn blocked-btn--primary"
                  variant="contained"
                  onClick={() => navigate(getPostLoginPath(getCurrentUser()))}
                >
                  <span className="blocked-btn__label">Ir para o painel</span>
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="blocked-status" aria-hidden="true">
                <CalendarMonthOutlinedIcon />
                <span className="blocked-status__dot">
                  <PriorityHighIcon sx={{ fontSize: 11 }} />
                </span>
              </div>
              <h1>{limited ? 'Sua assinatura está temporariamente suspensa' : 'Assinatura indisponível'}</h1>
              <p className="blocked-lead">
                {limited
                  ? 'Identificamos uma mensalidade pendente. Para continuar recebendo novos pedidos e utilizando todas as funcionalidades da Weper, regularize sua assinatura.'
                  : 'Entre em contato com o administrador para regularizar sua assinatura.'}
              </p>
              {limited ? (
                <p className="blocked-keep">
                  Seus produtos, configurações e histórico de vendas continuam preservados.
                </p>
              ) : null}
              {limited && !admin ? (
                <p className="blocked-admin-note">
                  A regularização da mensalidade fica com o administrador da loja.
                </p>
              ) : null}

              {limited && admin ? <BillingFacts state={billingState} charge={charge} /> : null}

              {limited ? (
                <p className="blocked-note">
                  <BoltOutlinedIcon fontSize="small" aria-hidden="true" />
                  <span>Seu acesso será restabelecido automaticamente após a confirmação do pagamento.</span>
                </p>
              ) : null}

              {limited && pendingConfirmation ? (
                <p className="blocked-pending" role="status">
                  <InfoOutlinedIcon fontSize="small" aria-hidden="true" />
                  <span>
                    Seu pagamento ainda está em confirmação. O acesso volta somente quando a Weper confirmar a compensação.
                  </span>
                </p>
              ) : null}

              {limited ? (
                <ul className="blocked-benefits">
                  {BENEFITS.map((benefit) => {
                    const Icon = benefit.icon;
                    return (
                      <li key={benefit.label}>
                        <Icon fontSize="small" aria-hidden="true" />
                        <span>
                          {benefit.label}
                          <small>{benefit.detail}</small>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : null}

              {links.length > 0 ? (
                <div className="blocked-actions">
                  {links.map((link) => (
                    <Button
                      key={link.to}
                      className={link.primary ? 'blocked-btn blocked-btn--primary' : 'blocked-btn blocked-btn--secondary'}
                      component={Link}
                      to={link.to}
                      variant={link.primary ? 'contained' : 'outlined'}
                      disabled={Boolean(link.primary && confirming)}
                      aria-busy={Boolean(link.primary && confirming)}
                      onClick={link.primary ? handlePayClick : undefined}
                    >
                      {link.primary && confirming ? (
                        <CircularProgress size={16} sx={{ color: '#fff' }} aria-hidden="true" />
                      ) : (
                        <ActionIcon name={link.icon} />
                      )}
                      <span className="blocked-btn__label">
                        {link.primary && confirming ? 'Confirmando pagamento…' : link.label}
                      </span>
                      {link.primary ? <ArrowForwardIcon fontSize="small" aria-hidden="true" /> : null}
                    </Button>
                  ))}
                </div>
              ) : null}

              <div className="blocked-support">
                <h2>Precisa de ajuda?</h2>
                <p>
                  Nossa equipe está disponível 24 horas para ajudar você a regularizar sua assinatura e retomar suas operações.
                </p>
                <a
                  className="blocked-support__link"
                  href={supportWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <WhatsAppIcon fontSize="small" aria-hidden="true" />
                  Falar com o suporte
                </a>
              </div>

              <Button className="blocked-logout" variant="text" onClick={handleLogout} startIcon={<LogoutOutlinedIcon />}>
                Sair da conta
              </Button>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
