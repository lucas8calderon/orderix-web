import { useState } from 'react';
import { Alert, Button, InputAdornment, MenuItem, TextField } from '@mui/material';
import { Loading } from '../../../commons/components/Loading';
import { deleteIngredient, deleteRecipe, getIngredients, getRecipe, saveIngredient, saveRecipe } from '../../../services/finance';
import { storeToday } from '../dashboard-gerencial/dashboardPeriod';
import { DateField, FormDialog, LoadError, money, MoneyField, Panel, useLoad } from './financeUi';

/** A API guarda grama, mililitro e unidade; quilo e litro são só da tela. */
const PACK_UNITS = {
  KG: { label: 'kg', base: 'G', factor: 1000 }, G: { label: 'g', base: 'G', factor: 1 },
  L: { label: 'litros', base: 'ML', factor: 1000 }, ML: { label: 'ml', base: 'ML', factor: 1 },
  UN: { label: 'unidades', base: 'UN', factor: 1 },
};
const BASE_LABEL = { G: 'g', ML: 'ml', UN: 'un.' };

/** Número com vírgula e até três casas. Nulo quando não é maior que zero. */
export function parseQuantity(text) {
  const clean = String(text ?? '').trim().replace(',', '.');
  return /^\d{1,7}(\.\d{1,3})?$/.test(clean) && Number(clean) > 0 ? Number(clean) : null;
}
const showNumber = (value) => String(Number(value)).replace('.', ',');

function packOf(row) {
  const big = { G: 'KG', ML: 'L' }[row.unit];
  const quantity = Number(row.packQuantity);
  return big && quantity >= 1000 ? { unit: big, quantity: showNumber(quantity / 1000) } : { unit: row.unit, quantity: showNumber(quantity) };
}
const packText = (row) => {
  const pack = packOf(row);
  return `${pack.quantity} ${PACK_UNITS[pack.unit].label}`;
};

function IngredientDialog({ row, onClose, onSaved }) {
  const pack = row ? packOf(row) : { unit: 'KG', quantity: '1' };
  const [form, setForm] = useState({ name: row?.name || '', unit: pack.unit, quantity: pack.quantity, price: Number(row?.packPrice) || '' });
  const set = (name, value) => setForm((current) => ({ ...current, [name]: value }));
  const unit = PACK_UNITS[form.unit];
  const quantity = parseQuantity(form.quantity);
  const save = async () => onSaved(await saveIngredient(row?.id, {
    name: form.name, unit: unit.base, packQuantity: Number((quantity * unit.factor).toFixed(3)), packPrice: form.price,
  }));

  return (
    <FormDialog title={row ? 'Editar insumo' : 'Novo insumo'} disabled={!form.name.trim() || !quantity || form.price === ''} onClose={onClose} onSubmit={save}>
      <TextField fullWidth autoFocus label="Nome" value={form.name} inputProps={{ maxLength: 80 }} onChange={(event) => set('name', event.target.value)} />
      <div className="finance-fields">
        <TextField
          fullWidth
          label="Quantidade na embalagem"
          value={form.quantity}
          error={form.quantity !== '' && !quantity}
          inputProps={{ inputMode: 'decimal' }}
          onChange={(event) => set('quantity', event.target.value)}
        />
        <TextField select fullWidth label="Medida" value={form.unit} onChange={(event) => set('unit', event.target.value)}>
          {Object.entries(PACK_UNITS).map(([key, option]) => <MenuItem key={key} value={key}>{option.label}</MenuItem>)}
        </TextField>
      </div>
      <MoneyField label="Quanto você paga por essa embalagem" value={form.price} onChange={(value) => set('price', value)} />
      {row?.recipes > 0 && (
        <Alert severity="info">
          O preço novo atualiza o custo de {row.recipes === 1 ? '1 produto' : `${row.recipes} produtos`} a partir de agora. Vendas passadas não mudam.
        </Alert>
      )}
    </FormDialog>
  );
}

export function Ingredients({ onCostsChanged }) {
  const { data, error, reload } = useLoad(getIngredients);
  const [saved, setSaved] = useState(null);
  const [dialog, setDialog] = useState(null);
  const rows = saved || data;
  const changed = (next) => { setSaved(next); onCostsChanged(); };

  return (
    <Panel
      title="Insumos"
      description="O que você compra para preparar os produtos. Use nas fichas técnicas. Embalagem também pode entrar."
      actions={<Button onClick={() => setDialog({})}>Novo insumo</Button>}
    >
      {error && <LoadError message={error} onRetry={reload} />}
      {rows?.length === 0 && <p>Nenhum insumo cadastrado. É opcional: você também pode digitar o custo do produto.</p>}
      <ul className="finance-list is-scroll">
        {(rows || []).map((row) => (
          <li key={row.id}>
            <span>{row.name}<small> · {packText(row)} por {money(row.packPrice)}</small></span>
            <span className="finance-actions">
              <Button size="small" onClick={() => setDialog({ row })} aria-label={`Editar ${row.name}`}>Editar</Button>
              {row.recipes === 0 && (
                <Button size="small" color="error" onClick={() => setDialog({ row, remove: true })} aria-label={`Excluir ${row.name}`}>Excluir</Button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {dialog && !dialog.remove && <IngredientDialog row={dialog.row} onClose={() => setDialog(null)} onSaved={changed} />}
      {dialog?.remove && (
        <FormDialog
          title={`Excluir ${dialog.row.name}`}
          submitLabel="Excluir"
          danger
          onClose={() => setDialog(null)}
          onSubmit={async () => setSaved(await deleteIngredient(dialog.row.id))}
        >
          <p className="finance-dialog-text">Este insumo não está em nenhuma ficha técnica. Nenhum custo muda.</p>
        </FormDialog>
      )}
    </Panel>
  );
}

const newItem = (item = {}) => ({
  key: `${Date.now()}-${Math.random()}`,
  ingredientId: item.ingredientId || '',
  quantity: item.quantity ? showNumber(item.quantity) : '',
  loss: Number(item.lossPercent) ? showNumber(item.lossPercent) : '',
});

function lossOf(text) {
  if (String(text).trim() === '') return 0;
  const value = parseQuantity(text);
  if (value == null) return Number(String(text).replace(',', '.')) === 0 ? 0 : null;
  return value <= 95 ? value : null;
}

function RecipeForm({ row, recipe, ingredients, onIngredients, onClose, onSaved }) {
  const [items, setItems] = useState(() => (recipe.items.length ? recipe.items.map(newItem) : [newItem()]));
  const [yieldUnits, setYield] = useState(showNumber(recipe.yieldUnits));
  const [from, setFrom] = useState(row.cost == null ? `${storeToday().slice(0, 7)}-01` : '');
  const [adding, setAdding] = useState(false);
  const change = (key, name, value) => setItems((current) => current.map((item) => (item.key === key ? { ...item, [name]: value } : item)));
  const byId = Object.fromEntries(ingredients.map((item) => [item.id, item]));
  const portions = parseQuantity(yieldUnits);
  const ready = items.map((item) => ({ ingredient: byId[item.ingredientId], quantity: parseQuantity(item.quantity), loss: lossOf(item.loss) }));
  const valid = Boolean(portions) && items.length > 0 && ready.every((item) => item.ingredient && item.quantity && item.loss != null);
  const cost = valid ? ready.reduce((sum, { ingredient, quantity, loss }) => (
    sum + (quantity * Number(ingredient.packPrice)) / Number(ingredient.packQuantity) / (1 - loss / 100)), 0) / portions : null;
  const save = async () => onSaved(await saveRecipe({
    productId: row.productId, variationId: row.variationId, yieldUnits: portions, validFrom: from || null,
    items: ready.map((item) => ({ ingredientId: item.ingredient.id, quantity: item.quantity, lossPercent: item.loss })),
  }));

  return (
    <>
      <FormDialog title={`Ficha técnica: ${row.name}`} disabled={!valid} onClose={onClose} onSubmit={save}>
        {ingredients.length === 0 && <Alert severity="info">Cadastre o primeiro insumo para montar a ficha.</Alert>}
        <ul className="finance-recipe">
          {items.map((item, index) => {
            const unit = BASE_LABEL[byId[item.ingredientId]?.unit] || '';
            const number = index + 1;
            return (
              <li key={item.key}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label={`Insumo ${number}`}
                  value={item.ingredientId}
                  onChange={(event) => change(item.key, 'ingredientId', event.target.value)}
                >
                  {ingredients.filter((option) => option.id === item.ingredientId || !items.some((other) => other.ingredientId === option.id))
                    .map((option) => <MenuItem key={option.id} value={option.id}>{option.name}</MenuItem>)}
                </TextField>
                <TextField
                  size="small"
                  label={`Quantidade ${number}`}
                  value={item.quantity}
                  error={item.quantity !== '' && !parseQuantity(item.quantity)}
                  inputProps={{ inputMode: 'decimal' }}
                  InputProps={{ endAdornment: <InputAdornment position="end">{unit}</InputAdornment> }}
                  onChange={(event) => change(item.key, 'quantity', event.target.value)}
                />
                <TextField
                  size="small"
                  label={`Perda ${number}`}
                  value={item.loss}
                  error={lossOf(item.loss) == null}
                  placeholder="0"
                  InputLabelProps={{ shrink: true }}
                  inputProps={{ inputMode: 'decimal' }}
                  InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
                  onChange={(event) => change(item.key, 'loss', event.target.value)}
                />
                <Button
                  size="small"
                  color="error"
                  disabled={items.length === 1}
                  aria-label={`Tirar insumo ${number}`}
                  onClick={() => setItems((current) => current.filter((other) => other.key !== item.key))}
                >
                  Tirar
                </Button>
              </li>
            );
          })}
        </ul>
        <div className="finance-actions">
          <Button size="small" variant="outlined" disabled={items.length >= ingredients.length} onClick={() => setItems((current) => [...current, newItem()])}>
            Adicionar insumo
          </Button>
          <Button size="small" onClick={() => setAdding(true)}>Cadastrar insumo novo</Button>
        </div>
        <TextField
          fullWidth
          label="Quantas unidades esta receita rende"
          value={yieldUnits}
          error={!portions}
          inputProps={{ inputMode: 'decimal' }}
          helperText="Perda é a parte que se compra e não chega ao prato, como casca e osso."
          onChange={(event) => setYield(event.target.value)}
        />
        {row.cost == null ? (
          <DateField
            label="Este custo vale desde"
            value={from}
            inputProps={{ max: storeToday() }}
            helperText="Assim as vendas que já aconteceram também entram na conta."
            onChange={(event) => setFrom(event.target.value)}
          />
        ) : <Alert severity="info">O custo calculado vale a partir de agora. Vendas passadas mantêm o custo antigo.</Alert>}
        <p className="finance-dialog-text" aria-live="polite">
          Custo por unidade: <strong>{money(cost)}</strong>
          {cost != null && row.price != null && ` · venda ${money(row.price)}`}
        </p>
      </FormDialog>
      {/* Fora do outro formulário: o envio de um não pode disparar o do outro. */}
      {adding && <IngredientDialog onClose={() => setAdding(false)} onSaved={onIngredients} />}
    </>
  );
}

export function RecipeDialog({ row, onClose, onSaved }) {
  const { data, error, reload } = useLoad(() => Promise.all([getRecipe(row.productId, row.variationId), getIngredients()]));
  const [ingredients, setIngredients] = useState(null);
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <Loading loadingMessage="Abrindo a ficha técnica..." />;
  return (
    <RecipeForm row={row} recipe={data[0]} ingredients={ingredients || data[1]} onIngredients={setIngredients} onClose={onClose} onSaved={onSaved} />
  );
}

export function RemoveRecipeDialog({ row, onClose, onSaved }) {
  return (
    <FormDialog
      title={`Remover a ficha de ${row.name}`}
      submitLabel="Remover ficha"
      danger
      onClose={onClose}
      onSubmit={async () => onSaved(await deleteRecipe(row.productId, row.variationId))}
    >
      <p className="finance-dialog-text">O custo atual de {money(row.cost)} continua valendo e volta a ser digitado por você.</p>
    </FormDialog>
  );
}
