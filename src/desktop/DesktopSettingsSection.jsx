import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  DesktopWindowsOutlined as DesktopIcon,
  PrintOutlined as PrintIcon,
  BoltOutlined as BoltIcon,
  TuneOutlined as TuneIcon,
  InfoOutlined as InfoIcon,
  HistoryOutlined as HistoryIcon,
  OpenInNewOutlined as OpenInNewIcon,
  RefreshOutlined as RefreshIcon,
} from '@mui/icons-material';
import { SettingsSectionCard } from '../routes/dashboard/settings/components/SettingsSectionCard';
import { getCurrentUser } from '../services/session';
import { receiptHtml, TEST_ACCOUNT, writeThermalPaper } from '../printing/thermalPrint';
import { DESKTOP_CHANNELS, DESKTOP_SECTORS, getDesktop } from './desktopBridge';

const STATUS_LABEL = {
  pending: 'Pendente',
  processing: 'Processando',
  sent: 'Enviado à impressora',
  failed: 'Falha',
  cancelled: 'Cancelado',
};
const STATUS_COLOR = { pending: 'default', processing: 'info', sent: 'success', failed: 'error', cancelled: 'default' };
const KIND_LABEL = { auto: 'Automática', manual: 'Manual', test: 'Teste' };
const SECTOR_LABEL = Object.fromEntries(DESKTOP_SECTORS.map((item) => [item.id, item.label]));

const APP_TOGGLES = [
  { key: 'openAtLogin', label: 'Iniciar junto com o Windows', hint: 'Abre escondida na bandeja, pronta para receber pedidos.' },
  { key: 'startMaximized', label: 'Abrir maximizada' },
  { key: 'minimizeToTray', label: 'Minimizar para a bandeja do sistema' },
  { key: 'closeToTray', label: 'Ao fechar a janela, continuar em segundo plano', hint: 'Segue recebendo pedidos, notificando e imprimindo. Para encerrar, use "Sair da Weper" na bandeja.' },
  { key: 'soundAlerts', label: 'Alertas sonoros de pedido novo' },
  { key: 'nativeNotifications', label: 'Notificações do Windows' },
  { key: 'autoUpdate', label: 'Baixar atualizações automaticamente' },
];

const UPDATE_LABEL = {
  idle: 'Ainda não verificado',
  disabled: 'Desligada',
  checking: 'Verificando…',
  available: 'Atualização disponível',
  downloading: 'Baixando atualização',
  ready: 'Pronta para instalar',
  'up-to-date': 'Você está na versão mais recente',
  error: 'Erro na atualização',
};

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('pt-BR');
}

/**
 * Configurações exclusivas da Weper Desktop. Ficam neste computador e só nesta loja:
 * nomes de impressora não sobem ao servidor nem passam para outro computador.
 */
export function DesktopSettingsSection({ onToast }) {
  const desktop = getDesktop();
  const storeId = getCurrentUser()?.storeId != null ? String(getCurrentUser().storeId) : null;
  const [info, setInfo] = useState(null);
  const [appSettings, setAppSettings] = useState(null);
  const [printing, setPrinting] = useState(null);
  const [printers, setPrinters] = useState([]);
  const [loadingPrinters, setLoadingPrinters] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [update, setUpdate] = useState(null);
  const [error, setError] = useState('');

  const toast = useCallback((message, tone = 'success') => onToast?.(message, tone), [onToast]);

  const refreshPrinters = useCallback(async () => {
    if (!desktop) return;
    setLoadingPrinters(true);
    try {
      setPrinters(await desktop.printers.list());
    } catch {
      toast('Não foi possível listar as impressoras do Windows.', 'error');
    } finally {
      setLoadingPrinters(false);
    }
  }, [desktop, toast]);

  const refreshJobs = useCallback(async () => {
    if (!desktop || !storeId) return;
    try { setJobs(await desktop.print.jobs(storeId)); } catch { /* histórico é informativo */ }
  }, [desktop, storeId]);

  useEffect(() => {
    if (!desktop || !storeId) return undefined;
    let alive = true;
    Promise.all([desktop.app.info(), desktop.settings.get(storeId), desktop.updates.status()])
      .then(([appInfo, settings, updateStatus]) => {
        if (!alive) return;
        setInfo(appInfo);
        setAppSettings(settings.app);
        setPrinting(settings.printing);
        setUpdate(updateStatus);
      })
      .catch(() => alive && setError('Não foi possível ler as configurações da Weper Desktop.'));
    refreshPrinters();
    refreshJobs();
    const offJobs = desktop.on('print-jobs-changed', refreshJobs);
    const offUpdate = desktop.on('update-status', setUpdate);
    return () => {
      alive = false;
      offJobs();
      offUpdate();
    };
  }, [desktop, storeId, refreshPrinters, refreshJobs]);

  const savePrinting = useCallback(async (next, message = 'Impressão atualizada neste computador.') => {
    const previous = printing;
    setPrinting(next);
    try {
      const saved = await desktop.settings.setPrinting(storeId, next);
      setPrinting(saved);
      // A comanda é montada no React na largura da bobina: os dois lados usam a mesma.
      writeThermalPaper(saved.paper);
      toast(message);
    } catch (saveError) {
      setPrinting(previous);
      toast(saveError?.message || 'Não foi possível salvar.', 'error');
    }
  }, [desktop, storeId, printing, toast]);

  const saveApp = useCallback(async (key, value) => {
    const previous = appSettings;
    setAppSettings({ ...appSettings, [key]: value });
    try {
      setAppSettings(await desktop.settings.setApp({ [key]: value }));
      toast('Preferência salva.');
    } catch {
      setAppSettings(previous);
      toast('Não foi possível salvar a preferência.', 'error');
    }
  }, [desktop, appSettings, toast]);

  const printerOptions = useMemo(() => printers.map((printer) => ({
    value: printer.name,
    label: `${printer.displayName}${printer.isDefault ? ' (padrão do Windows)' : ''}`,
  })), [printers]);

  if (!desktop) return null;
  if (!storeId) return <Alert severity="info">Entre com uma conta da loja para configurar a Weper Desktop.</Alert>;
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!printing || !appSettings) return <CircularProgress size={24} aria-label="Carregando Weper Desktop" />;

  const setPrinter = (key, value) => savePrinting({ ...printing, printers: { ...printing.printers, [key]: value } });
  const setCopies = (sector, value) => savePrinting({ ...printing, copies: { ...printing.copies, [sector]: Number(value) } });
  const setAuto = (patch) => savePrinting({ ...printing, auto: { ...printing.auto, ...patch } });
  const toggleResponsible = (sector, checked) => setAuto({ sectors: { ...printing.auto.sectors, [sector]: checked } });
  const toggleChannelSector = (channel, sector, checked) => {
    const current = printing.auto.channels[channel] || [];
    const next = checked ? [...new Set([...current, sector])] : current.filter((item) => item !== sector);
    setAuto({ channels: { ...printing.auto.channels, [channel]: next } });
  };

  const testPrint = async (sector) => {
    try {
      const html = receiptHtml(TEST_ACCOUNT, { test: true, paper: printing.paper });
      const result = await desktop.print.enqueue({ kind: 'test', storeId, sector, html, paper: printing.paper, label: `Teste ${SECTOR_LABEL[sector]}` });
      if (result?.accepted) toast(`Teste enviado para a impressora de ${SECTOR_LABEL[sector]}. Confira o papel.`, 'info');
    } catch (printError) {
      toast(printError?.message || 'Não foi possível imprimir o teste.', 'error');
    }
  };

  const retryJob = async (jobId) => {
    try {
      await desktop.print.retry(jobId);
      toast('Reimpressão enviada.', 'info');
    } catch (retryError) {
      toast(retryError?.message || 'Não foi possível reimprimir.', 'error');
    }
  };

  const installUpdate = async () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('A Weper Desktop vai fechar para instalar a atualização e abrir de novo. Termine as vendas em andamento antes. Continuar?')) return;
    await desktop.updates.install();
  };

  const exportLogs = async () => {
    try {
      const result = await desktop.logs.export();
      if (result?.saved) toast('Diagnóstico salvo. Envie o arquivo ao suporte Weper.');
    } catch {
      toast('Não foi possível exportar o diagnóstico.', 'error');
    }
  };

  const autoActive = printing.auto.enabled && printing.silent;
  const noResponsible = autoActive && !Object.values(printing.auto.sectors).some(Boolean);

  return (
    <div className="settings-section-stack">
      <SettingsSectionCard
        icon={PrintIcon}
        title="Impressoras"
        description="Impressoras instaladas no Windows (USB ou rede). Cada setor usa a sua; vazio usa a principal e, sem principal, a padrão do Windows."
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <Button variant="outlined" startIcon={<RefreshIcon />} onClick={refreshPrinters} disabled={loadingPrinters} sx={{ textTransform: 'none' }}>
              Atualizar lista
            </Button>
            <Typography variant="body2" color="text.secondary">
              {loadingPrinters ? 'Procurando impressoras…' : `${printers.length} impressora(s) encontrada(s).`}
            </Typography>
          </Box>
          {[{ id: 'principal', label: 'Impressora principal' }, ...DESKTOP_SECTORS.map((sector) => ({ id: sector.id, label: `Impressora — ${sector.label}` }))].map((slot) => {
            const value = printing.printers[slot.id] || '';
            const missing = value && !printers.some((printer) => printer.name === value);
            return (
              <Box key={slot.id} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: slot.id === 'principal' ? '1fr' : '1fr 140px 140px' }, gap: 1.5, alignItems: 'center' }}>
                <TextField
                  select
                  fullWidth
                  label={slot.label}
                  value={value}
                  onChange={(event) => setPrinter(slot.id, event.target.value)}
                  helperText={missing ? 'Essa impressora não está instalada neste computador agora.' : undefined}
                  error={Boolean(missing)}
                >
                  <MenuItem value="">{slot.id === 'principal' ? 'Padrão do Windows' : 'Usar a principal'}</MenuItem>
                  {missing ? <MenuItem value={value}>{value} (não encontrada)</MenuItem> : null}
                  {printerOptions.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
                </TextField>
                {slot.id !== 'principal' ? (
                  <>
                    <TextField select label="Vias" value={printing.copies[slot.id]} onChange={(event) => setCopies(slot.id, event.target.value)}>
                      {[1, 2, 3, 4, 5].map((count) => <MenuItem key={count} value={count}>{count}</MenuItem>)}
                    </TextField>
                    <Button variant="text" onClick={() => testPrint(slot.id)} sx={{ textTransform: 'none' }}>Imprimir teste</Button>
                  </>
                ) : null}
              </Box>
            );
          })}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 1.5, alignItems: 'center' }}>
            <TextField select label="Bobina" value={printing.paper} onChange={(event) => savePrinting({ ...printing, paper: event.target.value })}>
              <MenuItem value="80">80 mm</MenuItem>
              <MenuItem value="58">58 mm</MenuItem>
            </TextField>
            <FormControlLabel
              control={<Switch checked={printing.silent} onChange={(event) => savePrinting({ ...printing, silent: event.target.checked })} />}
              label="Impressão silenciosa (sem a janela de impressão do Windows)"
            />
          </Box>
          <Alert severity="info">
            "Enviado à impressora" quer dizer que o Windows recebeu a comanda. A maioria das térmicas não confirma o papel: confira a primeira impressão de cada setor.
          </Alert>
        </Box>
      </SettingsSectionCard>

      <SettingsSectionCard
        icon={BoltIcon}
        title="Impressão automática"
        description="Imprime sozinho quando um pedido entra em produção (o mesmo momento em que ele aparece na cozinha). Pedido aguardando pagamento ou confirmação não imprime."
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <FormControlLabel
            control={<Switch checked={printing.auto.enabled} disabled={!printing.silent} onChange={(event) => setAuto({ enabled: event.target.checked })} />}
            label="Ligar impressão automática neste computador"
          />
          {!printing.silent ? <Alert severity="warning">A impressão automática precisa da impressão silenciosa ligada.</Alert> : null}
          <Box>
            <Typography variant="subtitle2" gutterBottom>Este computador é o responsável por:</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Marque só os setores que este computador imprime. Com vários computadores na loja, cada pedido sai uma vez por setor: o servidor reserva a impressão para o primeiro computador que pedir.
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {DESKTOP_SECTORS.map((sector) => (
                <FormControlLabel
                  key={sector.id}
                  control={<Checkbox checked={printing.auto.sectors[sector.id]} disabled={!autoActive} onChange={(event) => toggleResponsible(sector.id, event.target.checked)} />}
                  label={sector.label}
                />
              ))}
            </Box>
            {noResponsible ? <Alert severity="warning" sx={{ mt: 1 }}>Nenhum setor marcado: este computador não imprime nada sozinho.</Alert> : null}
          </Box>
          <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
            <Table size="small" aria-label="Setores impressos por canal de venda">
              <TableHead>
                <TableRow>
                  <TableCell>Canal de venda</TableCell>
                  {DESKTOP_SECTORS.map((sector) => <TableCell key={sector.id} align="center">{sector.label}</TableCell>)}
                </TableRow>
              </TableHead>
              <TableBody>
                {DESKTOP_CHANNELS.map((channel) => (
                  <TableRow key={channel.id}>
                    <TableCell>
                      {channel.label}
                      {channel.unavailable ? <Typography variant="caption" color="text.secondary" display="block">{channel.unavailable}</Typography> : null}
                    </TableCell>
                    {DESKTOP_SECTORS.map((sector) => {
                      const onlyDelivery = sector.id === 'delivery' && channel.id !== 'delivery';
                      return (
                        <TableCell key={sector.id} align="center">
                          <Checkbox
                            size="small"
                            inputProps={{ 'aria-label': `${channel.label} na ${sector.label}` }}
                            checked={(printing.auto.channels[channel.id] || []).includes(sector.id)}
                            disabled={!autoActive || Boolean(channel.unavailable) || onlyDelivery}
                            onChange={(event) => toggleChannelSector(channel.id, sector.id, event.target.checked)}
                          />
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <Typography variant="body2" color="text.secondary">
            Na entrega, a Cozinha recebe a via de cozinha (sem endereço e sem valores) e Expedição/Delivery recebem a via do motoboy com o QR. O número de vias vem de cada setor, acima.
          </Typography>
        </Box>
      </SettingsSectionCard>

      <SettingsSectionCard icon={HistoryIcon} title="Fila de impressão" description="Últimas comandas deste computador nesta loja. Reimprimir é sempre uma ação sua.">
        {jobs.length === 0 ? (
          <Typography variant="body2" color="text.secondary">Nenhuma impressão ainda.</Typography>
        ) : (
          <TableContainer sx={{ maxHeight: 360 }}>
            <Table size="small" stickyHeader aria-label="Histórico da fila de impressão">
              <TableHead>
                <TableRow>
                  <TableCell>Quando</TableCell>
                  <TableCell>Pedido</TableCell>
                  <TableCell>Setor</TableCell>
                  <TableCell>Tipo</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Ações</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {jobs.map((job) => {
                  const lastError = job.errors?.[job.errors.length - 1]?.message;
                  return (
                    <TableRow key={job.id}>
                      <TableCell>{formatDateTime(job.createdAt)}</TableCell>
                      <TableCell>{job.label || job.orderId || '—'}</TableCell>
                      <TableCell>{SECTOR_LABEL[job.sector] || job.sector}</TableCell>
                      <TableCell>{KIND_LABEL[job.kind] || job.kind}</TableCell>
                      <TableCell>
                        <Tooltip title={lastError || ''} disableHoverListener={!lastError}>
                          <Chip size="small" label={`${STATUS_LABEL[job.status] || job.status}${job.uncertain ? ' (incerta)' : ''}`} color={STATUS_COLOR[job.status] || 'default'} variant={job.status === 'sent' ? 'outlined' : 'filled'} />
                        </Tooltip>
                        {job.attempts > 1 ? <Typography variant="caption" display="block" color="text.secondary">{job.attempts} tentativas</Typography> : null}
                      </TableCell>
                      <TableCell align="right">
                        {job.canRetry ? <Button size="small" onClick={() => retryJob(job.id)} sx={{ textTransform: 'none' }}>Reimprimir</Button> : null}
                        {job.status === 'pending' ? <Button size="small" color="inherit" onClick={() => { desktop.print.cancel(job.id).catch(() => {}); }} sx={{ textTransform: 'none' }}>Cancelar</Button> : null}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </SettingsSectionCard>

      <SettingsSectionCard icon={TuneIcon} title="Comportamento do aplicativo" description="Vale para este computador, em qualquer loja.">
        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
          {APP_TOGGLES.map((toggle) => (
            <Box key={toggle.key} sx={{ py: 0.5 }}>
              <FormControlLabel control={<Switch checked={Boolean(appSettings[toggle.key])} onChange={(event) => saveApp(toggle.key, event.target.checked)} />} label={toggle.label} />
              {toggle.hint ? <Typography variant="caption" color="text.secondary" display="block" sx={{ ml: 6 }}>{toggle.hint}</Typography> : null}
            </Box>
          ))}
        </Box>
      </SettingsSectionCard>

      <SettingsSectionCard icon={DesktopIcon} title="Janelas em outros monitores" description="Abra um módulo numa janela própria e arraste para o monitor desejado. A posição fica salva.">
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {[{ id: 'pdv', label: 'Abrir PDV' }, { id: 'kds', label: 'Abrir KDS da cozinha' }, { id: 'pedidos', label: 'Abrir painel de pedidos' }].map((item) => (
            <Button key={item.id} variant="outlined" startIcon={<OpenInNewIcon />} onClick={() => desktop.windows.open(item.id)} sx={{ textTransform: 'none' }}>
              {item.label}
            </Button>
          ))}
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Só a janela principal imprime e notifica: as outras não duplicam pedidos.
        </Typography>
      </SettingsSectionCard>

      <SettingsSectionCard icon={InfoIcon} title="Sobre a Weper Desktop">
        <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, rowGap: 0.75, m: 0, '& dt': { color: 'text.secondary' }, '& dd': { m: 0 } }}>
          <dt>Versão instalada</dt><dd>{info?.version || '—'}</dd>
          <dt>Ambiente</dt><dd>{info?.environmentLabel || '—'}</dd>
          <dt>Servidor</dt><dd>{info?.apiBaseUrl || '—'}</dd>
          <dt>Computador</dt><dd>{info?.deviceLabel || '—'}</dd>
          <dt>Conexão</dt><dd>{navigator.onLine === false ? 'Sem internet' : 'Conectado à internet'}</dd>
          <dt>Atualização</dt><dd>{UPDATE_LABEL[update?.state] || '—'}{update?.state === 'downloading' && update?.progress ? ` (${update.progress.percent}%)` : ''}</dd>
          <dt>Última verificação</dt><dd>{formatDateTime(update?.lastCheckAt)}</dd>
        </Box>
        {update?.state === 'disabled' && update?.error ? <Alert severity="info" sx={{ mt: 1.5 }}>{update.error}</Alert> : null}
        {update?.state === 'error' && update?.error ? <Alert severity="warning" sx={{ mt: 1.5 }}>{update.error}</Alert> : null}
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 2 }}>
          <Button variant="outlined" onClick={() => desktop.updates.check().then(setUpdate).catch(() => {})} disabled={update?.state === 'checking'} sx={{ textTransform: 'none' }}>
            Verificar atualizações
          </Button>
          {update?.state === 'ready' ? (
            <Button variant="contained" onClick={installUpdate} sx={{ textTransform: 'none' }}>Instalar e reiniciar agora</Button>
          ) : null}
          <Button variant="text" onClick={exportLogs} sx={{ textTransform: 'none' }}>Exportar diagnóstico</Button>
        </Box>
      </SettingsSectionCard>
    </div>
  );
}

export default DesktopSettingsSection;
