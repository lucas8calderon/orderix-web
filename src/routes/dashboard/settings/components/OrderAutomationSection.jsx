import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Skeleton, Switch, Typography } from '@mui/material';
import {
  BoltOutlined as BoltIcon,
  CheckCircleOutline as CheckIcon,
  ChevronRight as ChevronRightIcon,
} from '@mui/icons-material';
import { SettingsSectionCard } from './SettingsSectionCard';
import { useSwitchStyles } from '../hooks/useSettingsState';
import {
  automationFlowSteps,
  DEFAULT_ORDER_AUTOMATION,
  getOrderAutomation,
  normalizeOrderAutomation,
  updateOrderAutomation,
} from '../../../../services/orderAutomationService';
import './OrderAutomationSection.css';

const OPTIONS = [
  {
    key: 'autoAcceptOrders',
    title: 'Aceitar pedidos automaticamente',
    description: 'Pedidos do delivery entram direto em produção. Pagamento online pendente continua aguardando a confirmação.',
  },
  {
    key: 'deliveryQrEnabled',
    title: 'Atualizar entrega pelo QR Code',
    description: 'A via do motoboy sai com o QR "Iniciar entrega". Ao escanear, o entregador confirma a saída e o cliente é avisado.',
  },
  {
    key: 'deliveryCompletionEnabled',
    title: 'Permitir que o entregador conclua o pedido',
    description: 'No mesmo link, o entregador confirma a entrega e o pedido é finalizado.',
    requires: 'deliveryQrEnabled',
    requiresHint: 'Ative "Atualizar entrega pelo QR Code" para usar esta opção.',
  },
];

function errorMessage(error) {
  return error?.response?.data?.message || 'Não foi possível salvar. Verifique sua conexão e tente novamente.';
}

/** Configurações → Canais e Delivery → Automação de pedidos. Cada troca salva na hora. */
export function OrderAutomationSection() {
  const switchStyles = useSwitchStyles();
  const [settings, setSettings] = useState(DEFAULT_ORDER_AUTOMATION);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ tone: '', text: '' });
  const mounted = useRef(true);

  const load = useCallback(() => {
    setLoading(true);
    setLoadError('');
    getOrderAutomation()
      .then((value) => { if (mounted.current) setSettings(value); })
      .catch(() => { if (mounted.current) setLoadError('Não foi possível carregar a automação de pedidos.'); })
      .finally(() => { if (mounted.current) setLoading(false); });
  }, []);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => { mounted.current = false; };
  }, [load]);

  const toggle = (key) => (event) => {
    if (saving) return;
    const previous = settings;
    const draft = { ...settings, [key]: event.target.checked };
    // Sem QR não há confirmação pelo entregador.
    if (key === 'deliveryQrEnabled' && !event.target.checked) draft.deliveryCompletionEnabled = false;
    const next = normalizeOrderAutomation(draft);
    setSettings(next);
    setSaving(true);
    setStatus({ tone: 'saving', text: 'Salvando…' });
    updateOrderAutomation(next)
      .then((saved) => {
        if (!mounted.current) return;
        setSettings(saved);
        setStatus({ tone: 'success', text: 'Alterações salvas.' });
      })
      .catch((error) => {
        if (!mounted.current) return;
        setSettings(previous);
        setStatus({ tone: 'error', text: errorMessage(error) });
      })
      .finally(() => { if (mounted.current) setSaving(false); });
  };

  const steps = automationFlowSteps(settings);

  return (
    <SettingsSectionCard
      icon={BoltIcon}
      title="Automação de pedidos"
      description="Menos cliques entre o pedido e a entrega. Tudo começa desligado e vale só para esta loja."
      className="order-automation"
    >
      {loadError ? (
        <Alert
          severity="error"
          role="alert"
          action={<button type="button" className="order-automation__retry" onClick={load}>Tentar novamente</button>}
        >
          {loadError}
        </Alert>
      ) : (
        <>
          <ul className="order-automation__options" aria-busy={loading || saving}>
            {OPTIONS.map((option) => {
              const blocked = Boolean(option.requires) && !settings[option.requires];
              const id = `order-automation-${option.key}`;
              return (
                <li key={option.key} className={`order-automation__option${blocked ? ' is-blocked' : ''}`}>
                  <div className="order-automation__text">
                    <Typography component="label" htmlFor={id} className="order-automation__title">{option.title}</Typography>
                    <Typography variant="body2" className="order-automation__description" id={`${id}-description`}>
                      {blocked ? option.requiresHint : option.description}
                    </Typography>
                  </div>
                  {loading ? (
                    <Skeleton variant="rounded" width={46} height={26} aria-hidden />
                  ) : (
                    <Switch
                      id={id}
                      checked={Boolean(settings[option.key])}
                      onChange={toggle(option.key)}
                      disabled={saving || blocked}
                      inputProps={{ 'aria-describedby': `${id}-description` }}
                      sx={switchStyles}
                    />
                  )}
                </li>
              );
            })}
          </ul>

          <Box className="order-automation__status" role="status" aria-live="polite">
            {status.text ? (
              <span className={`order-automation__status-text is-${status.tone}`}>
                {status.tone === 'success' ? <CheckIcon fontSize="inherit" aria-hidden /> : null}
                {status.text}
              </span>
            ) : null}
          </Box>

          <section className="order-automation__preview" aria-label="Prévia do fluxo do pedido">
            <Typography component="h3" className="order-automation__preview-title">Como o pedido vai andar</Typography>
            <ol className="order-automation__flow">
              {steps.map((step, index) => (
                <li key={step.id} className="order-automation__step">
                  <span className={`order-automation__chip tone-${step.tone}`}>{step.label}</span>
                  <span className="order-automation__by">{step.by}</span>
                  {index < steps.length - 1 ? <ChevronRightIcon className="order-automation__arrow" aria-hidden /> : null}
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </SettingsSectionCard>
  );
}
