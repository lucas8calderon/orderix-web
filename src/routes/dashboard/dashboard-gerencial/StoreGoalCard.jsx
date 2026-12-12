import React, { useState } from 'react';
import { Box, Card, CardContent, Typography } from '@mui/material';
import { formatCurrency } from '../../../services/accessControl';
import { StoreGoalDialog } from './StoreGoalDialog';
import { formatGoalPercent, mrrGoalProgress } from '../../master/components/goalGame';

function GoalProgress({ goal }) {
  const progress = mrrGoalProgress(goal.current, goal.target);
  // 99,7% arredondaria para 100% com a meta ainda em aberto.
  const percent = formatGoalPercent(progress.reached ? progress.percent : Math.min(99, progress.percent));
  const surplus = progress.current - progress.goal;

  return (
    <div className={progress.reached ? 'is-reached' : ''}>
      <Box className="overview-goal-values">
        <strong>{percent}</strong>
        <span>{formatCurrency(progress.current)} de {formatCurrency(progress.goal)}</span>
      </Box>
      <div
        className="overview-goal-bar"
        role="progressbar"
        aria-label={`${percent} da meta do mês`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.floor(progress.bar)}
      >
        <span style={{ width: `${progress.bar}%` }} />
      </div>
      <Typography className="overview-goal-hint">
        {progress.reached
          ? `Meta batida!${surplus >= 0.01 ? ` Você passou em ${formatCurrency(surplus)}.` : ''}`
          : `Faltam ${formatCurrency(progress.remaining)} para bater a meta.`}
      </Typography>
    </div>
  );
}

/** Meta mensal cadastrada pela loja. Não depende do filtro de período. */
export function StoreGoalCard({ goal, onSave }) {
  const [editing, setEditing] = useState(false);
  if (!goal) return null;
  const hasGoal = Number(goal.target) > 0;

  return (
    <Card component="section" className="overview-goal" elevation={0} aria-label="Meta do mês">
      <CardContent>
        <Box className="overview-goal-head">
          <Typography className="overview-panel-title">Meta do mês</Typography>
          <button type="button" className="overview-link-btn" onClick={() => setEditing(true)}>
            {hasGoal ? 'Editar meta' : 'Definir meta'}
          </button>
        </Box>
        {hasGoal
          ? <GoalProgress goal={goal} />
          : <Typography className="overview-goal-hint">Defina quanto quer faturar no mês e acompanhe o progresso aqui.</Typography>}
        {editing && <StoreGoalDialog goal={goal} onClose={() => setEditing(false)} onSave={onSave} />}
      </CardContent>
    </Card>
  );
}
