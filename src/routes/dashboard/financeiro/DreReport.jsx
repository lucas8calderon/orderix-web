import { useState } from 'react';
import { Alert, MenuItem, TextField } from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import { Loading } from '../../../commons/components/Loading';
import { StatusBadge } from '../../../commons/components/StatusBadge';
import { downloadReport, getChannels, getDre, getProducts } from '../../../services/finance';
import { PeriodFilter } from '../dashboard-gerencial/PeriodFilter';
import { formatDay, storeToday } from '../dashboard-gerencial/dashboardPeriod';
import { QualityBar } from './Summary';
import { errorText, LoadError, money, Panel, percent, SOURCES, useLoad } from './financeUi';

const REPORTS = { dre: 'DRE', canais: 'Resultado por canal', produtos: 'Rentabilidade por produto', contas: 'Contas a pagar', receber: 'Contas a receber', caixa: 'Fluxo de caixa' };
/** Subir é ruim nestas linhas; nas outras, é bom. */
const COST_LINES = ['DEDUCTIONS', 'CMV', 'VARIABLE', 'OPERATING'];

function Change({ line, cost }) {
  if (line.change == null) return <span className="finance-muted">—</span>;
  const value = Number(line.change);
  if (value === 0) return <span className="finance-muted">Igual</span>;
  const good = cost ? value < 0 : value > 0;
  return <span className={good ? 'is-good' : 'is-negative'}>{value > 0 ? '▲' : '▼'} {percent(Math.abs(value))}</span>;
}

function LineRow({ line, child, cost, open, onToggle, onOpen }) {
  const total = line.source === 'TOTAL';
  const source = SOURCES[line.source];
  const canOpen = line.children.length > 0;
  return (
    <tr className={`${total ? 'is-total' : ''} ${child ? 'is-child' : ''}`}>
      <th scope="row">
        {canOpen && <button type="button" className="finance-line" aria-expanded={open} onClick={onToggle}>{open ? <KeyboardArrowDownIcon fontSize="small" /> : <KeyboardArrowRightIcon fontSize="small" />}{line.label}</button>}
        {!canOpen && onOpen && <button type="button" className="finance-line is-link" onClick={onOpen}>{line.label}</button>}
        {!canOpen && !onOpen && <span className="finance-line">{line.label}</span>}
      </th>
      <td className={Number(line.value) < 0 ? 'is-negative' : ''}>{money(line.value)}</td>
      <td>{percent(line.share)}</td>
      <td className="is-optional">{money(line.previous)}</td>
      <td className="is-optional"><Change line={line} cost={cost} /></td>
      <td className="is-optional">{source && <StatusBadge {...source} />}</td>
    </tr>
  );
}

function Statement({ lines, onOpenCategory }) {
  const [open, setOpen] = useState([]);
  const toggle = (key) => setOpen((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
  return (
    <div className="finance-table-wrap">
      <table className="finance-table">
        <thead><tr><th scope="col">Linha</th><th scope="col">Valor</th><th scope="col">% da líquida</th><th scope="col" className="is-optional">Período anterior</th><th scope="col" className="is-optional">Variação</th><th scope="col" className="is-optional">Origem</th></tr></thead>
        <tbody>
          {lines.map((line) => {
            const cost = COST_LINES.includes(line.key);
            return [
              <LineRow key={line.key} line={line} cost={cost} open={open.includes(line.key)} onToggle={() => toggle(line.key)} />,
              ...(open.includes(line.key) ? line.children.map((item) => (
                <LineRow
                  key={`${line.key}-${item.key}-${item.label}`}
                  line={item}
                  child
                  cost={cost}
                  onOpen={item.key.startsWith('CATEGORY:') ? () => onOpenCategory(Number(item.key.slice(9))) : undefined}
                />
              )) : []),
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}

function Channels({ rows }) {
  if (!rows.length) return <p>Nenhuma venda neste período.</p>;
  const biggest = Math.max(...rows.map((row) => Number(row.grossRevenue)), 1);
  return (
    <div className="finance-table-wrap">
      <table className="finance-table">
        <thead><tr><th scope="col">Canal</th><th scope="col">Faturamento</th><th scope="col">Margem de contribuição</th><th scope="col" className="is-optional">Pedidos</th><th scope="col" className="is-optional">Ticket</th><th scope="col" className="is-optional">Custo</th><th scope="col" className="is-optional">Taxas</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}<span className="finance-bar" aria-hidden="true"><span style={{ width: `${(Number(row.grossRevenue) / biggest) * 100}%` }} /></span></th>
              <td>{money(row.grossRevenue)}</td>
              <td className={Number(row.contribution) < 0 ? 'is-negative' : ''}>{money(row.contribution)} <small>{percent(row.contributionPercent)}</small>{!row.complete && <><br /><StatusBadge label="Dados parciais" tone="warning" /></>}</td>
              <td className="is-optional">{row.orders}</td>
              <td className="is-optional">{money(row.averageTicket)}</td>
              <td className="is-optional">{money(row.cmv)}</td>
              <td className="is-optional">{money(row.fees)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Products({ rows }) {
  const [order, setOrder] = useState('revenue');
  if (!rows.length) return <p>Nenhum produto vendido neste período.</p>;
  const list = [...rows].sort((a, b) => {
    if (order === 'worst') return (a.marginPercent == null) - (b.marginPercent == null) || Number(a.marginPercent) - Number(b.marginPercent);
    if (order === 'margin') return (a.margin == null) - (b.margin == null) || Number(b.margin) - Number(a.margin);
    return Number(b.revenue) - Number(a.revenue);
  }).slice(0, 30);
  return (
    <>
      <TextField select size="small" label="Ordenar por" value={order} onChange={(event) => setOrder(event.target.value)} sx={{ minWidth: 200, mb: 1.5 }}>
        <MenuItem value="revenue">Maior faturamento</MenuItem>
        <MenuItem value="margin">Maior margem em reais</MenuItem>
        <MenuItem value="worst">Menor margem percentual</MenuItem>
      </TextField>
      <div className="finance-table-wrap">
        <table className="finance-table">
          <thead><tr><th scope="col">Produto</th><th scope="col">Faturamento</th><th scope="col">Margem</th><th scope="col" className="is-optional">Quantidade</th><th scope="col" className="is-optional">Custo</th></tr></thead>
          <tbody>
            {list.map((row) => (
              <tr key={`${row.productId}-${row.name}`}>
                <th scope="row">{row.name}</th>
                <td>{money(row.revenue)}</td>
                <td className={Number(row.margin) < 0 ? 'is-negative' : ''}>{row.margin == null ? <StatusBadge label="Sem custo" tone="warning" /> : <>{money(row.margin)} <small>{percent(row.marginPercent)}</small></>}</td>
                <td className="is-optional">{row.quantity}</td>
                <td className="is-optional">{money(row.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 30 && <p className="finance-note">Mostrando 30 produtos. A exportação traz até 200.</p>}
    </>
  );
}

export function DreReport({ onOpenEntries }) {
  const [selection, setSelection] = useState({ kind: 'MONTH', period: 'MONTH' });
  const [message, setMessage] = useState('');
  const { period, from, to } = selection;
  const params = { period, from, to };
  const { data, error, loading, reload } = useLoad(() => Promise.all([getDre(params), getChannels(params), getProducts(params)]), `${period}${from}${to}`);
  const [dre, channels, products] = data || [];
  const today = storeToday();

  const download = async (event) => {
    setMessage('');
    try {
      await downloadReport(event.target.value, params);
    } catch (failure) {
      setMessage(errorText(failure));
    }
  };

  return (
    <>
      <PeriodFilter selection={selection} onChange={setSelection} firstOrderDate={`${Number(today.slice(0, 4)) - 1}${today.slice(4)}`} shownFrom={dre?.from} shownTo={dre?.to} />
      {message && <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>}
      {error && <LoadError message={error} onRetry={reload} />}
      {!dre && loading && <Loading loadingMessage="Montando o DRE..." />}
      {dre && (
        <div className={loading ? 'finance-updating' : ''}>
          <Panel
            title="DRE gerencial"
            description={`Por competência. Comparado com ${formatDay(dre.previousFrom)} a ${formatDay(dre.previousTo)}.`}
            actions={(
              <TextField select size="small" label="Exportar CSV" value="" onChange={download} sx={{ minWidth: 170 }}>
                {Object.entries(REPORTS).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
              </TextField>
            )}
          >
            {!dre.quality.complete && <Alert severity="warning" sx={{ mb: 2 }}><strong>Resultado parcial estimado.</strong> {dre.alerts[0]}</Alert>}
            {dre.alerts.slice(dre.quality.complete ? 0 : 1).map((alert) => <Alert key={alert} severity="info" sx={{ mb: 2 }}>{alert}</Alert>)}
            <Statement lines={dre.lines} onOpenCategory={(categoryId) => onOpenEntries({ by: 'COMPETENCE', categoryId, from: dre.from, to: dre.to })} />
            <QualityBar quality={dre.quality} />
            <details className="finance-details">
              <summary>Por que o valor é diferente do painel?</summary>
              <dl>
                <div><dt>Faturamento no painel</dt><dd>{money(dre.bridge.dashboardRevenue)}</dd></div>
                <div><dt>+ Descontos concedidos</dt><dd>{money(dre.bridge.discounts)}</dd></div>
                <div><dt>+ Taxa de serviço das mesas</dt><dd>{money(dre.bridge.tableService)}</dd></div>
                <div><dt>− Entrega feita pelo marketplace</dt><dd>{money(dre.bridge.thirdPartyDelivery)}</dd></div>
                <div><dt>Desconto das mesas, que o painel não abate</dt><dd>{money(Number(dre.bridge.grossRevenue) - Number(dre.bridge.dashboardRevenue) - Number(dre.bridge.discounts) - Number(dre.bridge.tableService) + Number(dre.bridge.thirdPartyDelivery))}</dd></div>
                <div><dt>Receita bruta no DRE</dt><dd>{money(dre.bridge.grossRevenue)}</dd></div>
              </dl>
            </details>
          </Panel>
          <Panel title="Resultado por canal" description="Percentual sobre o faturamento do canal. Margem de contribuição não é lucro líquido: não desconta as despesas da loja."><Channels rows={channels} /></Panel>
          <Panel title="Rentabilidade por produto" description="Preço vendido menos descontos e custo cadastrado. Taxas e despesas não entram."><Products rows={products} /></Panel>
        </div>
      )}
    </>
  );
}
