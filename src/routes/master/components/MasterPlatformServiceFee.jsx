import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  MenuItem,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  FormControlLabel,
} from '@mui/material';
import { formatCurrency } from '../../../services/accessControl';
import {
  getPlatformServiceFeeDashboard,
  getPlatformServiceFeeSettings,
  updatePlatformServiceFeeGlobal,
  updateStorePlatformServiceFee,
} from '../service/platformServiceFeeAdminService';

function messageOf(error, fallback) {
  return error?.response?.data?.message || fallback;
}

export default function MasterPlatformServiceFee() {
  const [settings, setSettings] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [storeId, setStoreId] = useState('');
  const [storeEnabled, setStoreEnabled] = useState(false);
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [cfg, dash] = await Promise.all([
        getPlatformServiceFeeSettings(),
        getPlatformServiceFeeDashboard(),
      ]);
      setSettings(cfg);
      setDashboard(dash);
    } catch (failure) {
      setError(messageOf(failure, 'Não foi possível carregar a taxa de serviço.'));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stores = useMemo(() => {
    const rows = Array.isArray(settings?.stores) ? settings.stores : [];
    const query = filter.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter((row) => {
      const hay = `${row.storeId} ${row.name || ''} ${row.slug || ''} ${row.gateway || ''}`.toLowerCase();
      return hay.includes(query);
    });
  }, [settings, filter]);

  const saveGlobal = async () => {
    if (!settings) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await updatePlatformServiceFeeGlobal({
        globallyEnabled: Boolean(settings.globallyEnabled),
        defaultFeeAmount: settings.defaultFeeAmount,
      });
      setSettings((current) => ({ ...current, ...saved }));
      setNotice('Configuração global salva.');
      await load();
    } catch (failure) {
      setError(messageOf(failure, 'Não foi possível salvar.'));
    } finally {
      setBusy(false);
    }
  };

  const saveStore = async (explicitId, explicitEnabled) => {
    const id = Number(explicitId ?? storeId);
    if (!id) {
      setError('Selecione a loja.');
      return;
    }
    const enabled = explicitEnabled === undefined ? storeEnabled : Boolean(explicitEnabled);
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await updateStorePlatformServiceFee(id, { enabled });
      setNotice(`Loja ${id} atualizada.`);
      await load();
    } catch (failure) {
      setError(messageOf(failure, 'Não foi possível atualizar a loja.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper sx={{ p: 3, borderRadius: 2.5 }}>
      <Typography variant="h6" sx={{ mb: 1 }}>Taxa de serviço no Delivery (Split 1:1)</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Cobrança de R$ 0,50 via Payments API + application_fee no Mercado Pago com OAuth.
        Asaas, InfinitePay e Orders API sem taxa continuam no fluxo atual. Credenciais SaaS não são usadas.
      </Typography>
      {error ? <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert> : null}
      {notice ? <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert> : null}

      {!settings ? (
        <Typography variant="body2">Carregando…</Typography>
      ) : (
        <>
          <Alert severity={settings.envEnabled ? 'info' : 'warning'} sx={{ mb: 2 }}>
            Kill switch de ambiente (WEPER_PLATFORM_SERVICE_FEE_ENABLED): {settings.envEnabled ? 'ligado' : 'desligado'}
          </Alert>
          {!settings.envEnabled ? (
            <Alert severity="warning" sx={{ mb: 2 }}>
              Sem a variável de ambiente ligada no Render, a taxa não aparece no checkout mesmo com loja ativa.
            </Alert>
          ) : null}
          {!settings.globallyEnabled ? (
            <Alert severity="warning" sx={{ mb: 2 }}>
              A taxa só aparece no delivery se <strong>Habilitar globalmente</strong> estiver ligado e salvo.
              Ativar só a loja não basta.
            </Alert>
          ) : null}
          <Stack spacing={2} sx={{ mb: 2 }}>
            <FormControlLabel
              control={(
                <Switch
                  checked={Boolean(settings.globallyEnabled)}
                  onChange={(event) => setSettings((current) => ({
                    ...current,
                    globallyEnabled: event.target.checked,
                  }))}
                  disabled={!settings.envEnabled || busy}
                />
              )}
              label="Habilitar globalmente (master)"
            />
            <TextField
              label="Valor padrão (R$)"
              type="number"
              inputProps={{ step: '0.01', min: '0.01' }}
              value={settings.defaultFeeAmount ?? '0.50'}
              onChange={(event) => setSettings((current) => ({
                ...current,
                defaultFeeAmount: event.target.value,
              }))}
              disabled={busy}
              sx={{ maxWidth: 220 }}
            />
            <Button variant="contained" disabled={busy || !settings.envEnabled} onClick={saveGlobal}>
              Salvar global
            </Button>
          </Stack>

          <Typography variant="subtitle1" sx={{ mt: 2, mb: 1 }}>Por estabelecimento</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Todos começam desativados. Só ative lojas com OAuth Mercado Pago válido.
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }}>
            <TextField
              select
              label="Loja"
              value={storeId}
              onChange={(event) => {
                const nextId = event.target.value;
                setStoreId(nextId);
                const selected = (settings.stores || []).find((row) => String(row.storeId) === String(nextId));
                setStoreEnabled(Boolean(selected?.enabled));
              }}
              sx={{ minWidth: 280 }}
            >
              <MenuItem value="">Selecione…</MenuItem>
              {(settings.stores || []).map((row) => (
                <MenuItem key={row.storeId} value={String(row.storeId)}>
                  #{row.storeId} · {row.name || 'Sem nome'}
                  {row.oauthReady ? ' · OAuth ok' : ' · OAuth pendente'}
                </MenuItem>
              ))}
            </TextField>
            <FormControlLabel
              control={(
                <Switch
                  checked={storeEnabled}
                  onChange={(event) => setStoreEnabled(event.target.checked)}
                />
              )}
              label="Cobrar taxa nesta loja"
            />
            <Button variant="outlined" disabled={busy || !storeId} onClick={() => saveStore()}>
              Aplicar na loja
            </Button>
          </Stack>

          <TextField
            size="small"
            label="Filtrar lojas"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Nome, slug, id ou gateway"
            sx={{ mb: 1.5, maxWidth: 360 }}
          />

          <Box sx={{ overflowX: 'auto', mb: 2 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>ID</TableCell>
                  <TableCell>Nome</TableCell>
                  <TableCell>Slug</TableCell>
                  <TableCell>Taxa ativa</TableCell>
                  <TableCell>Valor</TableCell>
                  <TableCell>Gateway</TableCell>
                  <TableCell>OAuth</TableCell>
                  <TableCell align="right">Ação</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {stores.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8}>Nenhuma loja encontrada.</TableCell>
                  </TableRow>
                ) : stores.map((row) => (
                  <TableRow key={row.storeId}>
                    <TableCell>{row.storeId}</TableCell>
                    <TableCell>{row.name || '—'}</TableCell>
                    <TableCell>{row.slug || '—'}</TableCell>
                    <TableCell>{row.enabled ? 'sim' : 'não'}</TableCell>
                    <TableCell>{formatCurrency(row.feeAmount)}</TableCell>
                    <TableCell>{row.gateway}</TableCell>
                    <TableCell>{row.oauthReady ? 'ok' : 'pendente'}</TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        disabled={busy}
                        onClick={() => saveStore(row.storeId, !row.enabled)}
                      >
                        {row.enabled ? 'Desativar' : 'Ativar'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>

          {dashboard ? (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: '1fr 1fr 1fr' }, gap: 1.5 }}>
              <Metric label="Cobranças aprovadas (30d)" value={dashboard.approvedCount ?? 0} />
              <Metric label="Receita bruta Weper (taxa)" value={formatCurrency(dashboard.approvedFeeTotal)} />
            </Box>
          ) : null}
        </>
      )}
    </Paper>
  );
}

function Metric({ label, value }) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography variant="h6">{value}</Typography>
    </Paper>
  );
}
