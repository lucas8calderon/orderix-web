import React from 'react';
import {
  Box,
  Typography,
  Button,
  Switch,
  FormControlLabel,
  TextField,
  IconButton,
} from '@mui/material';
import {
  Add as AddIcon,
  DeleteOutline as DeleteIcon,
} from '@mui/icons-material';
import {
  formatDayHours,
  normalizeSchedule,
  normalizeTime,
  WEEKDAY_OPTIONS,
} from '../../services/storeHoursService';

const DEFAULT_INTERVAL = { open: '08:00', close: '22:00' };

function cloneSchedule(schedule) {
  return normalizeSchedule(schedule).map((day) => ({
    ...day,
    intervals: day.intervals.map((interval) => ({ ...interval })),
  }));
}

/**
 * Lista semanal (Dom→Sáb) com um switch por dia e um ou mais intervalos.
 * Usada no horário de funcionamento da loja e na disponibilidade programada do cardápio.
 *
 * - `schedule`: dias ISO (1=segunda … 7=domingo) no formato de storeHoursService.
 * - `hideIntervals`: só os switches dos dias (ex.: "durante todo o horário da loja").
 * - `closedLabel`: texto do dia desligado (padrão: o "Fechado" do horário da loja).
 */
export function WeeklyScheduleEditor({
  schedule,
  onChange,
  switchStyles,
  hideIntervals = false,
  hiddenIntervalsLabel = '',
  closedLabel = '',
  defaultInterval = DEFAULT_INTERVAL,
  disabled = false,
}) {
  const days = normalizeSchedule(schedule);

  const update = (mutate) => {
    const next = cloneSchedule(days);
    mutate(next);
    onChange(normalizeSchedule(next));
  };

  const setDayEnabled = (weekday, enabled) => update((next) => {
    const day = next.find((item) => item.weekday === weekday);
    if (!day) return;
    day.enabled = enabled;
    if (enabled && day.intervals.length === 0) {
      day.intervals = [{ ...defaultInterval }];
    }
    if (!enabled) {
      day.intervals = [];
    }
  });

  const setIntervalField = (weekday, index, field, value) => update((next) => {
    const day = next.find((item) => item.weekday === weekday);
    if (!day?.intervals[index]) return;
    day.intervals[index] = {
      ...day.intervals[index],
      [field]: normalizeTime(value, field === 'open' ? defaultInterval.open : defaultInterval.close),
    };
    day.enabled = true;
  });

  const addInterval = (weekday) => update((next) => {
    const day = next.find((item) => item.weekday === weekday);
    if (!day) return;
    day.enabled = true;
    day.intervals = [...day.intervals, { ...defaultInterval }];
  });

  const removeInterval = (weekday, index) => update((next) => {
    const day = next.find((item) => item.weekday === weekday);
    if (!day) return;
    day.intervals = day.intervals.filter((_, i) => i !== index);
    if (day.intervals.length === 0) {
      day.enabled = false;
    }
  });

  return (
    <Box className="hours-day-list">
      {WEEKDAY_OPTIONS.map((option) => {
        const day = days.find((item) => item.weekday === option.id) || {
          weekday: option.id,
          enabled: false,
          intervals: [],
        };
        return (
          <Box key={option.id} className={`hours-day-row${!day.enabled ? ' is-disabled' : ''}`}>
            <Box className="hours-day-row__head">
              <FormControlLabel
                control={(
                  <Switch
                    checked={Boolean(day.enabled)}
                    onChange={(e) => setDayEnabled(option.id, e.target.checked)}
                    sx={switchStyles}
                    disabled={disabled}
                  />
                )}
                label={option.label}
                className="hours-day-row__toggle"
              />
              <Typography variant="caption" color="text.secondary" className="hours-day-row__summary">
                {hideIntervals
                  ? (day.enabled ? hiddenIntervalsLabel : 'Não disponível')
                  : (!day.enabled && closedLabel ? closedLabel : formatDayHours(day))}
              </Typography>
            </Box>

            {day.enabled && !hideIntervals ? (
              <Box className="hours-day-row__intervals">
                {day.intervals.map((interval, index) => (
                  <Box key={`${option.id}-${index}`} className="hours-interval">
                    <TextField
                      label="Abre"
                      type="time"
                      size="small"
                      value={interval.open || defaultInterval.open}
                      onChange={(e) => setIntervalField(option.id, index, 'open', e.target.value)}
                      InputLabelProps={{ shrink: true }}
                      inputProps={{ step: 60 }}
                      disabled={disabled}
                    />
                    <Typography component="span" className="hours-interval__sep" aria-hidden>
                      —
                    </Typography>
                    <TextField
                      label="Fecha"
                      type="time"
                      size="small"
                      value={interval.close || defaultInterval.close}
                      onChange={(e) => setIntervalField(option.id, index, 'close', e.target.value)}
                      InputLabelProps={{ shrink: true }}
                      inputProps={{ step: 60 }}
                      disabled={disabled}
                    />
                    <IconButton
                      aria-label={`Remover intervalo de ${option.label}`}
                      onClick={() => removeInterval(option.id, index)}
                      size="small"
                      disabled={disabled || day.intervals.length <= 1}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Box>
                ))}
                <Button
                  size="small"
                  startIcon={<AddIcon />}
                  onClick={() => addInterval(option.id)}
                  className="hours-add-interval"
                  disabled={disabled}
                >
                  Adicionar intervalo
                </Button>
              </Box>
            ) : null}
          </Box>
        );
      })}
    </Box>
  );
}
