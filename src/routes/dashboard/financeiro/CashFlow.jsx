import { useState } from 'react';
import { Alert, Button, MenuItem, TextField } from '@mui/material';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EmptyState } from '../../../commons/components/EmptyState';
import { Loading } from '../../../commons/components/Loading';
import { createAccount, createMovement, getAccounts, getCashFlow } from '../../../services/finance';
import { formatDay, storeToday } from '../dashboard-gerencial/dashboardPeriod';
import { AccountField } from './Entries';
import { compact, DateField, FormDialog, LoadError, money, MoneyField, monthRange, Panel, Stat, useLoad } from './financeUi';

const TYPES = { CASH: 'Caixa físico', BANK: 'Conta bancária', WALLET: 'Carteira digital' };
const MOVEMENTS = {
  TRANSFER: { label: 'Transferência entre contas', from: true, to: true },
  CONTRIBUTION: { label: 'Aporte do sócio', to: true },
  LOAN: { label: 'Empréstimo recebido', to: true },
  LOAN_PAYMENT: { label: 'Pagamento de empréstimo (principal)', from: true },
  DISTRIBUTION: { label: 'Retirada ou distribuição de lucro', from: true },
  ADJUSTMENT_IN: { label: 'Ajuste de saldo: entrada', to: true },
  ADJUSTMENT_OUT: { label: 'Ajuste de saldo: saída', from: true },
};

function AccountDialog({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', type: 'BANK', openingBalance: '', openingDate: storeToday() });
  const set = (name, value) => setForm((current) => ({ ...current, [name]: value }));
  return (
    <FormDialog
      title="Nova conta"
      disabled={!form.name.trim() || !form.openingDate}
      onClose={onClose}
      onSubmit={async () => { await createAccount({ ...form, openingBalance: form.openingBalance || 0 }); onSaved(); }}
    >
      <p className="finance-dialog-text">É só um controle da loja. A Weper não acessa o seu banco.</p>
      <TextField select fullWidth label="Tipo" value={form.type} onChange={(event) => set('type', event.target.value)}>
        {Object.entries(TYPES).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
      </TextField>
      <TextField
        fullWidth
        autoFocus
        label="Nome"
        placeholder="Ex.: Conta da loja"
        value={form.name}
        inputProps={{ maxLength: 60 }}
        onChange={(event) => set('name', event.target.value)}
      />
      <div className="finance-fields">
        <MoneyField label="Saldo inicial" value={form.openingBalance} onChange={(value) => set('openingBalance', value)} />
        <DateField
          label="Saldo no começo do dia"
          value={form.openingDate}
          inputProps={{ max: storeToday() }}
          onChange={(event) => set('openingDate', event.target.value)}
        />
      </div>
    </FormDialog>
  );
}

function MovementDialog({ accounts, onClose, onSaved }) {
  const [form, setForm] = useState({ type: 'CONTRIBUTION', fromAccountId: '', toAccountId: '', amount: '', movedOn: storeToday(), notes: '' });
  const set = (name, value) => setForm((current) => ({ ...current, [name]: value }));
  const type = MOVEMENTS[form.type];
  const same = type.from && type.to && form.fromAccountId !== '' && form.fromAccountId === form.toAccountId;
  const invalid = !Number(form.amount) || (type.from && !form.fromAccountId) || (type.to && !form.toAccountId) || same;

  const save = async (key) => {
    await createMovement({
      ...form, fromAccountId: type.from ? form.fromAccountId : null, toAccountId: type.to ? form.toAccountId : null,
    }, key);
    onSaved();
  };

  return (
    <FormDialog title="Nova movimentação" disabled={invalid} onClose={onClose} onSubmit={save}>
      <p className="finance-dialog-text">Muda o saldo das contas, mas não entra no DRE.</p>
      <TextField select fullWidth label="Tipo" value={form.type} onChange={(event) => set('type', event.target.value)}>
        {Object.entries(MOVEMENTS).map(([key, row]) => <MenuItem key={key} value={key}>{row.label}</MenuItem>)}
      </TextField>
      <div className="finance-fields">
        {type.from && <AccountField accounts={accounts} value={form.fromAccountId} onChange={(value) => set('fromAccountId', value)} label="Saiu de" />}
        {type.to && <AccountField accounts={accounts} value={form.toAccountId} onChange={(value) => set('toAccountId', value)} label="Entrou em" />}
      </div>
      {same && <Alert severity="warning">Escolha contas diferentes.</Alert>}
      <div className="finance-fields">
        <MoneyField label="Valor" value={form.amount} onChange={(value) => set('amount', value)} />
        <DateField label="Data" value={form.movedOn} inputProps={{ max: storeToday() }} onChange={(event) => set('movedOn', event.target.value)} />
      </div>
      <TextField
        fullWidth
        label="Observação (opcional)"
        value={form.notes}
        inputProps={{ maxLength: 200 }}
        onChange={(event) => set('notes', event.target.value)}
      />
    </FormDialog>
  );
}

function DayTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="overview-chart-tooltip">
      <strong>{formatDay(row.day)}{row.forecast ? ' (com previsão)' : ''}</strong>
      <span>Entradas: {money(row.in)}</span>
      <span>Saídas: {money(row.out)}</span>
      <span>Saldo: {money(row.balance)}</span>
    </div>
  );
}

function FlowResult({ flow, single }) {
  const today = storeToday();
  const days = flow.days.map((row) => ({
    ...row,
    label: row.day.slice(8),
    past: row.day <= today ? Number(row.balance) : null,
    future: row.day >= today ? Number(row.balance) : null,
  }));
  const moved = days.filter((row) => Number(row.in) || Number(row.out));
  return (
    <>
      <dl className="finance-stats">
        <Stat label="Saldo inicial" value={money(flow.openingBalance)} />
        <Stat label="Entrou" value={money(flow.received)} />
        <Stat label="Saiu" value={money(flow.paid)} />
        <Stat label="Saldo realizado" value={money(flow.closingBalance)} negative={Number(flow.closingBalance) < 0} />
        {!single && (
          <Stat
            label="Saldo previsto no fim"
            value={money(flow.projectedBalance)}
            hint={`Previsto: entram ${money(flow.expectedIn)} e saem ${money(flow.expectedOut)}`}
            negative={Number(flow.projectedBalance) < 0}
          />
        )}
      </dl>
      {!single && (Number(flow.overdueIn) > 0 || Number(flow.overdueOut) > 0) && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Fora da previsão, porque o prazo já passou: {money(flow.overdueIn)} a confirmar em Contas a receber
          e {money(flow.overdueOut)} vencidos em Contas a pagar.
        </Alert>
      )}
      {!single && Number(flow.projectedBalance) < 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Pelo que está previsto, o caixa termina este mês negativo. Confira os vencimentos e os recebimentos.
        </Alert>
      )}
      <div className="finance-legend is-line"><span>Saldo</span><span className="is-forecast">Previsão</span></div>
      <div className="finance-chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={days} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={16} />
            <YAxis tickLine={false} axisLine={false} width={64} tickFormatter={compact} />
            <ReferenceLine y={0} stroke="var(--color-text-muted)" />
            <Tooltip content={<DayTooltip />} />
            <Line type="stepAfter" dataKey="past" stroke="var(--finance-revenue)" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line type="stepAfter" dataKey="future" stroke="var(--finance-revenue)" strokeWidth={2} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {moved.length > 0 && (
        <div className="finance-table-wrap">
          <table className="finance-table">
            <thead>
              <tr><th scope="col">Dia</th><th scope="col">Entradas</th><th scope="col">Saídas</th><th scope="col">Saldo</th></tr>
            </thead>
            <tbody>
              {moved.map((row) => (
                <tr key={row.day}>
                  <th scope="row">{row.label}/{row.day.slice(5, 7)}{row.forecast && <small> previsto</small>}</th>
                  <td>{money(row.in)}</td>
                  <td>{money(row.out)}</td>
                  <td className={Number(row.balance) < 0 ? 'is-negative' : ''}>{money(row.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function CashFlow() {
  const [range, setRange] = useState(() => monthRange());
  const [accountId, setAccountId] = useState('');
  const [dialog, setDialog] = useState('');
  const { data, error, loading, reload } = useLoad(
    () => Promise.all([getAccounts(), getCashFlow({ ...range, accountId: accountId || undefined })]),
    `${range.from}|${accountId}`,
  );
  const [accounts, flow] = data || [];

  return (
    <Panel
      title="Fluxo de caixa"
      description="O dinheiro que entrou e saiu, e o que está previsto."
      actions={accounts?.length > 0 && (
        <>
          <Button onClick={() => setDialog('account')}>Nova conta</Button>
          <Button variant="outlined" onClick={() => setDialog('movement')}>Nova movimentação</Button>
        </>
      )}
    >
      {error && <LoadError message={error} onRetry={reload} />}
      {!data && loading && <Loading loadingMessage="Calculando o caixa..." />}
      {accounts?.length === 0 && (
        <EmptyState
          title="Onde o dinheiro da loja fica?"
          description="Cadastre o caixa físico, a conta do banco ou a carteira digital com o saldo de hoje."
          actionLabel="Cadastrar conta"
          onAction={() => setDialog('account')}
        />
      )}
      {accounts?.length > 0 && (
        <div className={loading ? 'finance-updating' : ''}>
          <div className="finance-filters">
            <TextField
              size="small"
              type="month"
              label="Mês"
              InputLabelProps={{ shrink: true }}
              value={range.from.slice(0, 7)}
              onChange={(event) => event.target.value && setRange(monthRange(event.target.value))}
            />
            <TextField
              select
              size="small"
              label="Conta"
              value={accountId}
              onChange={(event) => setAccountId(event.target.value)}
              SelectProps={{ displayEmpty: true }}
              InputLabelProps={{ shrink: true }}
              sx={{ minWidth: 180 }}
            >
              <MenuItem value="">Todas</MenuItem>
              {accounts.map((row) => <MenuItem key={row.id} value={row.id}>{row.name}</MenuItem>)}
            </TextField>
          </div>
          <FlowResult flow={flow} single={accountId !== ''} />
        </div>
      )}
      {dialog === 'account' && <AccountDialog onClose={() => setDialog('')} onSaved={reload} />}
      {dialog === 'movement' && <MovementDialog accounts={accounts} onClose={() => setDialog('')} onSaved={reload} />}
    </Panel>
  );
}
