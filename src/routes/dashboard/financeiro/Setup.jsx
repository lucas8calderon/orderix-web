import { useState } from 'react';
import { Alert, Button, InputAdornment, MenuItem, TextField } from '@mui/material';
import { Loading } from '../../../commons/components/Loading';
import { StatusBadge } from '../../../commons/components/StatusBadge';
import {
  createCategory, getAudit, getCategories, getCosts, getRates, getSuppliers, saveCosts, saveRate, saveSettings, saveSupplier, setPeriodClosed,
} from '../../../services/finance';
import { formatDay, monthLabel, storeToday } from '../dashboard-gerencial/dashboardPeriod';
import {
  DateField, errorText, FormDialog, LoadError, MARKETPLACES, METHODS, money, MoneyField, Panel, parsePercent, percent, useLoad,
} from './financeUi';
import { Ingredients, RecipeDialog, RemoveRecipeDialog } from './Recipes';

const PAYMENT_METHODS = Object.entries(METHODS).filter(([key]) => key !== 'CASH' && key !== 'MARKETPLACE');
const RATE_KINDS = {
  PAYMENT: { title: 'Taxas de pagamento', targets: PAYMENT_METHODS, sale: true },
  MARKETPLACE: { title: 'Comissão dos marketplaces', targets: Object.entries(MARKETPLACES), sale: true },
  SALES_TAX: { title: 'Impostos sobre vendas', targets: [['ALL', 'Todas as vendas']] },
  CMV: { title: 'Custo estimado das mercadorias', targets: [['ALL', 'Produtos sem custo']] },
};
const SECTIONS = {
  OPERATING: 'Despesa operacional',
  VARIABLE: 'Despesa que cresce com a venda',
  FINANCIAL: 'Resultado financeiro',
  OTHER_RESULT: 'Outros resultados',
  OUT_OF_DRE: 'Não entra no DRE (compra ou investimento)',
};
const INCOME_SECTIONS = ['FINANCIAL', 'OTHER_RESULT', 'OUT_OF_DRE'];
const ACTIONS = {
  ENTRY_CREATED: 'Conta lançada', ENTRY_UPDATED: 'Conta alterada', ENTRY_CANCELLED: 'Conta cancelada',
  SETTLED: 'Pagamento registrado', SETTLEMENT_REVERSED: 'Pagamento desfeito', RECURRENCE_CREATED: 'Repetição criada',
  RECURRENCE_UPDATED: 'Repetição alterada', RECURRENCE_ENDED: 'Repetição encerrada', MOVEMENT_CREATED: 'Movimentação',
  RECEIPT_CREATED: 'Recebimento confirmado', RECEIPT_REVERSED: 'Recebimento desfeito', RATE_SAVED: 'Taxa alterada',
  COSTS_SAVED: 'Custos alterados', SETTINGS_SAVED: 'Configuração alterada', PERIOD_CLOSED: 'Mês fechado',
  PERIOD_REOPENED: 'Mês reaberto', ACCOUNT_CREATED: 'Conta financeira criada', CATEGORY_CREATED: 'Categoria criada',
  SUPPLIER_CREATED: 'Fornecedor criado', SUPPLIER_UPDATED: 'Fornecedor alterado', INGREDIENT_SAVED: 'Insumo salvo',
  INGREDIENT_DELETED: 'Insumo excluído', RECIPE_SAVED: 'Ficha técnica salva', RECIPE_DELETED: 'Ficha técnica removida',
  GOAL_SAVED: 'Meta de resultado alterada',
};
const firstOfMonth = () => `${storeToday().slice(0, 7)}-01`;

function RateDialog({ kind, target, label, current, onClose, onSaved }) {
  const { sale } = RATE_KINDS[kind];
  const [form, setForm] = useState({
    percent: current ? String(Number(current.percent)).replace('.', ',') : '',
    fixedAmount: Number(current?.fixedAmount) || '',
    receiveDays: String(current?.receiveDays ?? 0),
    validFrom: current ? storeToday() : firstOfMonth(),
  });
  const set = (name, value) => setForm((state) => ({ ...state, [name]: value }));
  const value = parsePercent(form.percent);
  const days = Number(form.receiveDays);
  const badDays = Boolean(sale) && !(form.receiveDays !== '' && Number.isInteger(days) && days >= 0 && days <= 180);

  const save = async () => {
    await saveRate({
      kind, target, percent: value, validFrom: form.validFrom,
      fixedAmount: sale ? form.fixedAmount || null : null, receiveDays: sale ? days : null,
    });
    onSaved();
  };

  return (
    <FormDialog title={label} disabled={value == null || !form.validFrom || badDays} onClose={onClose} onSubmit={save}>
      {kind === 'SALES_TAX' && (
        <Alert severity="info">Informe o percentual orientado pelo seu contador. A Weper não calcula imposto.</Alert>
      )}
      {kind === 'CMV' && (
        <Alert severity="info">Percentual da receita líquida, usado nos produtos sem custo cadastrado. Aparece como estimado.</Alert>
      )}
      <TextField
        fullWidth
        autoFocus
        label="Percentual"
        value={form.percent}
        error={form.percent !== '' && value == null}
        inputProps={{ inputMode: 'decimal' }}
        InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
        helperText="Use zero só quando não houver cobrança."
        onChange={(event) => set('percent', event.target.value)}
      />
      {sale && (
        <div className="finance-fields">
          <MoneyField label="Valor fixo por venda" value={form.fixedAmount} onChange={(amount) => set('fixedAmount', amount)} />
          <TextField
            fullWidth
            type="number"
            label="Dias para receber"
            value={form.receiveDays}
            error={badDays}
            inputProps={{ min: 0, max: 180 }}
            onChange={(event) => set('receiveDays', event.target.value)}
          />
        </div>
      )}
      <DateField
        label="Vale a partir de"
        value={form.validFrom}
        helperText="Vendas antes desta data mantêm a taxa anterior."
        onChange={(event) => set('validFrom', event.target.value)}
      />
    </FormDialog>
  );
}

function Rates() {
  const { data, error, reload } = useLoad(getRates);
  const [dialog, setDialog] = useState(null);
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const today = storeToday();
  // A lista vem da vigência mais nova para a mais antiga.
  const history = (kind, target) => data.filter((row) => row.kind === kind && row.target === target);

  return (
    <Panel title="Taxas e impostos" description="A Weper não adivinha percentuais. Use os do seu contrato e do seu contador.">
      <div className="finance-columns">
        {Object.entries(RATE_KINDS).map(([kind, group]) => (
          <div key={kind}>
            <h3>{group.title}</h3>
            <ul className="finance-list">
              {group.targets.map(([target, name]) => {
                const rows = history(kind, target);
                const rate = rows.find((row) => row.validFrom <= today);
                const next = rows.filter((row) => row.validFrom > today).pop();
                const label = group.sale ? `${group.title}: ${name}` : group.title;
                const action = rate ? 'Alterar' : 'Informar';
                return (
                  <li key={target}>
                    <span>{name}{next && <small> · {percent(next.percent)} desde {formatDay(next.validFrom)}</small>}</span>
                    <span className="finance-actions">
                      {rate
                        ? <strong>{percent(rate.percent)}{Number(rate.fixedAmount) > 0 ? ` + ${money(rate.fixedAmount)}` : ''}</strong>
                        : <span className="finance-muted">Não informado</span>}
                      <Button size="small" onClick={() => setDialog({ kind, target, label, current: rate })} aria-label={`${action} ${label}`}>{action}</Button>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      {dialog && <RateDialog {...dialog} onClose={() => setDialog(null)} onSaved={reload} />}
    </Panel>
  );
}

function CostDialog({ row, onClose, onSaved }) {
  const first = row.cost == null;
  const [cost, setCost] = useState(Number(row.cost) || '');
  const [from, setFrom] = useState(first ? firstOfMonth() : '');
  const save = async () => {
    onSaved(await saveCosts([{ productId: row.productId, variationId: row.variationId, cost, validFrom: from || null }]));
  };
  return (
    <FormDialog title={row.name} disabled={cost === '' || (!first && cost === Number(row.cost))} onClose={onClose} onSubmit={save}>
      <MoneyField
        autoFocus
        label="Custo por unidade vendida"
        value={cost}
        onChange={setCost}
        helperText={`${row.price == null ? '' : `Preço de venda: ${money(row.price)}. `}Some os ingredientes e o que mais vai no preparo.`}
      />
      {first ? (
        <DateField
          label="Este custo vale desde"
          value={from}
          inputProps={{ max: storeToday() }}
          helperText="Assim as vendas que já aconteceram também entram na conta."
          onChange={(event) => setFrom(event.target.value)}
        />
      ) : <Alert severity="info">O novo custo vale a partir de agora. Vendas passadas mantêm o custo antigo.</Alert>}
    </FormDialog>
  );
}

function Costs({ settings, onSettings }) {
  const { data, error, reload } = useLoad(getCosts);
  const [saved, setSaved] = useState(null);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState(null);
  const [recipe, setRecipe] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [message, setMessage] = useState('');
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const rows = saved || data;
  const missing = rows.filter((row) => row.cost == null).length;
  const found = rows.filter((row) => row.name.toLowerCase().includes(search.trim().toLowerCase()));
  let description = 'Todos os produtos têm custo.';
  if (!rows.length) description = 'Nenhum produto cadastrado.';
  else if (missing) description = `${missing} de ${rows.length} sem custo cadastrado.`;

  const changeMode = async (event) => {
    setMessage('');
    try {
      onSettings(await saveSettings({ cmvMode: event.target.value }));
    } catch (failure) {
      setMessage(errorText(failure));
    }
  };

  return (
    <Panel title="Custo dos produtos" description={description}>
      {message && <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>}
      <div className="finance-filters">
        <TextField select size="small" label="Como calcular o custo" value={settings.cmvMode} onChange={changeMode} sx={{ minWidth: 260 }}>
          <MenuItem value="PRODUCT">Pelo custo de cada produto</MenuItem>
          <MenuItem value="ESTIMATED">Só pelo percentual estimado</MenuItem>
        </TextField>
        <TextField size="small" label="Buscar produto" value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>
      <ul className="finance-list is-scroll">
        {found.slice(0, 200).map((row) => {
          const loss = row.cost != null && row.price != null && Number(row.cost) > Number(row.price);
          const action = row.cost == null ? 'Informar' : 'Alterar';
          return (
            <li key={`${row.productId}-${row.variationId}`}>
              <span>{row.name}{row.price != null && <small> · venda {money(row.price)}</small>}</span>
              <span className="finance-actions">
                {loss && <StatusBadge label="Custo maior que o preço" tone="danger" />}
                {row.cost == null ? <span className="finance-muted">Sem custo</span> : <strong>{money(row.cost)}</strong>}
                {!row.recipe && <Button size="small" onClick={() => setDialog(row)} aria-label={`${action} custo de ${row.name}`}>{action}</Button>}
                <Button size="small" onClick={() => setRecipe(row)} aria-label={`${row.recipe ? 'Editar' : 'Montar'} ficha técnica de ${row.name}`}>
                  {row.recipe ? 'Editar ficha' : 'Ficha técnica'}
                </Button>
                {row.recipe && <Button size="small" color="error" onClick={() => setRemoving(row)} aria-label={`Remover ficha técnica de ${row.name}`}>Remover ficha</Button>}
              </span>
            </li>
          );
        })}
      </ul>
      {found.length > 200 && <p className="finance-note">Mostrando 200. Use a busca para achar os outros.</p>}
      {dialog && <CostDialog row={dialog} onClose={() => setDialog(null)} onSaved={setSaved} />}
      {recipe && <RecipeDialog row={recipe} onClose={() => setRecipe(null)} onSaved={setSaved} />}
      {removing && <RemoveRecipeDialog row={removing} onClose={() => setRemoving(null)} onSaved={setSaved} />}
    </Panel>
  );
}

function SupplierDialog({ row, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: row?.name || '', document: row?.document || '', phone: row?.phone || '', email: row?.email || '', notes: row?.notes || '',
  });
  const field = (name, label, maxLength) => (
    <TextField
      fullWidth
      label={label}
      value={form[name]}
      inputProps={{ maxLength }}
      onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value }))}
    />
  );
  return (
    <FormDialog
      title={row ? 'Editar fornecedor' : 'Novo fornecedor'}
      disabled={!form.name.trim()}
      onClose={onClose}
      onSubmit={async () => onSaved(await saveSupplier(row?.id, form))}
    >
      {field('name', 'Nome', 120)}
      <div className="finance-fields">{field('document', 'CPF ou CNPJ (opcional)', 18)}{field('phone', 'Telefone (opcional)', 20)}</div>
      {field('email', 'E-mail (opcional)', 120)}
      {field('notes', 'Observações (opcional)', 500)}
    </FormDialog>
  );
}

function Suppliers() {
  const { data, error, reload } = useLoad(getSuppliers);
  const [saved, setSaved] = useState(null);
  const [dialog, setDialog] = useState(null);
  const rows = saved || data;
  return (
    <Panel title="Fornecedores" actions={<Button onClick={() => setDialog({})}>Novo fornecedor</Button>}>
      {error && <LoadError message={error} onRetry={reload} />}
      {rows?.length === 0 && <p>Nenhum fornecedor cadastrado. É opcional.</p>}
      <ul className="finance-list">
        {(rows || []).map((row) => (
          <li key={row.id}>
            <span>
              {row.name}
              <small> · {money(row.spentYear)} no ano{Number(row.open) > 0 ? ` · ${money(row.open)} em aberto` : ''}</small>
            </span>
            <Button size="small" onClick={() => setDialog({ row })} aria-label={`Editar ${row.name}`}>Editar</Button>
          </li>
        ))}
      </ul>
      {dialog && <SupplierDialog row={dialog.row} onClose={() => setDialog(null)} onSaved={setSaved} />}
    </Panel>
  );
}

function CategoryDialog({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', kind: 'EXPENSE', section: 'OPERATING' });
  const expense = form.kind === 'EXPENSE';
  const changeKind = (event) => {
    const kind = event.target.value;
    setForm((current) => ({ ...current, kind, section: kind === 'EXPENSE' ? 'OPERATING' : 'OTHER_RESULT' }));
  };
  return (
    <FormDialog
      title="Nova categoria"
      disabled={!form.name.trim()}
      onClose={onClose}
      onSubmit={async () => { await createCategory({ ...form, group: 'Minhas categorias' }); onSaved(); }}
    >
      <TextField
        fullWidth
        autoFocus
        label="Nome"
        value={form.name}
        inputProps={{ maxLength: 60 }}
        onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
      />
      <TextField select fullWidth label="Tipo" value={form.kind} onChange={changeKind}>
        <MenuItem value="EXPENSE">Despesa</MenuItem>
        <MenuItem value="INCOME">Receita</MenuItem>
      </TextField>
      <TextField
        select
        fullWidth
        label="Onde entra no resultado"
        value={form.section}
        onChange={(event) => setForm((current) => ({ ...current, section: event.target.value }))}
      >
        {Object.entries(SECTIONS).filter(([key]) => expense || INCOME_SECTIONS.includes(key))
          .map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
      </TextField>
    </FormDialog>
  );
}

function Categories() {
  const { data, error, reload } = useLoad(getCategories);
  const [open, setOpen] = useState(false);
  const mine = (data || []).filter((row) => row.custom);
  return (
    <Panel
      title="Categorias"
      description="A Weper já traz as mais usadas. Crie outras se precisar."
      actions={<Button onClick={() => setOpen(true)}>Nova categoria</Button>}
    >
      {error && <LoadError message={error} onRetry={reload} />}
      <ul className="finance-list">
        {mine.map((row) => <li key={row.id}><span>{row.name}</span><span className="finance-muted">{SECTIONS[row.section]}</span></li>)}
      </ul>
      {open && <CategoryDialog onClose={() => setOpen(false)} onSaved={reload} />}
    </Panel>
  );
}

function Closing({ settings, onSettings }) {
  const { data: audit, reload } = useLoad(getAudit);
  const [confirm, setConfirm] = useState(null);
  const [year, month] = storeToday().split('-').map(Number);
  const months = Array.from({ length: 6 }, (_, index) => new Date(Date.UTC(year, month - 2 - index, 1)).toISOString().slice(0, 10));
  return (
    <Panel title="Fechamento do mês" description="Mês fechado não aceita mudanças, para o resultado conferido não se alterar. Dá para reabrir.">
      <ul className="finance-list">
        {months.map((day) => {
          const closed = settings.closedMonths.includes(day);
          const label = monthLabel(day.slice(0, 7));
          const action = closed ? 'Reabrir' : 'Fechar';
          return (
            <li key={day}>
              <span>{label}</span>
              <span className="finance-actions">
                {closed && <StatusBadge label="Fechado" tone="success" />}
                <Button size="small" onClick={() => setConfirm({ day, label, close: !closed })} aria-label={`${action} ${label}`}>{action}</Button>
              </span>
            </li>
          );
        })}
      </ul>
      {audit?.length > 0 && (
        <details className="finance-details">
          <summary>Histórico de alterações</summary>
          <ul className="finance-list is-scroll">
            {audit.map((row, index) => (
              <li key={`${row.at}-${index}`}>
                <span>{ACTIONS[row.action] || row.action}</span>
                <span className="finance-muted">{new Date(row.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {confirm && (
        <FormDialog
          title={`${confirm.close ? 'Fechar' : 'Reabrir'} ${confirm.label}`}
          submitLabel={confirm.close ? 'Fechar mês' : 'Reabrir mês'}
          onClose={() => setConfirm(null)}
          onSubmit={async () => { onSettings(await setPeriodClosed(confirm.day, confirm.close)); reload(); }}
        >
          <p className="finance-dialog-text">
            {confirm.close
              ? 'Contas, pagamentos e taxas deste mês ficam travados. Se uma venda do mês for estornada depois, o estorno ainda aparece no DRE.'
              : 'O mês volta a aceitar mudanças. A reabertura fica registrada no histórico.'}
          </p>
        </FormDialog>
      )}
    </Panel>
  );
}

export function Setup({ settings, onSettings }) {
  // Preço novo de insumo muda o custo dos produtos: a lista de custos é lida de novo.
  const [version, setVersion] = useState(0);
  return (
    <>
      <Costs key={version} settings={settings} onSettings={onSettings} />
      <Ingredients onCostsChanged={() => setVersion((current) => current + 1)} />
      <Rates />
      <div className="finance-columns"><Suppliers /><Categories /></div>
      <Closing settings={settings} onSettings={onSettings} />
    </>
  );
}
