import React from 'react';
import { Box, Paper, Stack, Typography } from '@mui/material';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import { formatCurrency } from '../../../services/accessControl';
import {
  MRR_GOAL,
  formatGoalPercent,
  goalClients,
  goalLevel,
  mrrGoalProgress,
} from './goalGame';

const PRIMARY = '#2563EB';
const PRIMARY_SOFT = 'rgba(37, 99, 235, 0.10)';
const REACHED = '#10B981';

/**
 * Meta de MRR: porcentagem, barra com marcos e o nível atual.
 * `mrr` vem do resumo do backend; os clientes seguem a mesma regra (countsInGoal).
 */
export function MasterGoalGame({ mrr, stores = [], goal = MRR_GOAL }) {
  const progress = mrrGoalProgress(mrr, goal);
  const { level, next, toNext, milestones } = goalLevel(mrr, goal);
  const clients = goalClients(stores);
  const color = progress.reached ? REACHED : PRIMARY;
  const percentLabel = formatGoalPercent(progress.percent);

  return (
    <Paper
      elevation={0}
      sx={{ p: { xs: 2.5, sm: 3 }, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2} sx={{ mb: 2 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
          Meta mensal
        </Typography>
        <Stack
          direction="row"
          alignItems="center"
          spacing={0.5}
          sx={{ px: 1.25, py: 0.5, borderRadius: 99, bgcolor: PRIMARY_SOFT, color }}
        >
          <EmojiEventsRoundedIcon sx={{ fontSize: 16 }} />
          <Typography variant="caption" sx={{ fontWeight: 700 }}>
            {level.name}
          </Typography>
        </Stack>
      </Stack>

      <Stack direction="row" alignItems="baseline" spacing={1.5} flexWrap="wrap" useFlexGap>
        <Typography component="p" sx={{ fontSize: { xs: 40, sm: 48 }, fontWeight: 800, letterSpacing: '-0.03em', color, lineHeight: 1 }}>
          {percentLabel}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {formatCurrency(progress.current)} de {formatCurrency(progress.goal)}
        </Typography>
      </Stack>

      <Box
        role="progressbar"
        aria-label={`${percentLabel} da meta de faturamento mensal`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress.bar)}
        sx={{ position: 'relative', height: 10, mt: 2.5, borderRadius: 99, bgcolor: PRIMARY_SOFT }}
      >
        <Box
          sx={{
            height: '100%',
            width: `${progress.bar}%`,
            minWidth: progress.bar > 0 ? 10 : 0,
            borderRadius: 99,
            bgcolor: color,
            '@keyframes goalGrow': { from: { width: 0, minWidth: 0 } },
            animation: 'goalGrow 1s cubic-bezier(.2,.8,.2,1)',
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
          }}
        />
        {milestones.filter((milestone) => milestone.fraction < 1).map((milestone) => (
          <Box
            key={milestone.key}
            title={`${milestone.name}: ${formatCurrency(milestone.amount)}`}
            sx={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `${milestone.fraction * 100}%`,
              width: 2,
              bgcolor: 'background.paper',
            }}
          />
        ))}
      </Box>

      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
        {progress.reached
          ? 'Meta batida!'
          : `Faltam ${formatCurrency(progress.remaining)} para a meta · ${formatCurrency(toNext)} para o ${next?.name}`}
        {clients.length ? ` · ${clients.length} ${clients.length === 1 ? 'cliente' : 'clientes'}` : ''}
      </Typography>
    </Paper>
  );
}
