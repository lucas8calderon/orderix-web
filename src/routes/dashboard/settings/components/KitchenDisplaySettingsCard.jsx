import React, { useEffect, useState } from 'react';
import { Alert, CircularProgress } from '@mui/material';
import { ViewAgendaOutlined as ViewIcon } from '@mui/icons-material';
import { SettingsSectionCard } from './SettingsSectionCard';
import {
  getKitchenSettings,
  KDS_CARD_DISPLAY_MODES,
  updateKitchenSettings,
} from '../../kitchen/kitchenService';

const OPTIONS = [
  {
    value: KDS_CARD_DISPLAY_MODES.COMPACT,
    title: 'Modo compacto',
    badge: 'Recomendado',
    points: [
      'Cards com a mesma altura',
      'Até dois itens visíveis',
      'Informações essenciais',
      'Detalhes completos no modal',
    ],
  },
  {
    value: KDS_CARD_DISPLAY_MODES.DETAILED,
    title: 'Modo detalhado',
    points: [
      'Lista completa de produtos',
      'Adicionais e observações de preparo',
      'Altura variável conforme o pedido',
    ],
  },
];

/** Visualização dos cards do KDS. Salva na hora e vale para todos os aparelhos da loja. */
export function KitchenDisplaySettingsCard({ onToast }) {
  const [mode, setMode] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    getKitchenSettings()
      .then((settings) => {
        if (active) setMode(settings.cardDisplayMode);
      })
      .catch(() => {
        if (active) {
          setLoadError(true);
          setMode(KDS_CARD_DISPLAY_MODES.COMPACT);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const choose = (value) => {
    if (saving || value === mode) return;
    const previous = mode;
    setMode(value);
    setSaving(true);
    updateKitchenSettings({ cardDisplayMode: value })
      .then((saved) => {
        setMode(saved.cardDisplayMode);
        setLoadError(false);
        onToast?.('Visualização dos pedidos atualizada.', 'success');
      })
      .catch(() => {
        setMode(previous);
        onToast?.('Não foi possível salvar a visualização dos pedidos.', 'error');
      })
      .finally(() => setSaving(false));
  };

  return (
    <SettingsSectionCard
      icon={ViewIcon}
      title="Visualização dos pedidos"
      description="Como os cards aparecem no painel da cozinha (KDS). Vale para todos os aparelhos da loja."
    >
      {loadError ? (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Não foi possível carregar a configuração atual. O KDS usa o modo compacto até ela ser salva.
        </Alert>
      ) : null}
      {mode == null ? (
        <CircularProgress size={24} aria-label="Carregando visualização dos pedidos" />
      ) : (
        <div className="kds-mode-options" role="radiogroup" aria-label="Visualização dos pedidos">
          {OPTIONS.map((option) => {
            const selected = option.value === mode;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={saving}
                className={`kds-mode-option${selected ? ' is-selected' : ''}`}
                onClick={() => choose(option.value)}
              >
                <span className="kds-mode-option__head">
                  <span className="kds-mode-option__radio" aria-hidden />
                  <span className="kds-mode-option__title">{option.title}</span>
                  {option.badge ? <span className="kds-mode-option__badge">{option.badge}</span> : null}
                </span>
                <ul className="kds-mode-option__points">
                  {option.points.map((point) => <li key={point}>{point}</li>)}
                </ul>
              </button>
            );
          })}
        </div>
      )}
    </SettingsSectionCard>
  );
}
