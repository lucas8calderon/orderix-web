import { Checkbox, FormControlLabel, FormHelperText, MenuItem, TextField, Typography } from '@mui/material';
import { LeadTimeField } from '../../../../commons/components/LeadTimeField';

/** Bloco "Produto sob encomenda" do cadastro, no mesmo formato do controle de estoque. */
export function MadeToOrderFields({ form, onChange, scheduledOnly }) {
  return (
    <>
      <Typography component="h3" variant="subtitle2" sx={{ mt: 1, mb: 1 }}>Encomenda</Typography>
      <FormControlLabel
        control={(
          <Checkbox
            checked={Boolean(form.madeToOrder)}
            onChange={(event) => onChange({ madeToOrder: event.target.checked })}
            color="primary"
          />
        )}
        label="Produto sob encomenda"
      />
      <FormHelperText sx={{ mb: form.madeToOrder ? 1.5 : 2, ml: 0 }}>
        {scheduledOnly
          ? 'Sua loja trabalha só com encomendas: todo produto já pede agendamento. Ative para definir um prazo ou limite próprio.'
          : 'Ative esta opção caso o produto necessite de um prazo de produção e agendamento para entrega ou retirada.'}
      </FormHelperText>
      {form.madeToOrder ? (
        <>
          <TextField
            select
            fullWidth
            label="Prazo de antecedência"
            value={form.customLead ? 'custom' : 'store'}
            onChange={(event) => onChange({ customLead: event.target.value === 'custom' })}
            sx={{ mb: 2 }}
          >
            <MenuItem value="store">Usar o prazo padrão da loja</MenuItem>
            <MenuItem value="custom">Definir um prazo para este produto</MenuItem>
          </TextField>
          {form.customLead ? (
            <LeadTimeField
              label="Prazo deste produto"
              value={form.lead}
              onChange={(lead) => onChange({ lead })}
              helperText="Exemplo: 72 horas ou 3 dias."
            />
          ) : null}
          <TextField
            fullWidth
            label="Limite diário de unidades"
            placeholder="Sem limite"
            value={form.madeToOrderLimit}
            onChange={(event) => onChange({ madeToOrderLimit: event.target.value.replace(/\D/g, '').slice(0, 4) })}
            InputLabelProps={{ shrink: true }}
            inputProps={{ inputMode: 'numeric' }}
            helperText="Opcional. Soma as unidades encomendadas para a mesma data."
            sx={{ my: 2 }}
          />
        </>
      ) : null}
    </>
  );
}
