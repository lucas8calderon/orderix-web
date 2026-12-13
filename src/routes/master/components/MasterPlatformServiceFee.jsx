import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { formatCurrency } from '../../../services/accessControl';
import {
  getPlatformServiceFeeSettings,
  updatePlatformServiceFeeGlobal,
  updateStorePlatformServiceFee,
} from '../service/platformServiceFeeAdminService';
import MasterServiceFeeRevenue from './MasterServiceFeeRevenue';
import { formatWhen, providerLabel, splitStatus } from './serviceFee';

const PAGE_SIZE = 10;

function messageOf(error, fallback) {
  return error?.response?.data?.message || fallback;
}

export default function MasterPlatformServiceFee() {
  const [settings, setSettings] = useState(null);
  const [defaultFee, setDefaultFee] = useState('');
  const [query, setQuery] = useState('');
  const [chargeFilter, setChargeFilter] = useState('');
  const [providerFilter, setProviderFilter] = useState('');
  const [page, setPage] = useState(0);
  const [confirmGlobal, setConfirmGlobal] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await getPlatformServiceFeeSettings();
    setSettings(data);
    setDefaultFee(Number(data.defaultFeeAmount ?? 0.5).toFixed(2).replace('.', ','));
  }, []);

  useEffect(() => {
    load().catch((failure) => setError(messageOf(failure, 'Não foi possível carregar as taxas de serviço.')));
  }, [load]);

  const stores = useMemo(() => {
    const text = query.trim().toLowerCase();
    return (settings?.stores || []).filter((row) => (
      (!text || `${row.storeId} ${row.name || ''} ${row.slug || ''}`.toLowerCase().includes(text))
      && (!chargeFilter || (chargeFilter === 'on') === Boolean(row.enabled))
      && (!providerFilter || row.gateway === providerFilter)
    ));
  }, [settings, query, chargeFilter, providerFilter]);

  const providers = useMemo(
    () => [...new Set((settings?.stores || []).map((row) => row.gateway))].sort(),
    [settings]
  );

  const run = async (action, success) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      await load();
      setNotice(success);
      return true;
    } catch (failure) {
      setError(messageOf(failure, 'Não foi possível salvar.'));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const applyGlobal = () => {
    const enabled = confirmGlobal === true;
    const previous = settings;
    const turnOn = enabled
      ? (previous?.stores || []).filter((row) => !row.configured && !row.enabled && row.splitStatus === 'READY')
      : [];
    setConfirmGlobal(null);
    setSettings((current) => {
      if (!current) return current;
      if (!enabled) return { ...current, globallyEnabled: false };
      const ids = new Set(turnOn.map((row) => row.storeId));
      const stores = (current.stores || []).map((row) => (
        ids.has(row.storeId) ? { ...row, enabled: true, configured: true } : row
      ));
      return {
        ...current,
        globallyEnabled: true,
        stores,
        enabledStores: stores.filter((row) => row.enabled).length,
      };
    });
    run(async () => {
      await updatePlatformServiceFeeGlobal({
        globallyEnabled: enabled,
        defaultFeeAmount: previous.defaultFeeAmount,
      });
      await Promise.all(turnOn.map((row) => updateStorePlatformServiceFee(row.storeId, {
        enabled: true,
        feeAmount: row.customFee ? row.feeAmount : null,
      })));
    }, enabled
      ? 'Cobrança ligada nos estabelecimentos com Mercado Pago conectado.'
      : 'Cobrança desligada em todos os estabelecimentos.'
    ).then((ok) => {
      if (!ok) setSettings(previous);
    });
  };

  const saveDefaultFee = () => run(
    () => updatePlatformServiceFeeGlobal({
      globallyEnabled: Boolean(settings.globallyEnabled),
      defaultFeeAmount: defaultFee.replace(',', '.'),
    }),
    'Valor padrão salvo. Pagamentos já criados mantêm o valor antigo.'
  );

  const toggleStore = async (row, enabled) => {
    const previous = settings;
    const turnGlobalOn = Boolean(enabled && previous && !previous.globallyEnabled);
    setSettings((current) => {
      if (!current) return current;
      const stores = (current.stores || []).map((item) => (
        item.storeId === row.storeId ? { ...item, enabled, configured: true } : item
      ));
      return {
        ...current,
        globallyEnabled: turnGlobalOn ? true : current.globallyEnabled,
        stores,
        enabledStores: stores.filter((item) => item.enabled).length,
      };
    });
    const ok = await run(async () => {
      // Reenvia o valor próprio da loja: sem ele, o backend volta ao valor padrão.
      await updateStorePlatformServiceFee(row.storeId, {
        enabled,
        feeAmount: row.customFee ? row.feeAmount : null,
      });
      if (turnGlobalOn) {
        await updatePlatformServiceFeeGlobal({
          globallyEnabled: true,
          defaultFeeAmount: previous.defaultFeeAmount,
        });
      }
    }, `${row.name || `Loja ${row.storeId}`}: cobrança ${enabled ? 'ativada' : 'desativada'}.`);
    if (!ok) setSettings(previous);
  };

  const pending = (settings?.stores || []).filter((row) => row.enabled && row.splitStatus !== 'READY');
  const safePage = Math.min(page, Math.max(0, Math.ceil(stores.length / PAGE_SIZE) - 1));
  const visible = stores.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  return (
    <>
      <Paper sx={{ p: 3, borderRadius: 2.5 }}>
        <Typography variant="h6">Taxas de serviço</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Valor pago pelo cliente no delivery próprio, com Pix ou cartão online pelo Mercado Pago. Vai para a conta da
          Weper por split e não entra no faturamento da loja.
        </Typography>
        {error ? <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert> : null}
        {notice ? <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert> : null}

        {!settings ? (
          error ? null : <Typography variant="body2">Carregando…</Typography>
        ) : (
          <>
            {!settings.envEnabled ? (
              <Alert severity="warning" sx={{ mb: 2 }}>
                A taxa está bloqueada no servidor (WEPER_PLATFORM_SERVICE_FEE_ENABLED). Nenhuma loja cobra, mesmo com a chave ligada.
              </Alert>
            ) : null}
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }}>
              <FormControlLabel
                control={(
                  <Switch
                    // Enquanto o diálogo está aberto, mostra a posição pedida (senão o switch “volta” e parece morto).
                    checked={confirmGlobal !== null ? confirmGlobal : Boolean(settings.globallyEnabled)}
                    disabled={busy}
                    onChange={(event) => setConfirmGlobal(event.target.checked)}
                    inputProps={{ 'aria-label': 'Chave geral da cobrança' }}
                  />
                )}
                label={
                  (confirmGlobal !== null ? confirmGlobal : settings.globallyEnabled)
                    ? 'Cobrança ligada'
                    : 'Cobrança desligada em todas as lojas'
                }
              />
              <TextField
                size="small"
                label="Valor padrão (R$)"
                value={defaultFee}
                onChange={(event) => setDefaultFee(event.target.value)}
                inputProps={{ inputMode: 'decimal' }}
                disabled={busy}
                sx={{ width: { xs: '100%', md: 160 } }}
              />
              <Button
                variant="outlined"
                disabled={busy || Number(defaultFee.replace(',', '.')) === Number(settings.defaultFeeAmount)}
                onClick={saveDefaultFee}
              >
                Salvar valor
              </Button>
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
              Provedor: {(settings.eligibleProviders || []).map(providerLabel).join(', ')} · Formas: Pix e cartão online ·{' '}
              {settings.enabledStores} habilitada(s) · {settings.readyStores} com conexão pronta
              {settings.updatedByName ? ` · Última alteração: ${formatWhen(settings.updatedAt)}, por ${settings.updatedByName}` : ''}
            </Typography>
            {pending.length > 0 ? (
              <Alert severity="warning" sx={{ mt: 2 }}>
                {pending.length} estabelecimento(s) habilitado(s) ainda sem split disponível:{' '}
                {pending.slice(0, 5).map((row) => row.name).join(', ')}{pending.length > 5 ? '…' : ''}. Os pedidos deles seguem sem a taxa.
              </Alert>
            ) : null}

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 3, mb: 1.5 }}>
              <TextField
                size="small"
                label="Buscar estabelecimento"
                value={query}
                onChange={(event) => { setQuery(event.target.value); setPage(0); }}
                sx={{ minWidth: { sm: 260 } }}
              />
              <TextField
                select
                size="small"
                label="Cobrança"
                value={chargeFilter}
                onChange={(event) => { setChargeFilter(event.target.value); setPage(0); }}
                sx={{ minWidth: 140 }}
              >
                <MenuItem value="">Todas</MenuItem>
                <MenuItem value="on">Ativada</MenuItem>
                <MenuItem value="off">Desativada</MenuItem>
              </TextField>
              <TextField
                select
                size="small"
                label="Provedor"
                value={providerFilter}
                onChange={(event) => { setProviderFilter(event.target.value); setPage(0); }}
                sx={{ minWidth: 160 }}
              >
                <MenuItem value="">Todos</MenuItem>
                {providers.map((provider) => (
                  <MenuItem key={provider} value={provider}>{providerLabel(provider)}</MenuItem>
                ))}
              </TextField>
            </Stack>
            <Box sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    {['Estabelecimento', 'Provedor', 'Status do split', 'Taxa', 'Última alteração', 'Cobrança'].map((title) => (
                      <TableCell key={title}>{title}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {visible.length === 0 ? (
                    <TableRow><TableCell colSpan={6}>Nenhum estabelecimento neste filtro.</TableCell></TableRow>
                  ) : visible.map((row) => {
                    const split = splitStatus(row);
                    return (
                      <TableRow key={row.storeId}>
                        <TableCell>{row.name || 'Sem nome'}</TableCell>
                        <TableCell>{providerLabel(row.gateway)}</TableCell>
                        <TableCell><Chip size="small" variant="outlined" color={split.color} label={split.label} /></TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatCurrency(row.feeAmount)}</TableCell>
                        <TableCell>
                          {row.updatedAt ? formatWhen(row.updatedAt) : '—'}
                          {row.updatedByName ? (
                            <Typography variant="caption" color="text.secondary" display="block">{row.updatedByName}</Typography>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={Boolean(row.enabled)}
                            disabled={busy}
                            onChange={(_, checked) => toggleStore(row, checked)}
                            inputProps={{ 'aria-label': `Cobrar taxa em ${row.name || row.storeId}` }}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Box>
            <TablePagination
              component="div"
              count={stores.length}
              page={safePage}
              rowsPerPage={PAGE_SIZE}
              rowsPerPageOptions={[PAGE_SIZE]}
              onPageChange={(_, next) => setPage(next)}
              labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
            />
          </>
        )}

      </Paper>
      <Dialog
        open={confirmGlobal !== null}
        onClose={() => setConfirmGlobal(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>{confirmGlobal ? 'Ligar a cobrança?' : 'Desligar a cobrança?'}</DialogTitle>
        <DialogContent>
            <Typography>
              {confirmGlobal
                ? 'Os estabelecimentos com Mercado Pago conectado passam a cobrar a taxa nos próximos pagamentos. Uma loja pode ser desligada na tabela.'
                : 'Nenhum pagamento novo terá a taxa. Pagamentos já criados mantêm o valor.'}
            </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmGlobal(null)}>Cancelar</Button>
          <Button variant="contained" onClick={applyGlobal} autoFocus>
            {confirmGlobal ? 'Ligar' : 'Desligar'}
          </Button>
        </DialogActions>
      </Dialog>
      <MasterServiceFeeRevenue stores={settings?.stores || []} />
    </>
  );
}
