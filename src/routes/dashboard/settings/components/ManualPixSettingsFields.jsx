import { useState } from 'react';
import { Alert, Box, Checkbox, FormControlLabel, MenuItem, Switch, TextField, Typography } from '@mui/material';
import { MANUAL_PIX_KEY_TYPES, maskPixKey, pixKeyPlaceholder } from '../utils/manualPixKey';

export function ManualPixSettingsFields({ settings, onSettingChange, error, errorRef }) {
  const keyType = settings.manualPixKeyType || 'RANDOM';
  const [termsCleared, setTermsCleared] = useState(false);
  const clearTermsIfNeeded = () => {
    if (!settings.manualPixTermsAccepted) return;
    onSettingChange('manualPixTermsAccepted', null, false);
    setTermsCleared(true);
  };
  const changeKey = (next) => {
    if (next === (settings.manualPixKey || '')) return;
    onSettingChange('manualPixKey', null, next);
    clearTermsIfNeeded();
  };

  return (
    <Box className="delivery-pay-mode-panel" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1 }}>
      <TextField
        select
        label="Tipo de chave Pix"
        value={keyType}
        onChange={(event) => {
          if (event.target.value === keyType) return;
          onSettingChange('manualPixKeyType', null, event.target.value);
          onSettingChange('manualPixKey', null, '');
          clearTermsIfNeeded();
        }}
        className="setting-input"
        fullWidth
      >
        {MANUAL_PIX_KEY_TYPES.map((option) => (
          <MenuItem key={option.id} value={option.id}>{option.label}</MenuItem>
        ))}
      </TextField>
      <TextField
        label="Chave Pix"
        value={settings.manualPixKey || ''}
        placeholder={pixKeyPlaceholder(keyType)}
        onChange={(event) => changeKey(maskPixKey(keyType, event.target.value))}
        className="setting-input"
        fullWidth
        required
        inputProps={{ 'aria-label': 'Chave Pix', autoComplete: 'off', spellCheck: false }}
      />
      <TextField
        label="Nome do beneficiário"
        value={settings.manualPixBeneficiaryName || ''}
        onChange={(event) => {
          const next = event.target.value.slice(0, 140);
          if (next === (settings.manualPixBeneficiaryName || '')) return;
          onSettingChange('manualPixBeneficiaryName', null, next);
          clearTermsIfNeeded();
        }}
        className="setting-input"
        fullWidth
        required
        placeholder="Nome de quem recebe o Pix"
      />
      <Alert severity="warning" sx={{ bgcolor: '#FFFBEB', color: '#92400E', '& .MuiAlert-icon': { color: '#D97706' } }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Confirmação manual de pagamento</Typography>
        Nesta modalidade, a Weper não realiza a confirmação automática dos pagamentos. É de responsabilidade do estabelecimento verificar o recebimento do valor junto à sua instituição bancária e confirmar o pagamento no sistema.
      </Alert>
      {termsCleared ? (
        <Alert severity="info">
          A chave ou o beneficiário mudou. Marque a confirmação de novo para gravar.
        </Alert>
      ) : null}
      <FormControlLabel
        sx={{ alignItems: 'flex-start', mx: 0 }}
        control={(
          <Checkbox
            checked={Boolean(settings.manualPixTermsAccepted)}
            color={error ? 'error' : 'primary'}
            sx={{ pt: 0.25 }}
            onChange={(event, checked) => {
              onSettingChange('manualPixTermsAccepted', null, checked);
              if (checked) setTermsCleared(false);
            }}
          />
        )}
        label="Estou ciente de que os pagamentos realizados por Pix manual precisam ser conferidos e confirmados pelo meu estabelecimento."
      />
      <FormControlLabel
        control={(
          <Switch
            checked={Boolean(settings.manualPixAllowProductionBeforeConfirmation)}
            onChange={(event) => onSettingChange('manualPixAllowProductionBeforeConfirmation', null, event.target.checked)}
          />
        )}
        label="Permitir produção antes da confirmação do pagamento"
      />
      <Typography className="setting-hint" variant="body2">
        Permite que pedidos realizados por Pix manual sejam encaminhados para a cozinha antes da conferência do pagamento.
      </Typography>
      {error ? <Alert ref={errorRef} severity="error">{error}</Alert> : null}
    </Box>
  );
}
