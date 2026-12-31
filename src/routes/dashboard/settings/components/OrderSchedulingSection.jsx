import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert, Button, Chip, FormControl, FormControlLabel, InputAdornment, MenuItem, Radio, RadioGroup, Skeleton, Switch,
  TextField, Typography,
} from '@mui/material';
import { EventAvailableOutlined as CalendarIcon } from '@mui/icons-material';
import { SettingsSectionCard } from './SettingsSectionCard';
import { useSwitchStyles } from '../hooks/useSettingsState';
import { WeeklyScheduleEditor } from '../../../../commons/components/WeeklyScheduleEditor';
import { LeadTimeField } from '../../../../commons/components/LeadTimeField';
import {
  formatIsoDate, getOrderScheduling, isoToday, leadTimeFields, leadTimeMinutes, SCHEDULING_MODES, updateOrderScheduling,
} from '../../../../services/orderSchedule';
import './OrderSchedulingSection.css';

const MODES = [
  { value: SCHEDULING_MODES.READY_ONLY, title: 'Pronta entrega', description: 'Os pedidos são feitos na hora, como hoje.' },
  { value: SCHEDULING_MODES.SCHEDULED_ONLY, title: 'Somente encomendas', description: 'Todo pedido do delivery precisa de data e horário.' },
  { value: SCHEDULING_MODES.MIXED, title: 'Pronta entrega e encomendas', description: 'Só os produtos marcados como sob encomenda pedem agendamento.' },
];
const SLOT_OPTIONS = [15, 30, 60];
const ADVANCE_OPTIONS = [15, 30, 60, 90];
const CUSTOM = 'custom';

function toForm(data) {
  return {
    ...data,
    lead: leadTimeFields(data.defaultLeadMinutes),
    slot: SLOT_OPTIONS.includes(data.slotIntervalMinutes) ? data.slotIntervalMinutes : CUSTOM,
    slotCustom: String(data.slotIntervalMinutes),
    advance: ADVANCE_OPTIONS.includes(data.maxAdvanceDays) ? data.maxAdvanceDays : CUSTOM,
    advanceCustom: String(data.maxAdvanceDays),
    limit: data.dailyOrderLimit == null ? '' : String(data.dailyOrderLimit),
    blockedDates: data.blockedDates || [],
  };
}

function toPayload(form) {
  return {
    mode: form.mode,
    defaultLeadMinutes: leadTimeMinutes(form.lead.value, form.lead.unit),
    deliverySchedule: form.deliverySchedule,
    pickupSchedule: form.pickupSchedule,
    slotIntervalMinutes: Number(form.slot === CUSTOM ? form.slotCustom : form.slot),
    dailyOrderLimit: form.limit === '' ? null : Number(form.limit),
    maxAdvanceDays: Number(form.advance === CUSTOM ? form.advanceCustom : form.advance),
    blockedDates: form.blockedDates,
    acceptOutsideHours: form.acceptOutsideHours,
  };
}

const digits = (value, max) => value.replace(/\D/g, '').slice(0, max);

/** Configurações → Operação → Encomendas e agendamentos. */
export function OrderSchedulingSection() {
  const switchStyles = useSwitchStyles();
  const [form, setForm] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null);
  const [newDate, setNewDate] = useState('');
  const mounted = useRef(true);

  const load = useCallback(() => {
    setLoadError('');
    Promise.resolve()
      .then(getOrderScheduling)
      .then((data) => { if (mounted.current) setForm(toForm(data)); })
      .catch(() => { if (mounted.current) setLoadError('Não foi possível carregar as configurações de encomendas.'); });
  }, []);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => { mounted.current = false; };
  }, [load]);

  const change = (patch) => {
    setStatus(null);
    setForm((current) => ({ ...current, ...patch }));
  };

  const save = () => {
    const payload = toPayload(form);
    if (payload.defaultLeadMinutes == null) {
      setStatus({ severity: 'error', text: 'Informe o prazo mínimo padrão.' });
      return;
    }
    setSaving(true);
    setStatus(null);
    updateOrderScheduling(payload)
      .then((data) => {
        if (!mounted.current) return;
        setForm(toForm(data));
        setStatus({ severity: 'success', text: 'Configurações de encomendas salvas.' });
      })
      .catch((error) => {
        if (!mounted.current) return;
        setStatus({ severity: 'error', text: error?.response?.data?.message || 'Não foi possível salvar. Tente novamente.' });
      })
      .finally(() => { if (mounted.current) setSaving(false); });
  };

  const addBlockedDate = () => {
    if (!newDate) return;
    change({ blockedDates: [...new Set([...form.blockedDates, newDate])].sort() });
    setNewDate('');
  };

  const today = isoToday(form?.timezone);
  const enabled = form && form.mode !== SCHEDULING_MODES.READY_ONLY;

  return (
    <SettingsSectionCard
      icon={CalendarIcon}
      title="Encomendas e agendamentos"
      description="Escolha como a loja trabalha no delivery e na retirada. Mesas, comandas e balcão não mudam."
      actionLabel={saving ? 'Salvando...' : 'Salvar'}
      onAction={save}
      actionDisabled={saving || !form}
      className="order-scheduling"
    >
      {loadError ? (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={load}>Tentar novamente</Button>}>{loadError}</Alert>
      ) : null}
      {!form && !loadError ? <Skeleton variant="rounded" height={180} /> : null}
      {status ? <Alert severity={status.severity} sx={{ mb: 2 }} role="status">{status.text}</Alert> : null}

      {form ? (
        <>
          <FormControl component="fieldset" fullWidth>
            <Typography component="legend" className="order-scheduling__label">Como sua empresa trabalha?</Typography>
            <RadioGroup value={form.mode} onChange={(event) => change({ mode: event.target.value })} className="order-scheduling__modes">
              {MODES.map((mode) => (
                <FormControlLabel
                  key={mode.value}
                  value={mode.value}
                  control={<Radio size="small" />}
                  className={`order-scheduling__mode${form.mode === mode.value ? ' is-selected' : ''}`}
                  label={(
                    <span>
                      <strong>{mode.title}</strong>
                      <small>{mode.description}</small>
                    </span>
                  )}
                />
              ))}
            </RadioGroup>
          </FormControl>

          {enabled ? (
            <div className="order-scheduling__details">
              <div className="order-scheduling__grid">
                <LeadTimeField
                  label="Prazo mínimo padrão"
                  value={form.lead}
                  onChange={(lead) => change({ lead })}
                  helperText="Contado a partir do momento da compra."
                />
                <TextField
                  select
                  size="small"
                  label="Intervalo entre horários"
                  value={form.slot}
                  onChange={(event) => change({ slot: event.target.value })}
                >
                  {SLOT_OPTIONS.map((minutes) => <MenuItem key={minutes} value={minutes}>{minutes} minutos</MenuItem>)}
                  <MenuItem value={CUSTOM}>Personalizado</MenuItem>
                </TextField>
                {form.slot === CUSTOM ? (
                  <TextField
                    size="small"
                    label="Intervalo personalizado"
                    value={form.slotCustom}
                    onChange={(event) => change({ slotCustom: digits(event.target.value, 3) })}
                    InputProps={{ endAdornment: <InputAdornment position="end">min</InputAdornment> }}
                    inputProps={{ inputMode: 'numeric' }}
                  />
                ) : null}
                <TextField
                  select
                  size="small"
                  label="Agendar com até"
                  value={form.advance}
                  onChange={(event) => change({ advance: event.target.value })}
                >
                  {ADVANCE_OPTIONS.map((days) => <MenuItem key={days} value={days}>{days} dias de antecedência</MenuItem>)}
                  <MenuItem value={CUSTOM}>Personalizado</MenuItem>
                </TextField>
                {form.advance === CUSTOM ? (
                  <TextField
                    size="small"
                    label="Período personalizado"
                    value={form.advanceCustom}
                    onChange={(event) => change({ advanceCustom: digits(event.target.value, 3) })}
                    InputProps={{ endAdornment: <InputAdornment position="end">dias</InputAdornment> }}
                    inputProps={{ inputMode: 'numeric' }}
                  />
                ) : null}
                <TextField
                  size="small"
                  label="Limite de pedidos por dia"
                  placeholder="Sem limite"
                  value={form.limit}
                  onChange={(event) => change({ limit: digits(event.target.value, 4) })}
                  InputLabelProps={{ shrink: true }}
                  inputProps={{ inputMode: 'numeric' }}
                  helperText="Opcional. Conta as encomendas da mesma data."
                />
              </div>

              <FormControlLabel
                className="order-scheduling__switch"
                control={(
                  <Switch
                    checked={Boolean(form.acceptOutsideHours)}
                    onChange={(event) => change({ acceptOutsideHours: event.target.checked })}
                    sx={switchStyles}
                  />
                )}
                label="Receber encomendas com a loja fechada"
              />

              <section aria-label="Dias e horários de entrega">
                <Typography component="h3" className="order-scheduling__label">Dias e horários de entrega</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Quando as encomendas podem ser entregues. Não altera o horário de funcionamento da loja.
                </Typography>
                <WeeklyScheduleEditor
                  schedule={form.deliverySchedule}
                  onChange={(deliverySchedule) => change({ deliverySchedule })}
                  switchStyles={switchStyles}
                  closedLabel="Sem entrega"
                />
              </section>
              <section aria-label="Dias e horários de retirada">
                <Typography component="h3" className="order-scheduling__label">Dias e horários de retirada</Typography>
                <WeeklyScheduleEditor
                  schedule={form.pickupSchedule}
                  onChange={(pickupSchedule) => change({ pickupSchedule })}
                  switchStyles={switchStyles}
                  closedLabel="Sem retirada"
                />
              </section>

              <section aria-label="Datas bloqueadas">
                <Typography component="h3" className="order-scheduling__label">Datas bloqueadas</Typography>
                <Typography variant="body2" color="text.secondary">Feriados, folgas ou dias com a agenda cheia.</Typography>
                <div className="order-scheduling__dates">
                  <TextField
                    size="small"
                    type="date"
                    label="Nova data"
                    value={newDate}
                    onChange={(event) => setNewDate(event.target.value)}
                    InputLabelProps={{ shrink: true }}
                    inputProps={{ min: today }}
                  />
                  <Button variant="outlined" onClick={addBlockedDate} disabled={!newDate}>Bloquear data</Button>
                </div>
                <div className="order-scheduling__chips">
                  {form.blockedDates.filter((date) => date >= today).map((date) => (
                    <Chip
                      key={date}
                      size="small"
                      label={formatIsoDate(date, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}
                      onDelete={() => change({ blockedDates: form.blockedDates.filter((item) => item !== date) })}
                    />
                  ))}
                </div>
              </section>
            </div>
          ) : null}
        </>
      ) : null}
    </SettingsSectionCard>
  );
}
