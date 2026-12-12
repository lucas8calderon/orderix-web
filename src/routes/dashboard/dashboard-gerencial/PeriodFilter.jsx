import React, { useState } from 'react';
import { Box, Button, MenuItem, TextField, Typography } from '@mui/material';
import {
  customSelection, formatDay, monthLabel, monthOptions, monthSelection, rangeError, storeToday,
} from './dashboardPeriod';

const PERIODS = [
  { id: 'TODAY', label: 'Hoje' },
  { id: 'DAYS_7', label: '7 dias' },
  { id: 'DAYS_30', label: '30 dias' },
  { id: 'MONTH', label: 'Este mês' },
];

export function PeriodFilter({ selection, onChange, firstOrderDate, shownFrom, shownTo }) {
  const [customOpen, setCustomOpen] = useState(selection.kind === 'CUSTOM');
  const [range, setRange] = useState({ from: selection.from || '', to: selection.to || '' });
  const today = storeToday();
  const error = rangeError(range.from, range.to, today);
  const showError = Boolean(error && range.from && range.to);

  const choose = (next) => {
    setCustomOpen(false);
    onChange(next);
  };

  const openCustom = () => {
    // Parte do que está na tela, para ajustar só uma das datas.
    if (shownFrom && shownTo) setRange({ from: shownFrom, to: shownTo });
    setCustomOpen(true);
  };

  const apply = (event) => {
    event.preventDefault();
    if (!error) onChange(customSelection(range.from, range.to));
  };

  const dateField = (name, label) => (
    <TextField
      size="small"
      type="date"
      label={label}
      value={range[name]}
      error={showError}
      onChange={(event) => setRange((current) => ({ ...current, [name]: event.target.value }))}
      InputLabelProps={{ shrink: true }}
      inputProps={{ max: today }}
    />
  );

  return (
    <Box component="section" aria-label="Período dos indicadores" className="overview-period">
      <Box className="overview-period-chips">
        {PERIODS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`overview-chip ${!customOpen && selection.kind === item.id ? 'is-active' : ''}`}
            aria-pressed={!customOpen && selection.kind === item.id}
            onClick={() => choose({ kind: item.id, period: item.id })}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          className={`overview-chip ${customOpen ? 'is-active' : ''}`}
          aria-pressed={customOpen}
          aria-expanded={customOpen}
          onClick={openCustom}
        >
          Personalizado
        </button>
        <TextField
          select
          size="small"
          label="Mês"
          className="overview-month-select"
          value={!customOpen && selection.kind === 'MONTH_PICK' ? selection.month : ''}
          onChange={(event) => choose(monthSelection(event.target.value))}
          InputLabelProps={{ shrink: true }}
          SelectProps={{
            displayEmpty: true,
            renderValue: (month) => (month ? monthLabel(month) : 'Escolher mês'),
            MenuProps: { PaperProps: { sx: { maxHeight: 320 } } },
          }}
        >
          {monthOptions(firstOrderDate, today).map((month) => (
            <MenuItem key={month} value={month}>{monthLabel(month)}</MenuItem>
          ))}
        </TextField>
      </Box>

      {customOpen && (
        <Box component="form" className="overview-custom-range" onSubmit={apply} noValidate>
          {dateField('from', 'De')}
          {dateField('to', 'Até')}
          <Button type="submit" variant="contained" disabled={Boolean(error)}>Aplicar</Button>
          {showError && <Typography role="alert" className="overview-range-error">{error}</Typography>}
        </Box>
      )}

      {shownFrom && shownTo && (
        <Typography className="overview-period-shown">
          {shownFrom === shownTo
            ? `Exibindo ${formatDay(shownFrom)}`
            : `Exibindo de ${formatDay(shownFrom)} a ${formatDay(shownTo)}`}
        </Typography>
      )}
    </Box>
  );
}
