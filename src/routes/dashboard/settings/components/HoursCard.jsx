import React, { useMemo } from 'react';
import { Box, Chip } from '@mui/material';
import { ScheduleOutlined as ScheduleIcon } from '@mui/icons-material';
import {
  createDefaultSchedule,
  isStoreOpenNow,
  normalizeSchedule,
} from '../../../../services/storeHoursService';
import { WeeklyScheduleEditor } from '../../../../commons/components/WeeklyScheduleEditor';
import { SettingsSectionCard } from './SettingsSectionCard';

export const HoursCard = React.memo(function HoursCard({
  settings,
  onSettingChange,
  onSave,
  switchStyles,
  saving,
}) {
  const schedule = useMemo(
    () => normalizeSchedule(settings?.schedule?.length ? settings.schedule : createDefaultSchedule()),
    [settings?.schedule]
  );

  const previewOpen = useMemo(
    () => isStoreOpenNow({ schedule, timeZone: settings?.timezone }),
    [schedule, settings?.timezone]
  );

  const updateSchedule = (next) => {
    onSettingChange('schedule', null, normalizeSchedule(next));
  };

  return (
    <SettingsSectionCard
      icon={ScheduleIcon}
      title="Horários de funcionamento"
      description="Defina intervalos por dia. Clientes veem o cardápio mesmo fechado, mas não conseguem enviar pedido."
      actionLabel={saving ? 'Salvando...' : 'Salvar'}
      onAction={() => onSave('hours')}
      actionDisabled={saving}
    >
      <Box sx={{ mb: 2 }}>
        <Chip
          label={previewOpen ? 'Aberto agora' : 'Fechado no momento'}
          color={previewOpen ? 'success' : 'default'}
          size="small"
          className="status-chip"
        />
      </Box>

      <WeeklyScheduleEditor
        schedule={schedule}
        onChange={updateSchedule}
        switchStyles={switchStyles}
      />
    </SettingsSectionCard>
  );
});
