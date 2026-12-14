import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Drawer, IconButton, MenuItem,
  Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { Loading } from '../../../commons/components/Loading';
import { EmptyState } from '../../../commons/components/EmptyState';
import { formatDate, rewardStatusLabel } from '../../../commons/loyalty/loyaltyCopy';
import { getLoyaltyCustomerHistory, getLoyaltyCustomers, revokeLoyaltyReward } from '../../../services/loyaltyService';

const CUSTOMER_STATUS = {
  REWARD_READY: { label: 'Brinde liberado', color: 'success' },
  NEAR: { label: 'Perto do brinde', color: 'warning' },
  ACTIVE: { label: 'Participando', color: 'primary' },
  INACTIVE: { label: 'Sem selos', color: 'default' },
};

const TX_LABEL = {
  EARNED: 'Selo',
  REDEEMED: 'Recompensa conquistada',
  REVERSED: 'Selo revertido',
  ADJUSTMENT: 'Ajuste',
  REWARD_RESERVED: 'Brinde reservado',
  REWARD_RELEASED: 'Brinde liberado',
  REWARD_USED: 'Brinde utilizado',
  REWARD_EXPIRED: 'Brinde expirado',
  REWARD_REVOKED: 'Brinde revogado',
};

function useDebounced(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export default function LoyaltyHistoryTab() {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState('STAMPS_DESC');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState(null);
  const [historyError, setHistoryError] = useState('');
  const [revoking, setRevoking] = useState(null);
  const [reason, setReason] = useState('');
  const term = useDebounced(search);

  useEffect(() => { setPage(0); }, [term, filter, sort]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getLoyaltyCustomers({ search: term, filter, sort, page, size })
      .then((response) => { if (!cancelled) { setResult(response.data); setError(''); } })
      .catch((err) => !cancelled && setError(err?.response?.data?.message || 'Não foi possível carregar o histórico.'))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [term, filter, sort, page, size]);

  const openCustomer = useCallback((row) => {
    setSelected(row);
    setHistory(null);
    setHistoryError('');
    getLoyaltyCustomerHistory(row.customerId)
      .then((response) => setHistory(response.data))
      .catch((err) => setHistoryError(err?.response?.data?.message || 'Não foi possível carregar o histórico do cliente.'));
  }, []);

  const confirmRevoke = async () => {
    try {
      await revokeLoyaltyReward(revoking.id, reason);
      setRevoking(null);
      setReason('');
      openCustomer(selected);
    } catch (err) {
      setHistoryError(err?.response?.data?.message || 'Não foi possível revogar o brinde.');
      setRevoking(null);
    }
  };

  const rows = result?.content || [];

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField size="small" label="Pesquisar cliente" placeholder="Nome, telefone ou e-mail" value={search} onChange={(e) => setSearch(e.target.value)} sx={{ flex: 1 }} />
        <TextField size="small" select label="Situação" value={filter} onChange={(e) => setFilter(e.target.value)} sx={{ minWidth: 200 }}>
          <MenuItem value="">Todos</MenuItem>
          <MenuItem value="NEAR">Perto do brinde</MenuItem>
          <MenuItem value="READY">Brinde liberado</MenuItem>
        </TextField>
        <TextField
          size="small"
          select
          label="Ordenar por"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          sx={{ minWidth: 220 }}
          inputProps={{ 'aria-label': 'Ordenar por' }}
        >
          <MenuItem value="STAMPS_DESC">Mais selos</MenuItem>
          <MenuItem value="STAMPS_ASC">Menos selos</MenuItem>
          <MenuItem value="RECENT">Última movimentação</MenuItem>
        </TextField>
      </Stack>
      {error ? <Alert severity="error">{error}</Alert> : null}
      {loading && !result ? <Loading loadingMessage="Carregando clientes..." /> : null}
      {!loading && rows.length === 0 && !error ? (
        <EmptyState title="Nenhum cliente no programa ainda" description="Clientes aparecem aqui depois do primeiro pedido elegível finalizado." />
      ) : null}
      {rows.length > 0 ? (
        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
          <TableContainer>
            <Table size="small" aria-label="Clientes do programa de fidelidade">
              <TableHead>
                <TableRow>
                  <TableCell>Cliente</TableCell>
                  <TableCell align="right">Selos</TableCell>
                  <TableCell align="right">Pedidos elegíveis</TableCell>
                  <TableCell align="right">Conquistadas</TableCell>
                  <TableCell align="right">Utilizadas</TableCell>
                  <TableCell>Último pedido</TableCell>
                  <TableCell>Última movimentação</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const status = CUSTOMER_STATUS[row.status] || CUSTOMER_STATUS.INACTIVE;
                  return (
                    <TableRow key={row.customerId} hover sx={{ cursor: 'pointer' }} onClick={() => openCustomer(row)}
                      tabIndex={0} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && openCustomer(row)}>
                      <TableCell>
                        <Typography fontWeight={600} fontSize={14}>{row.name}</Typography>
                        {row.phone ? <Typography color="text.secondary" fontSize={12}>{row.phone}</Typography> : null}
                      </TableCell>
                      <TableCell align="right">{row.availableStamps}/{row.requiredStamps}</TableCell>
                      <TableCell align="right">{row.eligibleOrders}</TableCell>
                      <TableCell align="right">{row.rewardsEarned}</TableCell>
                      <TableCell align="right">{row.rewardsUsed}</TableCell>
                      <TableCell>{formatDate(row.lastOrderAt) || '—'}</TableCell>
                      <TableCell>{formatDate(row.lastMovementAt) || '—'}</TableCell>
                      <TableCell><Chip size="small" label={status.label} color={status.color} variant="outlined" /></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            component="div" count={result?.totalElements || 0} page={page} rowsPerPage={size}
            onPageChange={(_, p) => setPage(p)} onRowsPerPageChange={(e) => { setSize(Number(e.target.value)); setPage(0); }}
            rowsPerPageOptions={[10, 20, 50]} labelRowsPerPage="Por página"
            labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
          />
        </Paper>
      ) : null}

      <Drawer anchor="right" open={Boolean(selected)} onClose={() => setSelected(null)} PaperProps={{ sx: { width: { xs: '100%', sm: 440 }, p: 2 } }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography component="h2" fontWeight={700} fontSize={18}>{selected?.name}</Typography>
          <IconButton aria-label="Fechar" onClick={() => setSelected(null)}><CloseIcon /></IconButton>
        </Stack>
        {selected ? <Typography color="text.secondary" fontSize={13}>{selected.availableStamps} de {selected.requiredStamps} selos · {selected.eligibleOrders} pedidos elegíveis</Typography> : null}
        {historyError ? <Alert severity="error" sx={{ mt: 2 }}>{historyError}</Alert> : null}
        {!history && !historyError ? <Loading loadingMessage="Carregando histórico..." /> : null}
        {history ? (
          <>
            {history.rewards?.length ? (
              <>
                <Typography fontWeight={700} sx={{ mt: 3, mb: 1 }}>Brindes</Typography>
                <Stack spacing={1}>
                  {history.rewards.map((reward) => (
                    <Paper key={reward.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                      <Stack direction="row" justifyContent="space-between" spacing={1}>
                        <Box>
                          <Typography fontWeight={600} fontSize={14}>{reward.productName}</Typography>
                          <Typography color="text.secondary" fontSize={12}>
                            Conquistado em {formatDate(reward.earnedAt)} · validade {formatDate(reward.expiresAt)}
                          </Typography>
                          {reward.revokeReason ? <Typography fontSize={12} color="error.main">Motivo: {reward.revokeReason}</Typography> : null}
                        </Box>
                        <Chip size="small" label={rewardStatusLabel(reward.status)} />
                      </Stack>
                      {reward.status === 'AVAILABLE' ? (
                        <Button size="small" color="error" sx={{ mt: 1 }} onClick={() => setRevoking(reward)}>Revogar</Button>
                      ) : null}
                    </Paper>
                  ))}
                </Stack>
              </>
            ) : null}
            <Typography fontWeight={700} sx={{ mt: 3, mb: 1 }}>Movimentações</Typography>
            <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0 }}>
              {history.transactions.map((tx) => (
                <Box component="li" key={tx.id} sx={{ py: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Stack direction="row" justifyContent="space-between" spacing={1}>
                    <Box>
                      <Typography fontSize={13} fontWeight={600}>{formatDate(tx.createdAt)} — {TX_LABEL[tx.type] || tx.type}</Typography>
                      <Typography fontSize={12} color="text.secondary">{tx.description}</Typography>
                    </Box>
                    {tx.amount !== 0 ? (
                      <Typography fontSize={13} fontWeight={700} color={tx.amount > 0 ? 'success.main' : 'text.secondary'}>
                        {tx.amount > 0 ? `+${tx.amount}` : tx.amount} {Math.abs(tx.amount) === 1 ? 'selo' : 'selos'}
                      </Typography>
                    ) : null}
                  </Stack>
                </Box>
              ))}
            </Box>
          </>
        ) : null}
      </Drawer>

      <Dialog open={Boolean(revoking)} onClose={() => setRevoking(null)} fullWidth maxWidth="xs">
        <DialogTitle>Revogar brinde</DialogTitle>
        <DialogContent>
          <Typography fontSize={14} sx={{ mb: 2 }}>
            O cliente deixa de poder usar “{revoking?.productName}”. Os selos não são devolvidos. Informe o motivo, que fica registrado.
          </Typography>
          <TextField autoFocus fullWidth label="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} inputProps={{ maxLength: 240 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRevoking(null)}>Cancelar</Button>
          <Button color="error" variant="contained" disabled={!reason.trim()} onClick={confirmRevoke}>Revogar</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
