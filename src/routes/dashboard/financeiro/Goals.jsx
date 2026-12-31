import { useState } from 'react';
import { Button, InputAdornment, MenuItem, TextField } from '@mui/material';
import { StatusBadge } from '../../../commons/components/StatusBadge';
import { getGoals, getRecap, saveGoal } from '../../../services/finance';
import { monthLabel, storeToday } from '../dashboard-gerencial/dashboardPeriod';
import { FormDialog, LoadError, money, MoneyField, Panel, parsePercent, percent, useLoad } from './financeUi';

const GOALS = {
  PROFIT: { title: 'Lucro no mês', rule: 'No mínimo', show: money },
  NET_MARGIN: { title: 'Margem líquida', rule: 'No mínimo', show: percent, isPercent: true },
  CMV: { title: 'Custo das mercadorias', rule: 'No máximo', show: percent, isPercent: true },
  EXPENSES: { title: 'Despesas operacionais', rule: 'No máximo', show: money },
};

function GoalDialog({ goal, onClose, onSaved }) {
  const { title, rule, isPercent } = GOALS[goal.kind];
  const [value, setValue] = useState(goal.target == null ? '' : isPercent ? String(Number(goal.target)).replace('.', ',') : Number(goal.target));
  const parsed = isPercent ? parsePercent(value) : Number(value) || null;
  const empty = value === '';
  const label = `${rule} (${isPercent ? 'da receita líquida' : 'por mês'})`;
  return (
    <FormDialog
      title={title}
      disabled={empty ? goal.target == null : !parsed}
      submitLabel={empty && goal.target != null ? 'Remover meta' : 'Salvar'}
      onClose={onClose}
      onSubmit={async () => onSaved(await saveGoal({ kind: goal.kind, target: empty ? null : parsed }))}
    >
      {isPercent ? (
        <TextField
          fullWidth
          autoFocus
          label={label}
          value={value}
          error={!empty && !parsed}
          inputProps={{ inputMode: 'decimal' }}
          InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
          onChange={(event) => setValue(event.target.value)}
        />
      ) : <MoneyField autoFocus label={label} value={value} onChange={setValue} />}
      {goal.target != null && <p className="finance-dialog-text">Deixe em branco para remover a meta.</p>}
    </FormDialog>
  );
}

function goalStatus({ kind, met }) {
  if (met == null) return { label: 'Dados incompletos', tone: 'warning' };
  if (GOALS[kind].rule === 'No máximo') return met ? { label: 'Dentro da meta', tone: 'success' } : { label: 'Acima da meta', tone: 'danger' };
  return met ? { label: 'Na meta', tone: 'success' } : { label: 'Abaixo da meta', tone: 'neutral' };
}

export function Goals() {
  const { data, error, reload } = useLoad(getGoals);
  const [saved, setSaved] = useState(null);
  const [dialog, setDialog] = useState(null);
  const rows = saved || data;
  return (
    <Panel title="Metas de resultado" description="Valem todo mês. O mês atual já desconta as despesas que ainda vão vencer.">
      {error && <LoadError message={error} onRetry={reload} />}
      <ul className="finance-list">
        {(rows || []).map((goal) => {
          const { title, rule, show } = GOALS[goal.kind];
          const action = goal.target == null ? 'Definir' : 'Alterar';
          return (
            <li key={goal.kind}>
              <span>
                {title}
                {goal.target != null && <small> · {rule.toLowerCase()} {show(goal.target)}, agora {show(goal.current)}</small>}
              </span>
              <span className="finance-actions">
                {goal.target != null && <StatusBadge {...goalStatus(goal)} />}
                <Button size="small" onClick={() => setDialog(goal)} aria-label={`${action} meta: ${title}`}>{action}</Button>
              </span>
            </li>
          );
        })}
      </ul>
      {dialog && <GoalDialog goal={dialog} onClose={() => setDialog(null)} onSaved={setSaved} />}
    </Panel>
  );
}

/** Frases do mês. Cada uma só existe quando a API mandou o dado que a sustenta. */
export function recapLines(recap) {
  const lines = [];
  const add = (condition, text, good) => { if (condition) lines.push({ text, good }); };
  add(recap.netResult != null, `Resultado líquido de ${money(recap.netResult)}, com margem de ${percent(recap.netMargin)}.`, Number(recap.netResult) > 0);
  if (recap.previousResult != null) {
    const gap = Number(recap.netResult) - Number(recap.previousResult);
    add(gap !== 0, `${money(Math.abs(gap))} ${gap > 0 ? 'a mais' : 'a menos'} de resultado que no mês anterior.`, gap > 0);
  }
  if (recap.breakEvenReached != null) {
    add(true, recap.breakEvenReached ? 'As vendas cobriram todas as despesas operacionais do mês.' : 'As vendas não cobriram todas as despesas operacionais do mês.', recap.breakEvenReached);
  }
  add(recap.bestChannel, `${recap.bestChannel?.name} foi o canal que mais contribuiu: ${money(recap.bestChannel?.value)}.`, true);
  add(recap.bestProduct, `${recap.bestProduct?.name} deixou a maior margem somada: ${money(recap.bestProduct?.value)}.`, true);
  add(recap.topExpense, `Maior despesa: ${recap.topExpense?.name}, ${money(recap.topExpense?.value)}.`);
  if (recap.cmvPercent != null) {
    const before = recap.previousCmvPercent;
    add(true, `O custo das mercadorias foi de ${percent(recap.cmvPercent)} da receita líquida${before == null ? '' : `; no mês anterior, ${percent(before)}`}.`,
      before != null && Number(recap.cmvPercent) < Number(before));
  }
  if (recap.previousOperating != null) {
    const saved = Number(recap.previousOperating) - Number(recap.operating);
    add(saved > 0, `Despesas operacionais ${money(saved)} menores que no mês anterior.`, true);
  }
  return lines;
}

export function Recap() {
  const [year, month] = storeToday().split('-').map(Number);
  const months = Array.from({ length: 6 }, (_, index) => new Date(Date.UTC(year, month - 2 - index, 1)).toISOString().slice(0, 10));
  const [chosen, setChosen] = useState(months[0]);
  const { data, error, loading, reload } = useLoad(() => getRecap(chosen), chosen);
  return (
    <Panel
      title="Retrospectiva financeira"
      actions={(
        <TextField select size="small" label="Mês" value={chosen} onChange={(event) => setChosen(event.target.value)} sx={{ minWidth: 170 }}>
          {months.map((day) => <MenuItem key={day} value={day}>{monthLabel(day.slice(0, 7))}</MenuItem>)}
        </TextField>
      )}
    >
      {error && <LoadError message={error} onRetry={reload} />}
      {data && data.orders === 0 && <p>Não houve vendas neste mês.</p>}
      {data && data.orders > 0 && (
        <div className={loading ? 'finance-updating' : ''}>
          <p className="finance-recap">Você faturou <strong>{money(data.grossRevenue)}</strong> em {data.orders} {data.orders === 1 ? 'pedido' : 'pedidos'}.</p>
          <ul className="finance-insights">{recapLines(data).map((line) => <li key={line.text} className={line.good ? 'is-good' : 'is-plain'}>{line.text}</li>)}</ul>
          {data.missing.length > 0 && (
            <p className="finance-note">Para ver o resultado do mês, falta completar: {data.missing.map((label) => label.toLowerCase()).join(', ')}.</p>
          )}
        </div>
      )}
    </Panel>
  );
}
