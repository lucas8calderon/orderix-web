import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Typography } from '@mui/material';
import { SettingsSectionCard } from '../../routes/dashboard/settings/components/SettingsSectionCard';
import weperMark from '../../assets/images/weper-mark-w.png';
import { getDesktop } from '../desktopBridge';
import { useDesktopUpdate } from './useDesktopUpdate';
import { ReleaseNotes } from './ReleaseNotes';
import { UpdateProgress } from './UpdateProgress';
import { PendingOperationsAlert } from './PendingOperationsAlert';

const STATE_TEXT = {
  idle: 'A Weper procura atualizações ao abrir e a cada hora.',
  checking: 'Verificando atualizações…',
  available: 'Uma nova versão está disponível.',
  downloading: 'Baixando atualização. Você pode continuar utilizando a Weper normalmente.',
  ready: 'Sua Weper está pronta para atualizar!',
  installing: 'Atualizando. A Weper fecha e volta sozinha em cerca de um minuto.',
  'up-to-date': 'Você está utilizando a versão mais recente da Weper.',
};

function formatDateTime(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
    : 'Ainda não verificado';
}

const listSx = {
  display: 'grid',
  gridTemplateColumns: 'max-content minmax(0, 1fr)',
  columnGap: 3,
  rowGap: 1,
  m: 0,
  '& dt': { color: 'text.secondary' },
  '& dd': { m: 0, overflowWrap: 'anywhere' },
};

/** Configurações → Sobre a Weper. Só existe na Weper Desktop. */
export function AboutDesktopSection({ onToast }) {
  const desktop = getDesktop();
  const { status, blocked, install, check, download } = useDesktopUpdate();
  const [info, setInfo] = useState(null);

  useEffect(() => {
    let alive = true;
    getDesktop()?.app.info().then((value) => { if (alive) setInfo(value); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  if (!desktop) return null;

  const exportLogs = async () => {
    try {
      const result = await desktop.logs.export();
      if (result?.saved) onToast?.('Diagnóstico salvo. Envie o arquivo ao suporte Weper.', 'success');
    } catch {
      onToast?.('Não foi possível exportar o diagnóstico.', 'error');
    }
  };

  const state = status?.state;
  const busy = ['checking', 'downloading', 'installing'].includes(state);
  const hasNew = Boolean(status?.available);
  const notes = hasNew ? status?.notes : status?.installedNotes;
  const notesVersion = hasNew ? status?.available : status?.version;

  return (
    <div className="settings-section-stack">
      <SettingsSectionCard title="Sobre a Weper">
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
          <Box component="img" src={weperMark} alt="" sx={{ width: 56, height: 40, objectFit: 'contain' }} />
          <Box>
            <Typography component="p" sx={{ fontSize: 18, fontWeight: 600, lineHeight: 1.3 }}>Weper Desktop</Typography>
            <Typography variant="body2" color="text.secondary">Versão {info?.version || status?.version || '—'}</Typography>
          </Box>
        </Box>

        <Box component="dl" sx={listSx}>
          {hasNew ? <><dt>Versão disponível</dt><dd>{status.available}</dd></> : null}
          <dt>Última verificação</dt><dd>{formatDateTime(status?.lastCheckAt)}</dd>
        </Box>

        <Box sx={{ mt: 2 }} aria-live="polite">
          {STATE_TEXT[state] ? <Typography>{STATE_TEXT[state]}</Typography> : null}
          {state === 'downloading' ? <UpdateProgress progress={status.progress} /> : null}
          {status?.error ? <Alert severity={state === 'disabled' ? 'info' : 'warning'} sx={{ mt: 1 }}>{status.error}</Alert> : null}
          <PendingOperationsAlert messages={blocked} />
        </Box>

        {state && state !== 'disabled' ? (
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 2 }}>
            {state === 'ready' || state === 'installing' ? (
              <Button variant="contained" disableElevation onClick={install} disabled={state === 'installing'} sx={{ textTransform: 'none' }}>
                Atualizar e reiniciar
              </Button>
            ) : null}
            {state === 'available' ? (
              <Button variant="contained" disableElevation onClick={download} sx={{ textTransform: 'none' }}>Baixar atualização</Button>
            ) : null}
            <Button variant="outlined" onClick={check} disabled={busy} sx={{ textTransform: 'none' }}>
              {state === 'error' ? 'Tentar novamente' : 'Verificar atualizações'}
            </Button>
          </Box>
        ) : null}
      </SettingsSectionCard>

      {notes ? (
        <SettingsSectionCard title={`Novidades da versão ${notesVersion}`}>
          <ReleaseNotes text={notes} />
        </SettingsSectionCard>
      ) : null}

      <SettingsSectionCard title="Este computador" description="Informações que o suporte pode pedir.">
        <Box component="dl" sx={listSx}>
          <dt>Computador</dt><dd>{info?.deviceLabel || '—'}</dd>
          <dt>Ambiente</dt><dd>{info?.environmentLabel || '—'}</dd>
          <dt>Servidor</dt><dd>{info?.apiBaseUrl || '—'}</dd>
        </Box>
        <Button variant="outlined" onClick={exportLogs} sx={{ textTransform: 'none', mt: 2 }}>Exportar diagnóstico</Button>
      </SettingsSectionCard>
    </div>
  );
}

export default AboutDesktopSection;
