import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, MenuItem, Skeleton, Switch, TextField, Typography } from '@mui/material';
import { AddShoppingCartOutlined as RecommendIcon } from '@mui/icons-material';
import { SettingsSectionCard } from './SettingsSectionCard';
import { useSwitchStyles } from '../hooks/useSettingsState';
import { getCrossSelling, MAX_ITEMS_OPTIONS, updateCrossSelling } from '../../../../services/crossSelling';
import './OrderAutomationSection.css';

const OPTIONS = [
  {
    key: 'enabled',
    title: 'Venda adicional no carrinho',
    description: 'Recomende produtos complementares durante a compra e incentive seus clientes a adicionarem mais itens ao pedido.',
  },
  { key: 'showInCart', title: 'Exibir no carrinho', description: '"Peça também 😋", entre os itens e o total do pedido.' },
  { key: 'showInProduct', title: 'Exibir nos detalhes do produto', description: '"Combina com", abaixo das opções do produto.' },
  { key: 'showInSelfService', title: 'Exibir no autoatendimento', description: '"Que tal completar seu pedido?", no tablet da loja.' },
];

/** Configurações → Canais e Delivery → Venda adicional. Cada troca salva na hora. */
export function CrossSellingSection() {
  const switchStyles = useSwitchStyles();
  const [settings, setSettings] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ tone: '', text: '' });
  const mounted = useRef(true);

  const load = useCallback(() => {
    setLoadError(false);
    Promise.resolve()
      .then(getCrossSelling)
      .then((value) => { if (mounted.current) setSettings(value); })
      .catch(() => { if (mounted.current) setLoadError(true); });
  }, []);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => { mounted.current = false; };
  }, [load]);

  const change = (patch) => {
    if (saving) return;
    const previous = settings;
    const next = { ...settings, ...patch };
    setSettings(next);
    setSaving(true);
    setStatus({ tone: 'saving', text: 'Salvando…' });
    updateCrossSelling(next)
      .then((saved) => {
        if (!mounted.current) return;
        setSettings(saved);
        setStatus({ tone: 'success', text: 'Alterações salvas.' });
      })
      .catch((error) => {
        if (!mounted.current) return;
        setSettings(previous);
        setStatus({ tone: 'error', text: error?.response?.data?.message || 'Não foi possível salvar. Verifique sua conexão e tente novamente.' });
      })
      .finally(() => { if (mounted.current) setSaving(false); });
  };

  return (
    <SettingsSectionCard
      icon={RecommendIcon}
      title="Venda adicional"
      description="Sugestões discretas para aumentar o valor de cada pedido. Começa desligada e vale só para esta loja."
      className="order-automation"
    >
      {loadError ? (
        <Alert
          severity="error"
          role="alert"
          action={<button type="button" className="order-automation__retry" onClick={load}>Tentar novamente</button>}
        >
          Não foi possível carregar a venda adicional.
        </Alert>
      ) : (
        <>
          <ul className="order-automation__options" aria-busy={!settings || saving}>
            {OPTIONS.filter((option) => option.key === 'enabled' || settings?.enabled).map((option) => {
              const id = `cross-selling-${option.key}`;
              return (
                <li key={option.key} className="order-automation__option">
                  <div className="order-automation__text">
                    <Typography component="label" htmlFor={id} className="order-automation__title">{option.title}</Typography>
                    <Typography variant="body2" className="order-automation__description" id={`${id}-description`}>{option.description}</Typography>
                  </div>
                  {settings ? (
                    <Switch
                      id={id}
                      checked={Boolean(settings[option.key])}
                      onChange={(event) => change({ [option.key]: event.target.checked })}
                      disabled={saving}
                      inputProps={{ 'aria-describedby': `${id}-description` }}
                      sx={switchStyles}
                    />
                  ) : <Skeleton variant="rounded" width={46} height={26} aria-hidden />}
                </li>
              );
            })}
            {settings?.enabled ? (
              <li className="order-automation__option">
                <div className="order-automation__text">
                  <span className="order-automation__title MuiTypography-root" id="cross-selling-max">Quantidade máxima de recomendações</span>
                  <Typography variant="body2" className="order-automation__description">Quantos produtos aparecem em cada lugar.</Typography>
                </div>
                <TextField
                  select
                  size="small"
                  value={settings.maxItems}
                  onChange={(event) => change({ maxItems: Number(event.target.value) })}
                  disabled={saving}
                  SelectProps={{ SelectDisplayProps: { 'aria-labelledby': 'cross-selling-max' } }}
                  sx={{ minWidth: 76, flexShrink: 0 }}
                >
                  {MAX_ITEMS_OPTIONS.map((amount) => <MenuItem key={amount} value={amount}>{amount}</MenuItem>)}
                </TextField>
              </li>
            ) : null}
          </ul>
          <div className="order-automation__status" role="status" aria-live="polite">
            {status.text ? <span className={`order-automation__status-text is-${status.tone}`}>{status.text}</span> : null}
          </div>
          {settings?.enabled ? (
            <Typography variant="body2" className="order-automation__description">
              Escolha os produtos no Catálogo: abra o produto e marque &quot;Recomendar este produto&quot;. Os resultados aparecem na Visão geral.
            </Typography>
          ) : null}
        </>
      )}
    </SettingsSectionCard>
  );
}
