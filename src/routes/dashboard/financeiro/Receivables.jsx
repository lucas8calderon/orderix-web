import { useState } from 'react';
import { Alert, Button, MenuItem, TextField } from '@mui/material';
import { EmptyState } from '../../../commons/components/EmptyState';
import { Loading } from '../../../commons/components/Loading';
import { StatusBadge } from '../../../commons/components/StatusBadge';
import { confirmReceipt, confirmReceipts, getAccounts, getReceivables, reverseReceipts } from '../../../services/finance';
import { formatDay, storeToday } from '../dashboard-gerencial/dashboardPeriod';
import { AccountField, Entries, NoAccount } from './Entries';
import { DateField, FormDialog, LoadError, METHODS, money, MoneyField, monthRange, Panel, Stat, STATUS, useLoad } from './financeUi';

/** Sem prazo informado a loja ainda não sabe quando cai; passar da data só pede conferência. */
const SALE_STATUS = { ...STATUS, LATE: { label: 'A confirmar', tone: 'warning' } };
const pendingOf = (row) => Number((Number(row.expected) - Number(row.received)).toFixed(2));
const SHOW = {
  OPEN: ['Em aberto', (row) => row.status !== 'RECEIVED'],
  RECEIVED: ['Recebidas', (row) => row.status === 'RECEIVED'],
  ALL: ['Todas', () => true],
};
const methodName = (row) => METHODS[row.method] || row.method;

function ConfirmDialog({ row, onClose, onSaved }) {
  const { data: accounts, error } = useLoad(getAccounts);
  const pending = pendingOf(row);
  const [form, setForm] = useState({ accountId: '', receivedOn: storeToday(), amount: Math.max(pending, 0) || '' });
  const set = (name, value) => setForm((current) => ({ ...current, [name]: value }));
  const accountId = form.accountId || (accounts?.length === 1 ? accounts[0].id : '');

  const save = async (key) => {
    await confirmReceipt({ ...form, accountId, saleOn: row.saleOn, channel: row.channel, method: row.method }, key);
    onSaved();
  };

  return (
    <FormDialog title="Confirmar recebimento" submitLabel="Confirmar" disabled={!accountId || !Number(form.amount)} onClose={onClose} onSubmit={save}>
      <p className="finance-dialog-text">
        {row.channelLabel}, {methodName(row)}, vendas de {formatDay(row.saleOn)}. Confira no extrato quanto caiu na conta.
      </p>
      {error && <Alert severity="error">{error}</Alert>}
      {accounts?.length === 0 && <NoAccount />}
      {accounts?.length > 0 && (
        <AccountField accounts={accounts} value={accountId} onChange={(value) => set('accountId', value)} label="Entrou em" />
      )}
      <div className="finance-fields">
        <MoneyField label="Valor recebido" value={form.amount} onChange={(value) => set('amount', value)} />
        <DateField
          label="Data"
          value={form.receivedOn}
          inputProps={{ min: row.saleOn, max: storeToday() }}
          onChange={(event) => set('receivedOn', event.target.value)}
        />
      </div>
    </FormDialog>
  );
}

function ConfirmDueDialog({ rows, onClose, onSaved }) {
  const { data: accounts, error } = useLoad(getAccounts);
  const [chosen, setChosen] = useState('');
  const accountId = chosen || (accounts?.length === 1 ? accounts[0].id : '');
  const total = rows.reduce((sum, row) => sum + pendingOf(row), 0);

  const save = async (key) => {
    await confirmReceipts(rows.map((row) => ({
      accountId, saleOn: row.saleOn, channel: row.channel, method: row.method, receivedOn: row.expectedOn, amount: pendingOf(row),
    })), key);
    onSaved();
  };

  return (
    <FormDialog title="Confirmar recebimentos" submitLabel={`Confirmar ${rows.length}`} disabled={!accountId} onClose={onClose} onSubmit={save}>
      <p className="finance-dialog-text">
        {rows.length} recebimentos, {money(total)} no total. Cada um entra na data prevista, já sem as taxas informadas.
        Confira no extrato antes.
      </p>
      {error && <Alert severity="error">{error}</Alert>}
      {accounts?.length === 0 && <NoAccount />}
      {accounts?.length > 0 && <AccountField accounts={accounts} value={accountId} onChange={setChosen} label="Entrou em" />}
    </FormDialog>
  );
}

function Sale({ row, onConfirm, onUndo }) {
  let action = <span />;
  if (row.method !== 'CASH') {
    action = row.status === 'RECEIVED'
      ? <Button size="small" color="inherit" onClick={onUndo}>Desfazer</Button>
      : (
        <Button size="small" onClick={onConfirm} aria-label={`Confirmar ${row.channelLabel} ${methodName(row)} de ${formatDay(row.saleOn)}`}>
          Confirmar
        </Button>
      );
  }
  return (
    <li>
      <div className="finance-entries__main">
        <strong>{row.channelLabel} · {methodName(row)}</strong>
        <span>Vendas de {formatDay(row.saleOn)}{row.fees == null ? ' · taxa não informada' : ''}</span>
      </div>
      <span className="finance-entries__due">{row.expectedOn ? `Previsto ${formatDay(row.expectedOn)}` : ''}</span>
      <StatusBadge {...(SALE_STATUS[row.status] || STATUS.EXPECTED)} />
      <span className="finance-entries__value">{money(row.expected)}</span>
      {action}
    </li>
  );
}

export function Receivables() {
  const [range, setRange] = useState(() => monthRange());
  const [selected, setSelected] = useState(null);
  const [undo, setUndo] = useState(null);
  const [show, setShow] = useState('OPEN');
  const [confirmDue, setConfirmDue] = useState(false);
  const { data, error, loading, reload } = useLoad(() => getReceivables(range), range.from);
  const rows = (data || []).filter(SHOW[show][1]);
  const due = (data || []).filter((row) => row.status !== 'RECEIVED' && row.expectedOn <= storeToday() && pendingOf(row) > 0);
  const sum = (field) => (data || []).reduce((total, row) => total + (Number(row[field]) || 0), 0);

  return (
    <>
      <Panel
        title="Vendas a receber"
        description="Venda aprovada ainda não é dinheiro na conta. Confirme quando o valor cair. Dinheiro em espécie entra no caixa no dia da venda."
        actions={due.length > 1 && <Button variant="outlined" onClick={() => setConfirmDue(true)}>Confirmar {due.length} de uma vez</Button>}
      >
        <div className="finance-filters">
          <TextField
            size="small"
            type="month"
            label="Mês da venda"
            InputLabelProps={{ shrink: true }}
            inputProps={{ max: storeToday().slice(0, 7) }}
            value={range.from.slice(0, 7)}
            onChange={(event) => event.target.value && setRange(monthRange(event.target.value))}
          />
          <TextField select size="small" label="Situação" value={show} onChange={(event) => setShow(event.target.value)}>
            {Object.entries(SHOW).map(([key, [label]]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
          </TextField>
        </div>
        {error && <LoadError message={error} onRetry={reload} />}
        {!data && loading && <Loading loadingMessage="Carregando as vendas..." />}
        {data?.length === 0 && <EmptyState title="Nenhuma venda neste mês" />}
        {data?.length > 0 && (
          <div className={loading ? 'finance-updating' : ''}>
            <dl className="finance-stats">
              <Stat label="Vendido" value={money(sum('gross'))} />
              <Stat label="Taxas informadas" value={money(sum('fees'))} />
              <Stat label="Recebido" value={money(sum('received'))} />
            </dl>
            {rows.length === 0 && <EmptyState title={show === 'OPEN' ? 'Tudo recebido neste mês' : 'Nada recebido neste mês'} />}
            <ul className="finance-entries is-receivable">
              {rows.map((row) => (
                <Sale
                  key={`${row.saleOn}-${row.channel}-${row.method}`}
                  row={row}
                  onConfirm={() => setSelected(row)}
                  onUndo={() => setUndo(row)}
                />
              ))}
            </ul>
          </div>
        )}
      </Panel>
      <Entries kind="INCOME" />
      {selected && <ConfirmDialog row={selected} onClose={() => setSelected(null)} onSaved={reload} />}
      {confirmDue && <ConfirmDueDialog rows={due} onClose={() => setConfirmDue(false)} onSaved={reload} />}
      {undo && (
        <FormDialog
          title="Desfazer recebimento"
          submitLabel="Desfazer"
          danger
          onClose={() => setUndo(null)}
          onSubmit={async () => {
            await reverseReceipts({ saleOn: undo.saleOn, channel: undo.channel, method: undo.method });
            reload();
          }}
        >
          <p className="finance-dialog-text">O valor de {money(undo.received)} volta a ficar como previsto.</p>
        </FormDialog>
      )}
    </>
  );
}
