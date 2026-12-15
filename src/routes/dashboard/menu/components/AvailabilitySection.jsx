import React from 'react';
import {
  Box,
  FormControl,
  FormControlLabel,
  FormHelperText,
  InputLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  Switch,
  Typography,
} from '@mui/material';
import { WeeklyScheduleEditor } from '../../../../commons/components/WeeklyScheduleEditor';
import {
  BEHAVIOR_HIDE,
  BEHAVIOR_SHOW_UNAVAILABLE,
  DEFAULT_ITEM_INTERVAL,
  MODE_ALWAYS,
  MODE_INACTIVE,
  MODE_INHERIT,
  MODE_SCHEDULED,
} from '../utils/availability';
import './AvailabilitySection.css';

const OPTIONS = {
  category: [
    { value: MODE_ALWAYS, label: 'Sempre disponível', hint: 'Aparece sempre que a loja estiver vendendo.' },
    { value: MODE_SCHEDULED, label: 'Disponibilidade programada', hint: 'Escolha os dias e horários em que a categoria aparece.' },
    { value: MODE_INACTIVE, label: 'Indisponível', hint: 'Desativada até você ativar de novo. A programação fica guardada.' },
  ],
  product: [
    { value: MODE_INHERIT, label: 'Herdar disponibilidade da categoria', hint: 'Segue a categoria. É o padrão.' },
    { value: MODE_SCHEDULED, label: 'Disponibilidade programada', hint: 'Escolha os dias e horários deste produto.' },
    { value: MODE_INACTIVE, label: 'Indisponível manualmente', hint: 'Fora de venda até você ativar de novo. A programação fica guardada.' },
  ],
};

/**
 * Seção "Disponibilidade da categoria" / "Disponibilidade do produto" do Cardápio Inteligente.
 * Reaproveita o editor semanal do horário de funcionamento.
 */
export function AvailabilitySection({ kind, value, onChange, summary, error }) {
  const options = OPTIONS[kind] || OPTIONS.product;
  const title = kind === 'category' ? 'Disponibilidade da categoria' : 'Disponibilidade do produto';
  const set = (patch) => onChange({ ...value, ...patch });

  return (
    <Box className="smart-availability" component="section" aria-label={title}>
      <Typography component="h3" variant="subtitle2" className="smart-availability__title">
        {title}
      </Typography>

      <RadioGroup
        value={value.mode}
        onChange={(event) => set({ mode: event.target.value })}
        className="smart-availability__modes"
      >
        {options.map((option) => (
          <FormControlLabel
            key={option.value}
            value={option.value}
            control={<Radio color="primary" size="small" />}
            label={(
              <Box>
                <Typography variant="body2" fontWeight={600}>{option.label}</Typography>
                <Typography variant="caption" color="text.secondary">{option.hint}</Typography>
              </Box>
            )}
            className="smart-availability__mode"
          />
        ))}
      </RadioGroup>

      {value.mode === MODE_SCHEDULED ? (
        <Box className="smart-availability__schedule">
          <FormControlLabel
            control={(
              <Switch
                checked={Boolean(value.followStoreHours)}
                onChange={(event) => set({ followStoreHours: event.target.checked })}
                color="primary"
              />
            )}
            label="Disponível durante todo o horário de funcionamento da loja"
          />
          <FormHelperText sx={{ mt: 0, mb: 1.5, ml: 0 }}>
            {value.followStoreHours
              ? 'Nos dias marcados, segue o horário de funcionamento da loja.'
              : 'Nos dias marcados, vale só nos horários abaixo. Um horário que passa da meia-noite pertence ao dia em que começa.'}
          </FormHelperText>

          <WeeklyScheduleEditor
            schedule={value.days}
            onChange={(days) => set({ days })}
            hideIntervals={Boolean(value.followStoreHours)}
            hiddenIntervalsLabel="Horário da loja"
            closedLabel="Não disponível"
            defaultInterval={DEFAULT_ITEM_INTERVAL}
          />

          <FormControl fullWidth size="small" sx={{ mt: 2 }}>
            <InputLabel id={`${kind}-outside-behavior-label`}>Fora do período</InputLabel>
            <Select
              labelId={`${kind}-outside-behavior-label`}
              label="Fora do período"
              value={value.outsideBehavior || BEHAVIOR_HIDE}
              onChange={(event) => set({ outsideBehavior: event.target.value })}
            >
              <MenuItem value={BEHAVIOR_HIDE}>Ocultar do cardápio</MenuItem>
              <MenuItem value={BEHAVIOR_SHOW_UNAVAILABLE}>Exibir como indisponível</MenuItem>
            </Select>
            <FormHelperText sx={{ ml: 0 }}>
              {value.outsideBehavior === BEHAVIOR_SHOW_UNAVAILABLE
                ? 'O cliente vê o item, sem poder pedir, com a informação de quando volta.'
                : 'O item some do delivery, do cardápio digital e do autoatendimento fora do período.'}
            </FormHelperText>
          </FormControl>

          {summary ? (
            <Typography variant="caption" color="text.secondary" className="smart-availability__summary">
              {summary}
            </Typography>
          ) : null}
          <FormHelperText sx={{ ml: 0 }}>
            Garçom, PDV e balcão continuam podendo lançar o item fora do período.
          </FormHelperText>
        </Box>
      ) : null}

      {error ? <FormHelperText error sx={{ ml: 0 }}>{error}</FormHelperText> : null}
    </Box>
  );
}
