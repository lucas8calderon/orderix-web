import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, IconButton, MenuItem, TextField, Typography } from '@mui/material';
import { ChevronLeft as PrevIcon, ChevronRight as NextIcon } from '@mui/icons-material';
import { PageHeader } from '../../../commons/components/PageHeader';
import { PageTabs } from '../../../commons/components/PageTabs';
import { FilterBar } from '../../../commons/components/FilterBar';
import { EmptyState } from '../../../commons/components/EmptyState';
import { Loading } from '../../../commons/components/Loading';
import { StatusBadge } from '../../../commons/components/StatusBadge';
import { formatCurrency } from '../../../services/accessControl';
import { formatOrderDisplayCode } from '../../../services/salesChannel';
import { startAdaptivePoll } from '../../../services/storeSyncSocket';
import {
  addIsoDays, addIsoMonths, formatIsoDate, getScheduledOrders, isoToday, isoWeekday, longDateLabel, monthGrid, orderSchedule,
} from '../../../services/orderSchedule';
import {
  deliveryPaymentLabel, fulfillmentLabel, isPaidDeliveryOrder, summarizeOrderItems,
} from '../atendimento/utils/deliveryOrderView';
import { AGENDA_STATUSES, agendaStatus, filterAgenda } from './agendaFilters';
import './ScheduledOrders.css';

const VIEWS = [
  { value: 'upcoming', label: 'Próximas' },
  { value: 'day', label: 'Dia' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mês' },
];
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
/** Limite da API por consulta. */
const UPCOMING_DAYS = 61;

export function agendaRange(view, cursor, today) {
  if (view === 'day') return { from: cursor, to: cursor };
  if (view === 'week') {
    const from = addIsoDays(cursor, -isoWeekday(cursor));
    return { from, to: addIsoDays(from, 6) };
  }
  if (view === 'month') {
    const weeks = monthGrid(cursor);
    return { from: weeks[0][0], to: weeks[weeks.length - 1][6] };
  }
  return { from: today, to: addIsoDays(today, UPCOMING_DAYS) };
}

function rangeTitle(view, cursor, range) {
  if (view === 'day') return longDateLabel(cursor);
  if (view === 'month') {
    const label = formatIsoDate(cursor, { month: 'long', year: 'numeric' });
    return label.charAt(0).toLocaleUpperCase('pt-BR') + label.slice(1);
  }
  const short = { day: '2-digit', month: 'short' };
  return `${formatIsoDate(range.from, short)} a ${formatIsoDate(range.to, short)}`;
}

function AgendaCard({ order }) {
  const schedule = orderSchedule(order);
  const status = AGENDA_STATUSES[agendaStatus(order)];
  const paid = order.status === 'CLOSED' || isPaidDeliveryOrder(order);
  return (
    <li className="agenda-card">
      <div className="agenda-card__time">
        <strong>{schedule.time}</strong>
        <span>{schedule.date.slice(0, 5)}</span>
      </div>
      <div className="agenda-card__body">
        <div className="agenda-card__head">
          <strong>#{formatOrderDisplayCode(order) || order.id} · {order.customerName || 'Cliente'}</strong>
          <span>{fulfillmentLabel(order)}</span>
        </div>
        <p>{summarizeOrderItems(order, 4).join(' · ')}</p>
        <div className="agenda-card__tags">
          <StatusBadge label={status.label} tone={status.tone} />
          <StatusBadge label={deliveryPaymentLabel(order)} tone={paid ? 'success' : 'warning'} />
        </div>
      </div>
      <strong className="agenda-card__total">{formatCurrency(Number(order.totalAmount) || 0)}</strong>
    </li>
  );
}

/** Agenda de encomendas: os próprios pedidos do delivery, organizados pela data combinada. */
export default function ScheduledOrders() {
  const [view, setView] = useState('upcoming');
  const [today, setToday] = useState(() => isoToday());
  const [cursor, setCursor] = useState(today);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ status: '', mode: '', search: '' });
  const request = useRef(0);
  const range = useMemo(() => agendaRange(view, cursor, today), [view, cursor, today]);

  const load = useCallback(() => {
    const id = request.current + 1;
    request.current = id;
    return getScheduledOrders(range.from, range.to)
      .then((result) => {
        if (request.current !== id) return;
        setData(result);
        setError('');
        // O dia é o da loja, não o do computador.
        if (result?.today) setToday(result.today);
      })
      .catch((err) => {
        if (request.current === id) setError(err?.response?.data?.message || 'Não foi possível carregar a agenda.');
      });
  }, [range.from, range.to]);

  useEffect(() => {
    load();
    const stop = startAdaptivePoll(load, { fastMs: 30000 });
    return () => {
      request.current += 1;
      stop();
    };
  }, [load]);

  const orders = useMemo(() => filterAgenda(data?.orders, filters), [data, filters]);
  const byDate = useMemo(() => {
    const groups = new Map();
    orders.forEach((order) => {
      const date = orderSchedule(order).isoDate;
      groups.set(date, [...(groups.get(date) || []), order]);
    });
    return groups;
  }, [orders]);

  const move = (step) => {
    if (view === 'day') setCursor(addIsoDays(cursor, step));
    else if (view === 'week') setCursor(addIsoDays(cursor, step * 7));
    else setCursor(addIsoMonths(cursor, step));
  };
  const openDay = (date) => {
    setCursor(date);
    setView('day');
  };
  const setFilter = (key) => (event) => setFilters((current) => ({ ...current, [key]: event.target.value }));

  const summary = data?.summary;
  const indicators = [
    ['Hoje', summary?.today],
    ['Amanhã', summary?.tomorrow],
    ['Próximas', summary?.upcoming],
    ['No mês', summary?.month],
    ['Valor das próximas', summary && formatCurrency(Number(summary.totalAmount))],
    ['Falta receber', summary && formatCurrency(Number(summary.pendingAmount))],
  ];

  return (
    <div className="agenda">
      <PageHeader title="Agenda de encomendas" description="Pedidos agendados do delivery e da retirada, pela data combinada com o cliente." />
      <dl className="agenda__summary">
        {indicators.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value ?? '–'}</dd></div>
        ))}
      </dl>

      <PageTabs id="agenda" label="Visualização da agenda" value={view} onChange={setView} tabs={VIEWS} />

      <FilterBar label="Filtros da agenda">
        <TextField size="small" label="Cliente ou número do pedido" value={filters.search} onChange={setFilter('search')} sx={{ flex: '1 1 220px' }} />
        <TextField select size="small" label="Status" value={filters.status} onChange={setFilter('status')} sx={{ minWidth: 170 }}>
          <MenuItem value="">Todos</MenuItem>
          {Object.entries(AGENDA_STATUSES).map(([id, item]) => <MenuItem key={id} value={id}>{item.label}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Modalidade" value={filters.mode} onChange={setFilter('mode')} sx={{ minWidth: 140 }}>
          <MenuItem value="">Todas</MenuItem>
          <MenuItem value="DELIVERY">Entrega</MenuItem>
          <MenuItem value="PICKUP">Retirada</MenuItem>
        </TextField>
        {view !== 'upcoming' ? (
          <TextField
            size="small"
            type="date"
            label="Data"
            value={cursor}
            onChange={(event) => event.target.value && setCursor(event.target.value)}
            InputLabelProps={{ shrink: true }}
          />
        ) : null}
      </FilterBar>

      {view !== 'upcoming' ? (
        <div className="agenda__nav">
          <IconButton aria-label="Anterior" onClick={() => move(-1)}><PrevIcon /></IconButton>
          <Typography component="h2" aria-live="polite">{rangeTitle(view, cursor, range)}</Typography>
          <IconButton aria-label="Seguinte" onClick={() => move(1)}><NextIcon /></IconButton>
          <Button size="small" onClick={() => setCursor(today)}>Hoje</Button>
        </div>
      ) : null}

      <div role="tabpanel" id={`agenda-panel-${view}`} aria-labelledby={`agenda-tab-${view}`}>
        {error ? <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={load}>Tentar novamente</Button>}>{error}</Alert> : null}
        {!data && !error ? <Loading /> : null}
        {data && view === 'month' ? (
          <div className="agenda-month" role="grid" aria-label="Encomendas do mês">
            <div role="row" className="agenda-month__row">
              {WEEKDAYS.map((day) => <span key={day} role="columnheader">{day}</span>)}
            </div>
            {monthGrid(cursor).map((week) => (
              <div role="row" className="agenda-month__row" key={week[0]}>
                {week.map((date) => {
                  const list = byDate.get(date) || [];
                  const outside = date.slice(0, 7) !== cursor.slice(0, 7);
                  return (
                    <div role="gridcell" key={date}>
                      <button
                        type="button"
                        className={`agenda-month__day${outside ? ' is-outside' : ''}${date === today ? ' is-today' : ''}`}
                        onClick={() => openDay(date)}
                        aria-label={`${longDateLabel(date)}: ${list.length} ${list.length === 1 ? 'encomenda' : 'encomendas'}`}
                      >
                        <span>{Number(date.slice(8))}</span>
                        {list.length ? <strong>{list.length}</strong> : null}
                        {list.slice(0, 2).map((order) => (
                          <small key={order.id}>{orderSchedule(order).time} {order.customerName}</small>
                        ))}
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ) : null}
        {data && view !== 'month' ? (
          orders.length ? [...byDate].map(([date, list]) => (
            <section key={date} className="agenda__day" aria-label={longDateLabel(date)}>
              {view !== 'day' ? (
                <h2>{date === today ? `Hoje · ${longDateLabel(date)}` : longDateLabel(date)}</h2>
              ) : null}
              <ul>{list.map((order) => <AgendaCard key={order.id} order={order} />)}</ul>
            </section>
          )) : (
            <EmptyState
              title={filters.search || filters.status || filters.mode ? 'Nenhuma encomenda com esses filtros' : 'Nenhuma encomenda neste período'}
              description="As encomendas feitas no seu link de delivery aparecem aqui assim que chegam."
            />
          )
        ) : null}
      </div>
    </div>
  );
}
