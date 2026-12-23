import { Box, FormHelperText, MenuItem, TextField } from '@mui/material';

/** Prazo de encomenda: número e unidade. `value` = { value, unit } (ver leadTimeFields). */
export function LeadTimeField({ label, value, onChange, helperText, error = false }) {
  return (
    <Box>
      <Box sx={{ display: 'flex', gap: 1 }}>
        <TextField
          size="small"
          label={label}
          value={value.value}
          error={error}
          onChange={(event) => onChange({ ...value, value: event.target.value.replace(/\D/g, '').slice(0, 3) })}
          inputProps={{ inputMode: 'numeric' }}
          sx={{ flex: 1, minWidth: 0 }}
        />
        <TextField
          select
          size="small"
          value={value.unit}
          onChange={(event) => onChange({ ...value, unit: event.target.value })}
          SelectProps={{ SelectDisplayProps: { 'aria-label': `Unidade: ${label}` } }}
          sx={{ width: 104 }}
        >
          <MenuItem value="hours">horas</MenuItem>
          <MenuItem value="days">dias</MenuItem>
        </TextField>
      </Box>
      {helperText ? <FormHelperText error={error}>{helperText}</FormHelperText> : null}
    </Box>
  );
}
