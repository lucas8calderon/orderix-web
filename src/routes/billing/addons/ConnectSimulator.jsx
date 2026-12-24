import { useState } from 'react';
import { Button, Slider } from '@mui/material';
import { getGrowthSimulation } from '../../../services/growthService';
import { formatMoney } from '../subscriptionBillingModel';

export function project({ goal, revenue, averageTicket }, orders) {
  const extra = Number(averageTicket) * orders;
  const total = Number(revenue) + extra;
  return { extra, total, percent: Number(goal) > 0 ? Math.floor((total / Number(goal)) * 1000) / 10 : null };
}

function Row({ label, value, max, strong }) {
  return (
    <div className={`cx-sim__row${strong ? ' is-strong' : ''}`}>
      <span>{label}</span>
      <strong>{formatMoney(value)}</strong>
      <div aria-hidden="true"><i style={{ width: `${max > 0 ? (value / max) * 100 : 0}%` }} /></div>
    </div>
  );
}

/** Opcional: os números da loja só são buscados quando a pessoa pede. */
export function ConnectSimulator() {
  const [data, setData] = useState(null);
  const [state, setState] = useState('idle');
  const [orders, setOrders] = useState(20);

  async function load() {
    setState('loading');
    try {
      setData(await getGrowthSimulation());
      setState('ready');
    } catch {
      setState('error');
    }
  }

  const ready = state === 'ready' && Number(data?.averageTicket) > 0;
  const result = ready ? project(data, orders) : null;
  return (
    <section className="cx-section" aria-labelledby="cx-simulator">
      <header className="cx-head">
        <h2 id="cx-simulator">Quanto alguns pedidos a mais mudam o seu mês?</h2>
        <p className="cx-lead">Simule com o faturamento e o ticket médio reais da sua loja.</p>
      </header>
      {ready ? (
        <div className="cx-sim">
          <label id="cx-sim-orders">Pedidos a mais no mês: <strong>{orders}</strong></label>
          <Slider value={orders} min={1} max={200} onChange={(_, value) => setOrders(value)} aria-labelledby="cx-sim-orders" />
          <Row label="Faturamento do mês até agora" value={Number(data.revenue)} max={result.total} />
          <Row label="Com os pedidos simulados" value={result.total} max={result.total} strong />
          <p>
            São {formatMoney(result.extra)} a mais, com ticket médio de {formatMoney(data.averageTicket)}.
            {result.percent != null ? ` Você chegaria a ${result.percent.toLocaleString('pt-BR')}% da sua meta de ${formatMoney(data.goal)}.` : ''}
          </p>
          <p className="cx-note">Simulação de faturamento bruto. Não é lucro nem garantia de vendas.</p>
        </div>
      ) : (
        <>
          <Button variant="outlined" disabled={state === 'loading'} onClick={load}>
            {state === 'loading' ? 'Buscando seus números...' : 'Simular com os números da minha loja'}
          </Button>
          {state === 'ready' ? <p className="cx-note" role="status">A simulação fica disponível depois das primeiras vendas concluídas.</p> : null}
          {state === 'error' ? <p className="cx-note" role="alert">Não foi possível buscar seus números. Tente de novo.</p> : null}
        </>
      )}
    </section>
  );
}
