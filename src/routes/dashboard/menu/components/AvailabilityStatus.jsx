import { useId, useState } from 'react';
import {
  Box,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Tooltip,
} from '@mui/material';
import PauseCircleOutlineIcon from '@mui/icons-material/PauseCircleOutline';
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutline';
import TodayOutlinedIcon from '@mui/icons-material/TodayOutlined';
import EventRepeatOutlinedIcon from '@mui/icons-material/EventRepeatOutlined';
import { StatusBadge } from '../../../../commons/components/StatusBadge';
import {
  availabilityBadge,
  hasSchedule,
  isOwnSuspension,
  isScheduled,
  SUSPEND_END_OF_DAY,
  SUSPEND_MANUAL,
  SUSPEND_NEXT_OCCURRENCE,
} from '../utils/availability';

/** Status do Cardápio Inteligente (com o texto completo no tooltip). `fallback` é o badge de sempre. */
export function AvailabilityStatusBadge({ item, kind = 'product', fallback = null }) {
  const badge = availabilityBadge(item, kind);
  if (!badge) return fallback;
  const scheduled = isScheduled(item) && badge.tone !== 'neutral';
  const content = (
    <Box component="span" sx={{ display: 'inline-flex', gap: 0.5, flexWrap: 'wrap', alignItems: 'center' }}>
      <StatusBadge label={badge.label} tone={badge.tone} />
      {scheduled ? <StatusBadge label="Programado" tone="info" /> : null}
    </Box>
  );
  return badge.title ? <Tooltip title={badge.title}>{content}</Tooltip> : content;
}

/** Itens de menu de suspensão, para o menu "…" das linhas (RowActions). */
export function suspensionMenuItems(item, { onSuspend, onResume }) {
  if (isOwnSuspension(item)) {
    return [{ key: 'resume', label: 'Reativar agora', icon: <PlayCircleOutlineIcon fontSize="small" />, onClick: () => onResume(item) }];
  }
  const items = [
    { key: 'eod', label: 'Suspender até o fim do dia', icon: <TodayOutlinedIcon fontSize="small" />, onClick: () => onSuspend(item, SUSPEND_END_OF_DAY) },
  ];
  if (hasSchedule(item)) {
    items.push({ key: 'next', label: 'Suspender até a próxima ocorrência', icon: <EventRepeatOutlinedIcon fontSize="small" />, onClick: () => onSuspend(item, SUSPEND_NEXT_OCCURRENCE) });
  }
  items.push({ key: 'manual', label: 'Suspender até reativar', icon: <PauseCircleOutlineIcon fontSize="small" />, onClick: () => onSuspend(item, SUSPEND_MANUAL) });
  return items;
}

/** Botão próprio (cards de categoria), com o mesmo menu. */
export function SuspendMenuButton({ item, name, onSuspend, onResume, disabled = false }) {
  const [anchor, setAnchor] = useState(null);
  const id = useId();
  const suspended = isOwnSuspension(item);
  const items = suspensionMenuItems(item, { onSuspend, onResume });
  const label = suspended ? `Reativar ${name}` : `Suspender ${name}`;
  return (
    <>
      <Tooltip title={suspended ? 'Reativar' : 'Suspender temporariamente'}>
        <span>
          <IconButton
            size="small"
            aria-label={label}
            aria-haspopup="menu"
            aria-controls={anchor ? id : undefined}
            aria-expanded={Boolean(anchor)}
            disabled={disabled}
            onClick={(event) => { event.stopPropagation(); setAnchor(event.currentTarget); }}
            sx={{ color: suspended ? 'var(--status-warning-text)' : 'var(--color-text-secondary)' }}
          >
            {suspended ? <PlayCircleOutlineIcon fontSize="small" /> : <PauseCircleOutlineIcon fontSize="small" />}
          </IconButton>
        </span>
      </Tooltip>
      <Menu id={id} anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} onClick={(event) => event.stopPropagation()}>
        {items.map((entry) => (
          <MenuItem key={entry.key} onClick={() => { setAnchor(null); entry.onClick(); }}>
            <ListItemIcon>{entry.icon}</ListItemIcon>
            <ListItemText>{entry.label}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
