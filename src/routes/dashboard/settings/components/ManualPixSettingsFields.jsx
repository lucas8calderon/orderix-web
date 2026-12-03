import { Alert, Box, Checkbox, FormControlLabel, MenuItem, Switch, TextField, Typography } from '@mui/material';
import { MANUAL_PIX_KEY_TYPES, maskPixKey, pixKeyPlaceholder } from '../utils/manualPixKey';

export function ManualPixSettingsFields({ settings, onSettingChange, error, errorRef }) {
  const keyType = settings.manualPixKeyType || 'RANDOM';
  const markTermsDirty = () => {
    if (settings.manualPixTermsAccepted) onSettingChange('manualPixTermsAccepted', null, false);
  };

  return (
    <Box className="delivery-pay-mode-panel" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1 }}>
      <TextField
        select
        label="Tipo de chave Pix"
        value={keyType}
        onChange={(event) => {
          onSettingChange('manualPixKeyType', null, event.target.value);
          onSettingChange('manualPixKey', null, '');
          markTermsDirty();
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
        onChange={(event) => {
          onSettingChange('manualPixKey', null, maskPixKey(keyType, event.target.value));
          markTermsDirty();
        }}
        className="setting-input"
        fullWidth
        required
        inputProps={{ 'aria-label': 'Chave Pix', autoComplete: 'off', spellCheck: false }}
      />
      <TextField
        label="Nome do beneficiário"
        value={settings.manualPixBeneficiaryName || ''}
        onChange={(event) => {
          onSettingChange('manualPixBeneficiaryName', null, event.target.value.slice(0, 140));
          markTermsDirty();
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
      <FormControlLabel
        control={(
          <Checkbox
            checked={Boolean(settings.manualPixTermsAccepted)}
            onChange={(event) => onSettingChange('manualPixTermsAccepted', null, event.target.checked)}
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
