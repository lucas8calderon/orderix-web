import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, CircularProgress, IconButton, Typography } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import {
  addIsoMonths, formatIsoDate, formatLeadTime, getScheduleAvailability, longDateLabel, monthGrid, scheduleItemsParam,
} from '../../../services/orderSchedule';
import ScheduleSummary from './ScheduleSummary';
import './DeliverySchedule.css';

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const REASONS = {
  FULL: 'agenda cheia',
  LEAD_TIME: 'antes do prazo mínimo',
  BLOCKED: 'indisponível',
  CLOSED: 'sem atendimento',
};

/**
 * Seção "Agende seu pedido" do checkout. Datas, horários e capacidade vêm prontos do backend,
 * que confere tudo de novo ao criar o pedido.
 */
export default function DeliverySchedulePicker({ slug, fulfillment, items, value, onChange, reloadKey = 0 }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [month, setMonth] = useState('');
  const [day, setDay] = useState(value?.date || '');
  const latest = useRef({ items, value, onChange });
  latest.current = { items, value, onChange };
  const itemsParam = scheduleItemsParam(items);
  const pickup = fulfillment === 'PICKUP';

  useEffect(() => {
    let active = true;
    setData(null);
    setFailed(false);
    getScheduleAvailability(slug, fulfillment, latest.current.items)
      .then((result) => {
        if (!active) return;
        setData(result);
        const { value: current, onChange: change } = latest.current;
        const chosen = (result.days || []).find((item) => item.date === current?.date);
        const stillFree = chosen?.times?.some((item) => item.time === current?.time && item.available);
        if (current && !stillFree) change(null);
        const first = (result.days || []).find((item) => item.available);
        setDay((previous) => ((result.days || []).some((item) => item.date === previous && item.available) ? previous : ''));
        setMonth((stillFree ? current.date : first?.date || result.today).slice(0, 7));
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => { active = false; };
  }, [slug, fulfillment, itemsParam, reloadKey, retry]);

  const days = useMemo(() => new Map((data?.days || []).map((item) => [item.date, item])), [data]);
  const available = (data?.days || []).filter((item) => item.available);
  const times = days.get(day)?.times || [];
  const lastMonth = available.length ? available[available.length - 1].date.slice(0, 7) : month;
  const firstMonth = available.length ? available[0].date.slice(0, 7) : month;

  const pickDay = (date) => {
    setDay(date);
    onChange(null);
  };

  return (
    <section className="delivery-schedule" aria-labelledby="delivery-schedule-title">
      <Typography id="delivery-schedule-title" component="h3" className="delivery-checkout-section-title">Agende seu pedido</Typography>
      <p className="delivery-schedule-copy">
        Escolha a melhor data e horário para receber ou retirar sua encomenda.
        {data?.leadMinutes ? ` Prazo mínimo: ${formatLeadTime(data.leadMinutes)}.` : ''}
      </p>
      {failed ? (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => setRetry((n) => n + 1)}>Tentar de novo</Button>}>
          Não foi possível carregar as datas disponíveis.
        </Alert>
      ) : null}
      {!data && !failed ? <div className="delivery-schedule-loading"><CircularProgress size={24} aria-label="Carregando datas" /></div> : null}
      {data && !available.length ? (
        <Alert severity="warning">
          {pickup ? 'Não há datas livres para retirada no momento.' : 'Não há datas livres para entrega no momento.'}
          {' Tente outra opção de recebimento ou fale com a loja.'}
        </Alert>
      ) : null}
      {data && available.length ? (
        <>
          <div className="delivery-schedule-calendar">
            <div className="delivery-schedule-month">
              <IconButton size="small" aria-label="Mês anterior" disabled={month <= firstMonth} onClick={() => setMonth(addIsoMonths(`${month}-01`, -1).slice(0, 7))}><ChevronLeftIcon /></IconButton>
              <strong aria-live="polite">{formatIsoDate(`${month}-01`, { month: 'long', year: 'numeric' })}</strong>
              <IconButton size="small" aria-label="Próximo mês" disabled={month >= lastMonth} onClick={() => setMonth(addIsoMonths(`${month}-01`, 1).slice(0, 7))}><ChevronRightIcon /></IconButton>
            </div>
            <div className="delivery-schedule-days">
              {WEEKDAYS.map((name, index) => <span key={index} aria-hidden="true">{name}</span>)}
              {monthGrid(`${month}-01`).flat().map((date) => {
                if (date.slice(0, 7) !== month) return <span key={date} />;
                const info = days.get(date);
                const free = Boolean(info?.available);
                const reason = free ? '' : `, ${REASONS[info?.reason] || 'indisponível'}`;
                return (
                  <button
                    key={date}
                    type="button"
                    disabled={!free}
                    aria-pressed={day === date}
                    aria-label={`${longDateLabel(date)}${reason}`}
                    onClick={() => pickDay(date)}
                  >
                    {Number(date.slice(8))}
                  </button>
                );
              })}
            </div>
          </div>
          {day ? (
            <>
              <p className="delivery-schedule-times-title">Horários de {formatIsoDate(day, { day: 'numeric', month: 'long' })}</p>
              <div className="delivery-schedule-times" role="group" aria-label="Horários">
                {times.map((item) => (
                  <button
                    key={item.time}
                    type="button"
                    disabled={!item.available}
                    aria-pressed={value?.date === day && value?.time === item.time}
                    onClick={() => onChange({ date: day, time: item.time })}
                  >
                    {item.time}
                  </button>
                ))}
              </div>
            </>
          ) : null}
          {value ? <ScheduleSummary pickup={pickup} isoDate={value.date} time={value.time} /> : null}
        </>
      ) : null}
    </section>
  );
}
