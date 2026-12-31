import { useEffect, useState } from 'react';
import { Box, Card, CardContent, Typography } from '@mui/material';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getCrossSellingResults } from '../../../services/crossSelling';
import { formatCurrency } from '../../../services/accessControl';
import './CrossSellingResults.css';

const SOURCES = { CART: 'Carrinho', PRODUCT_DETAILS: 'Detalhes do produto', SELF_SERVICE: 'Autoatendimento' };

const number = (value) => Number(value || 0).toLocaleString('pt-BR');
const percent = (value) => `${Number(value || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const plural = (value, one, many) => `${number(value)} ${Number(value) === 1 ? one : many}`;
const shortDay = (day) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

function changeText(change) {
  if (change == null) return 'Sem período anterior para comparar';
  if (Number(change) === 0) return 'Igual ao período anterior';
  return `${percent(Math.abs(change))} ${Number(change) > 0 ? 'a mais' : 'a menos'} que no período anterior`;
}

function DayTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return <div className="overview-chart-tooltip"><strong>{label}</strong><span>{formatCurrency(payload[0].value)}</span></div>;
}

/** "Resultados das vendas adicionais", no período escolhido na Visão geral. Loja que não usa não vê nada. */
export function CrossSellingResults({ selection }) {
  const [data, setData] = useState(null);
  const { period, from, to } = selection;

  useEffect(() => {
    let current = true;
    Promise.resolve()
      .then(() => getCrossSellingResults({ period, from, to }))
      .then((value) => { if (current) setData(value); })
      // Painel complementar: sem ele a Visão geral continua inteira.
      .catch(() => { if (current) setData(null); });
    return () => { current = false; };
  }, [period, from, to]);

  if (!data || (!data.enabled && !Number(data.orders))) return null;

  const indicators = [
    ['Pedidos com recomendados', number(data.orders), 'Pedidos concluídos com ao menos um item recomendado.'],
    ['Produtos adicionados', number(data.productsAdded), 'Unidades colocadas no carrinho pelas recomendações.'],
    ['Recomendações exibidas', number(data.impressions), 'Uma por produto, local e compra.'],
    ['Taxa de conversão', percent(data.conversionRate), `${number(data.convertedSessions)} de ${plural(data.sessions, 'compra', 'compras')} em que o cliente viu recomendações.`],
    ['Valor adicional por pedido', formatCurrency(data.averagePerOrder), 'Média nos pedidos com recomendados.'],
    ['Participação no faturamento', percent(data.revenueShare), `De ${formatCurrency(data.storeRevenue)} no período.`],
  ];
  const days = (data.daily || []).map((row) => ({ label: shortDay(row.day), value: Number(row.revenue) }));

  return (
    <Card component="section" className="overview-panel cross-results" elevation={0} aria-label="Resultados das vendas adicionais">
      <CardContent>
        <Typography component="h2" className="overview-panel-title">Resultados das vendas adicionais</Typography>
        <Box className="cross-results__top">
          <div>
            <p className="cross-results__label">Faturamento atribuído às recomendações</p>
            <p className="cross-results__value">{formatCurrency(data.revenue)}</p>
            <p className="cross-results__hint">{changeText(data.change)}</p>
          </div>
          <dl className="cross-results__grid">
            {indicators.map(([label, value, hint]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd><dd className="cross-results__hint">{hint}</dd></div>
            ))}
          </dl>
        </Box>
        {Number(data.orders) > 0 ? (
          <Box className="cross-results__detail">
            {days.length > 1 ? (
              <div>
                <h3>Vendas adicionais por dia</h3>
                <Box className="overview-chart-wrap">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={days} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={16} />
                      <YAxis tickLine={false} axisLine={false} width={72} tickFormatter={(value) => `R$ ${number(value)}`} />
                      <Tooltip content={<DayTooltip />} cursor={{ fill: 'var(--color-surface-muted)' }} />
                      <Bar dataKey="value" fill="var(--color-primary)" radius={[4, 4, 0, 0]} maxBarSize={28} />
                    </BarChart>
                  </ResponsiveContainer>
                </Box>
              </div>
            ) : null}
            <div>
              <h3>Recomendados mais vendidos</h3>
              <div className="overview-product-table">
                {data.topProducts.map((product) => (
                  <div key={product.productId} className="overview-product-row">
                    <span>{product.name}</span><span>{number(product.quantity)} un.</span><span>{formatCurrency(product.revenue)}</span>
                  </div>
                ))}
              </div>
              <h3>Onde o cliente aceitou</h3>
              <div className="overview-product-table">
                {data.sources.map((row) => (
                  <div key={row.source} className="overview-product-row">
                    <span>{SOURCES[row.source] || row.source}</span><span>{number(row.orders)} ped.</span><span>{formatCurrency(row.revenue)}</span>
                  </div>
                ))}
              </div>
            </div>
          </Box>
        ) : (
          <Typography className="overview-empty">Nenhum pedido concluído com produtos recomendados neste período.</Typography>
        )}
        <p className="cross-results__note">
          Valor dos produtos adicionados pelas recomendações em pedidos concluídos, já sem descontos e estornos. Não é lucro
          e não garante que a venda não aconteceria sem a recomendação.
        </p>
      </CardContent>
    </Card>
  );
}
