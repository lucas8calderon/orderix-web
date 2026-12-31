import { useState } from 'react';
import { Alert, Button, FormControl, FormControlLabel, FormLabel, MenuItem, Radio, RadioGroup, TextField } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import BlockIcon from '@mui/icons-material/Block';
import HistoryIcon from '@mui/icons-material/History';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import { EmptyState } from '../../../commons/components/EmptyState';
import { Loading } from '../../../commons/components/Loading';
import { RowActions } from '../../../commons/components/RowActions';
import { StatusBadge } from '../../../commons/components/StatusBadge';
import {
  cancelEntry, createEntry, getAccounts, getCategories, getEntries, getSettlements, getSuppliers, reverseSettlement, settleEntry, updateEntry,
} from '../../../services/finance';
import { formatDay, storeToday } from '../dashboard-gerencial/dashboardPeriod';
import { DateField, FormDialog, LoadError, money, MoneyField, monthRange, Panel, Stat, STATUS, useLoad } from './financeUi';

const FREQUENCIES = {
  WEEKLY: 'Toda semana', BIWEEKLY: 'A cada 15 dias', MONTHLY: 'Todo mês', QUARTERLY: 'A cada 3 meses',
  SEMIANNUAL: 'A cada 6 meses', YEARLY: 'Todo ano',
};
const SCOPES = { ONE: 'Só esta conta', NEXT: 'Esta e as próximas', RULE: 'Só as próximas que ainda não venceram' };
/** Fixa ou variável conforme o lugar no resultado; a pessoa pode trocar. */
const behaviorOf = (category) => (category?.section === 'OPERATING' ? 'FIXED' : 'VARIABLE');

function EntryDialog({ kind, entry, onClose, onSaved }) {
  const { data, error } = useLoad(() => Promise.all([getCategories(), getSuppliers()]));
  const [form, setForm] = useState(() => (entry ? {
    description: entry.description, categoryId: entry.categoryId, supplierId: entry.supplierId || '', behavior: entry.behavior,
    amount: Number(entry.amount), dueOn: entry.dueOn, competenceOn: entry.competenceOn, notes: entry.notes || '', scope: 'ONE',
  } : {
    description: '', categoryId: '', supplierId: '', behavior: 'FIXED', amount: '', dueOn: storeToday(), competenceOn: '',
    notes: '', repeat: 'NONE', installments: '2', frequency: 'MONTHLY', endsOn: '',
  }));
  const set = (name, value) => setForm((current) => ({ ...current, [name]: value }));
  const [all, suppliers] = data || [[], []];
  const categories = all.filter((row) => row.kind === kind);
  const category = categories.find((row) => row.id === form.categoryId);
  const expense = kind === 'EXPENSE';
  const parts = Number(form.installments);
  const invalid = !form.description.trim() || !form.categoryId || !Number(form.amount) || !form.dueOn
    || (form.repeat === 'PARTS' && !(Number.isInteger(parts) && parts >= 2 && parts <= 60));

  const chooseCategory = (event) => {
    const id = Number(event.target.value);
    setForm((current) => ({ ...current, categoryId: id, behavior: behaviorOf(categories.find((row) => row.id === id)) }));
  };

  const save = async (key) => {
    const body = {
      description: form.description, categoryId: form.categoryId, supplierId: form.supplierId || null, behavior: form.behavior,
      amount: form.amount, dueOn: form.dueOn, competenceOn: form.competenceOn || null, notes: form.notes,
    };
    if (entry) {
      await updateEntry(entry.id, { ...body, scope: form.scope });
    } else {
      const recurring = form.repeat === 'RECURRING';
      await createEntry({
        ...body,
        kind,
        installments: form.repeat === 'PARTS' ? parts : null,
        frequency: recurring ? form.frequency : null,
        endsOn: recurring ? form.endsOn || null : null,
      }, key);
    }
    onSaved();
  };

  return (
    <FormDialog
      title={`${entry ? 'Editar' : 'Nova'} ${expense ? 'despesa' : 'receita'}`}
      disabled={invalid || !data}
      onSubmit={save}
      onClose={onClose}
    >
      {error && <Alert severity="error">{error}</Alert>}
      <TextField
        fullWidth
        autoFocus
        label="Descrição"
        value={form.description}
        inputProps={{ maxLength: 120 }}
        onChange={(event) => set('description', event.target.value)}
      />
      <TextField select fullWidth label="Categoria" value={data ? form.categoryId : ''} onChange={chooseCategory}>
        {categories.map((row) => (
          <MenuItem key={row.id} value={row.id}>{row.name}<small className="finance-option">{row.group}</small></MenuItem>
        ))}
      </TextField>
      {category?.section === 'OUT_OF_DRE' && (
        <Alert severity="info">
          Compra para estoque ou equipamento sai do caixa, mas não entra no DRE. O custo aparece quando o produto é vendido.
        </Alert>
      )}
      <div className="finance-fields">
        <MoneyField
          label={form.repeat === 'PARTS' ? 'Valor total' : 'Valor'}
          value={form.amount}
          onChange={(value) => set('amount', value)}
        />
        <DateField
          label={form.repeat === 'PARTS' ? 'Primeiro vencimento' : 'Vencimento'}
          value={form.dueOn}
          onChange={(event) => set('dueOn', event.target.value)}
        />
      </div>
      {!entry && (
        <TextField select fullWidth label="Repetição" value={form.repeat} onChange={(event) => set('repeat', event.target.value)}>
          <MenuItem value="NONE">Não se repete</MenuItem>
          {expense && <MenuItem value="RECURRING">Conta recorrente</MenuItem>}
          <MenuItem value="PARTS">Parcelar</MenuItem>
        </TextField>
      )}
      {form.repeat === 'PARTS' && (
        <TextField
          fullWidth
          type="number"
          label="Número de parcelas"
          value={form.installments}
          inputProps={{ min: 2, max: 60 }}
          helperText="O valor inteiro entra no resultado do mês em que a despesa aconteceu."
          onChange={(event) => set('installments', event.target.value)}
        />
      )}
      {form.repeat === 'RECURRING' && (
        <div className="finance-fields">
          <TextField select fullWidth label="Frequência" value={form.frequency} onChange={(event) => set('frequency', event.target.value)}>
            {Object.entries(FREQUENCIES).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
          </TextField>
          <DateField label="Termina em (opcional)" value={form.endsOn} onChange={(event) => set('endsOn', event.target.value)} />
        </div>
      )}
      {form.repeat !== 'RECURRING' && (
        <DateField
          label="Data a que se refere (competência)"
          value={form.competenceOn}
          helperText="Em branco, vale a data do vencimento."
          onChange={(event) => set('competenceOn', event.target.value)}
        />
      )}
      {expense && (
        <div className="finance-fields">
          <TextField select fullWidth label="Tipo" value={form.behavior} onChange={(event) => set('behavior', event.target.value)}>
            <MenuItem value="FIXED">Fixa</MenuItem>
            <MenuItem value="VARIABLE">Variável</MenuItem>
          </TextField>
          <TextField
            select
            fullWidth
            label="Fornecedor (opcional)"
            value={data ? form.supplierId : ''}
            onChange={(event) => set('supplierId', event.target.value)}
          >
            <MenuItem value="">Nenhum</MenuItem>
            {suppliers.map((row) => <MenuItem key={row.id} value={row.id}>{row.name}</MenuItem>)}
          </TextField>
        </div>
      )}
      <TextField
        fullWidth
        multiline
        maxRows={4}
        label="Observações (opcional)"
        value={form.notes}
        inputProps={{ maxLength: 500 }}
        onChange={(event) => set('notes', event.target.value)}
      />
      {entry?.recurrenceId && (
        <FormControl>
          <FormLabel id="finance-scope">Aplicar a mudança em</FormLabel>
          <RadioGroup aria-labelledby="finance-scope" value={form.scope} onChange={(event) => set('scope', event.target.value)}>
            {Object.entries(SCOPES).map(([key, label]) => (
              <FormControlLabel key={key} value={key} control={<Radio />} label={label} />
            ))}
          </RadioGroup>
          {form.scope !== 'ONE' && (
            <p className="finance-dialog-text">
              As datas e as observações não mudam nas próximas. Contas pagas e meses fechados ficam como estão.
            </p>
          )}
        </FormControl>
      )}
    </FormDialog>
  );
}

export function AccountField({ accounts, value, onChange, label }) {
  return (
    <TextField select fullWidth label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      {accounts.map((row) => <MenuItem key={row.id} value={row.id}>{row.name}</MenuItem>)}
    </TextField>
  );
}

export function NoAccount() {
  return (
    <Alert severity="info">
      Cadastre primeiro onde o dinheiro fica (caixa físico, banco ou carteira digital) na aba Fluxo de caixa.
    </Alert>
  );
}

function SettleDialog({ entry, onClose, onSaved }) {
  const income = entry.kind === 'INCOME';
  const { data: accounts, error } = useLoad(getAccounts);
  const open = Number((Number(entry.amount) - Number(entry.paid)).toFixed(2));
  const [form, setForm] = useState({ accountId: '', settledOn: storeToday(), amount: open, interest: '', discount: '' });
  const set = (name, value) => setForm((current) => ({ ...current, [name]: value }));
  const accountId = form.accountId || (accounts?.length === 1 ? accounts[0].id : '');
  const total = (Number(form.amount) || 0) + (Number(form.interest) || 0) - (Number(form.discount) || 0);
  const tooMuch = Number(form.amount) > open;

  const save = async (key) => {
    await settleEntry(entry.id, { ...form, accountId, interest: form.interest || null, discount: form.discount || null }, key);
    onSaved();
  };

  return (
    <FormDialog
      title={income ? 'Registrar recebimento' : 'Registrar pagamento'}
      submitLabel="Registrar"
      disabled={!accountId || !Number(form.amount) || tooMuch}
      onSubmit={save}
      onClose={onClose}
    >
      <p className="finance-dialog-text">
        <strong>{entry.description}</strong><br />
        Em aberto: {money(open)}. Isto é só um registro: nenhum dinheiro é movimentado.
      </p>
      {error && <Alert severity="error">{error}</Alert>}
      {accounts?.length === 0 && <NoAccount />}
      {accounts?.length > 0 && (
        <AccountField
          accounts={accounts}
          value={accountId}
          onChange={(value) => set('accountId', value)}
          label={income ? 'Entrou em' : 'Saiu de'}
        />
      )}
      <div className="finance-fields">
        <MoneyField
          label="Valor da conta"
          value={form.amount}
          error={tooMuch}
          helperText={tooMuch ? 'Maior que o saldo em aberto.' : 'Pode ser parcial.'}
          onChange={(value) => set('amount', value)}
        />
        <DateField
          label="Data"
          value={form.settledOn}
          inputProps={{ max: storeToday() }}
          onChange={(event) => set('settledOn', event.target.value)}
        />
      </div>
      <div className="finance-fields">
        <MoneyField label="Juros e multa" value={form.interest} onChange={(value) => set('interest', value)} />
        <MoneyField label="Desconto" value={form.discount} onChange={(value) => set('discount', value)} />
      </div>
      <p className="finance-dialog-text">Total {income ? 'recebido' : 'pago'}: <strong>{money(total)}</strong></p>
    </FormDialog>
  );
}

function SettlementsDialog({ entry, onClose, onSaved }) {
  const { data, error } = useLoad(() => getSettlements(entry.id));
  const active = (data || []).filter((row) => !row.reversed);
  const last = active[active.length - 1];
  return (
    <FormDialog
      title="Pagamentos registrados"
      submitLabel="Desfazer o último"
      danger
      disabled={!last}
      onClose={onClose}
      onSubmit={async () => { await reverseSettlement(last.id); onSaved(); }}
    >
      {error && <Alert severity="error">{error}</Alert>}
      <ul className="finance-list">
        {(data || []).map((row) => (
          <li key={row.id} className={row.reversed ? 'is-off' : ''}>
            <span>{formatDay(row.settledOn)} · {row.account}{row.reversed ? ' · desfeito' : ''}</span>
            <strong>{money(Number(row.amount) + Number(row.interest) - Number(row.discount))}</strong>
          </li>
        ))}
      </ul>
    </FormDialog>
  );
}

function CancelDialog({ entry, onClose, onSaved }) {
  const [reason, setReason] = useState('');
  const [end, setEnd] = useState('ONE');
  return (
    <FormDialog
      title="Cancelar conta"
      submitLabel="Cancelar conta"
      danger
      onClose={onClose}
      onSubmit={async () => { await cancelEntry(entry.id, { reason, endRecurrence: end === 'ALL' }); onSaved(); }}
    >
      <p className="finance-dialog-text">
        <strong>{entry.description}</strong>, {money(entry.amount)}. A conta sai dos cálculos, e o registro fica no histórico.
      </p>
      {entry.recurrenceId && (
        <RadioGroup aria-label="O que cancelar" value={end} onChange={(event) => setEnd(event.target.value)}>
          <FormControlLabel value="ONE" control={<Radio />} label="Só esta conta" />
          <FormControlLabel value="ALL" control={<Radio />} label="Esta e todas as próximas, encerrando a repetição" />
        </RadioGroup>
      )}
      <TextField
        fullWidth
        label="Motivo (opcional)"
        value={reason}
        inputProps={{ maxLength: 200 }}
        onChange={(event) => setReason(event.target.value)}
      />
    </FormDialog>
  );
}

function EntryRow({ row, onAction }) {
  const expense = row.kind === 'EXPENSE';
  const status = !expense && row.status === 'PAID' ? STATUS.RECEIVED : STATUS[row.status];
  const active = row.status !== 'CANCELLED';
  const paid = Number(row.paid) > 0;
  const actions = [
    active && row.status !== 'PAID' && {
      key: 'settle', label: expense ? 'Registrar pagamento' : 'Registrar recebimento', icon: <PaymentsOutlinedIcon fontSize="small" />,
    },
    paid && { key: 'history', label: 'Ver ou desfazer pagamentos', icon: <HistoryIcon fontSize="small" /> },
    !paid && { key: 'cancel', label: 'Cancelar conta', icon: <BlockIcon fontSize="small" /> },
  ].filter(Boolean).map((item) => ({ ...item, onClick: () => onAction(item.key, row) }));

  return (
    <li>
      <div className="finance-entries__main">
        <strong>{row.description}{row.installments ? ` (${row.installment}/${row.installments})` : ''}</strong>
        <span>{row.category}{row.supplier ? ` · ${row.supplier}` : ''}{row.recurrenceId ? ' · recorrente' : ''}</span>
      </div>
      <span className="finance-entries__due">Vence {formatDay(row.dueOn)}</span>
      <StatusBadge {...status} />
      <span className="finance-entries__value">
        {money(row.amount)}
        {paid && row.status !== 'PAID' && <small>falta {money(Number(row.amount) - Number(row.paid))}</small>}
      </span>
      {active ? <RowActions name={row.description} onEdit={() => onAction('edit', row)} extraItems={actions} /> : <span />}
    </li>
  );
}

/** Contas a pagar (EXPENSE) ou outras receitas (INCOME). */
export function Entries({ kind = 'EXPENSE', initial }) {
  const expense = kind === 'EXPENSE';
  const [filter, setFilter] = useState({ by: 'DUE', status: '', categoryId: '', ...monthRange(), ...initial });
  const [page, setPage] = useState(0);
  const [dialog, setDialog] = useState(null);
  const params = {
    kind, page, size: 50, ...filter, status: filter.status || undefined, categoryId: filter.categoryId || undefined,
  };
  const { data, error, loading, reload } = useLoad(() => getEntries(params), JSON.stringify(params));
  const change = (values) => { setPage(0); setFilter((current) => ({ ...current, ...values })); };
  const Dialog = dialog && { edit: EntryDialog, settle: SettleDialog, history: SettlementsDialog, cancel: CancelDialog }[dialog.type];

  return (
    <Panel
      title={expense ? 'Contas a pagar' : 'Outras receitas'}
      description={expense ? 'Despesas e contas da loja, com vencimento e pagamento.'
        : 'Valores que não vêm das vendas, como aluguel de espaço ou rendimento.'}
      actions={(
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDialog({ type: 'edit' })}>
          {expense ? 'Nova despesa' : 'Nova receita'}
        </Button>
      )}
    >
      <div className="finance-filters">
        <TextField
          size="small"
          type="month"
          label="Mês"
          InputLabelProps={{ shrink: true }}
          value={filter.from.slice(0, 7)}
          onChange={(event) => event.target.value && change(monthRange(event.target.value))}
        />
        <TextField
          select
          size="small"
          label="Situação"
          value={filter.status}
          onChange={(event) => change({ status: event.target.value })}
          SelectProps={{ displayEmpty: true }}
          InputLabelProps={{ shrink: true }}
          sx={{ minWidth: 150 }}
        >
          <MenuItem value="">Todas</MenuItem>
          <MenuItem value="OPEN">Em aberto</MenuItem>
          {['LATE', 'PARTIAL', 'PAID', 'CANCELLED'].map((key) => <MenuItem key={key} value={key}>{STATUS[key].label}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Data usada" value={filter.by} onChange={(event) => change({ by: event.target.value })} sx={{ minWidth: 150 }}>
          <MenuItem value="DUE">Vencimento</MenuItem>
          <MenuItem value="COMPETENCE">Competência</MenuItem>
        </TextField>
        {filter.categoryId && <Button size="small" onClick={() => change({ categoryId: '' })}>Ver todas as categorias</Button>}
      </div>
      {error && <LoadError message={error} onRetry={reload} />}
      {!data && loading && <Loading loadingMessage="Carregando as contas..." />}
      {data && (
        <div className={loading ? 'finance-updating' : ''}>
          <dl className="finance-stats">
            <Stat label="Total" value={money(data.amount)} hint={`${data.total} ${data.total === 1 ? 'lançamento' : 'lançamentos'}`} />
            <Stat label={expense ? 'Pago' : 'Recebido'} value={money(data.paid)} />
            <Stat label="Em aberto" value={money(data.open)} />
            <Stat label="Vencido" value={money(data.late)} negative={Number(data.late) > 0} />
          </dl>
          {data.items.length === 0 ? (
            <EmptyState
              title="Nenhum lançamento neste período"
              description={expense ? 'Comece pelas despesas fixas: aluguel, salários, energia e internet.' : 'As vendas já entram sozinhas no resultado.'}
            />
          ) : (
            <ul className="finance-entries">
              {data.items.map((row) => <EntryRow key={row.id} row={row} onAction={(type, entry) => setDialog({ type, entry })} />)}
            </ul>
          )}
          {data.total > 50 && (
            <div className="finance-actions finance-pages">
              <Button size="small" disabled={page === 0} onClick={() => setPage(page - 1)}>Anteriores</Button>
              <Button size="small" disabled={(page + 1) * 50 >= data.total} onClick={() => setPage(page + 1)}>Próximos</Button>
            </div>
          )}
        </div>
      )}
      {Dialog && <Dialog kind={kind} entry={dialog.entry} onClose={() => setDialog(null)} onSaved={reload} />}
    </Panel>
  );
}
