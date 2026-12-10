import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Chip,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import axios from 'axios';
import '../../../services/apiConfig';
import { EmptyState } from '../../../commons/components/EmptyState';
import {
  ceilingLabel,
  compareClientBilling,
  countsAsOverLimit,
  filterClientBilling,
  isInicialPlan,
  monthRevenueLabel,
  overLimitSummary,
  planPriceLabel,
  planTitle,
  buildClientBillingRows,
  situationColor,
  situationLabel,
  usageCaption,
} from './clientBilling';

const PRIMARY = '#2563EB';

function attentionSx(row) {
  if (countsAsOverLimit(row)) {
    const strong = isInicialPlan(row);
    const bgcolor = strong ? 'rgba(211, 47, 47, 0.14)' : 'rgba(211, 47, 47, 0.08)';
    return {
      '& td': { bgcolor, borderBottomColor: 'rgba(211, 47, 47, 0.28)' },
      '& td:first-of-type': { boxShadow: 'inset 4px 0 0 #D32F2F' },
    };
  }
  if (!row.billingTest && row.bandStatus === 'NEAR_LIMIT') {
    return { '& td': { bgcolor: 'rgba(230, 167, 0, 0.12)' } };
  }
  return {};
}

function cardSx(row) {
  if (countsAsOverLimit(row)) {
    return {
      bgcolor: isInicialPlan(row) ? 'rgba(211, 47, 47, 0.14)' : 'rgba(211, 47, 47, 0.08)',
      borderLeft: '4px solid #D32F2F',
    };
  }
  if (!row.billingTest && row.bandStatus === 'NEAR_LIMIT') {
    return { bgcolor: 'rgba(230, 167, 0, 0.12)' };
  }
  return { bgcolor: '#f8faf9' };
}

function ClientIdentity({ row }) {
  return (
    <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
      <Typography variant="body2" sx={{ fontWeight: 700, wordBreak: 'break-word' }}>
        {row.name}
      </Typography>
      {row.billingTest ? <Chip size="small" label="Teste" variant="outlined" /> : null}
    </Stack>
  );
}

function PlanCell({ row }) {
  const price = planPriceLabel(row);
  return (
    <Box>
      <Typography variant="body2">{planTitle(row)}</Typography>
      {price ? (
        <Typography variant="caption" color="text.secondary">{price}</Typography>
      ) : null}
    </Box>
  );
}

function RevenueCell({ row }) {
  const caption = usageCaption(row);
  const alarm = countsAsOverLimit(row);
  return (
    <Box>
      <Typography
        variant="body2"
        sx={{ fontWeight: alarm ? 800 : 500, color: alarm ? '#D32F2F' : 'text.primary' }}
      >
        {monthRevenueLabel(row)}
      </Typography>
      {caption ? (
        <Typography variant="caption" color={alarm ? 'error' : 'text.secondary'}>{caption}</Typography>
      ) : null}
    </Box>
  );
}

function SituationChip({ row, loading }) {
  return (
    <Chip
      size="small"
      label={situationLabel(row, { loading })}
      color={situationColor(row)}
      variant={row.billingTest || !row.hasUsage ? 'outlined' : 'filled'}
    />
  );
}

export function MasterClientBilling({ stores = [] }) {
  const [usage, setUsage] = useState(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState('ALL');
  const loading = usage === null && !failed;

  useEffect(() => {
    let active = true;
    Promise.resolve(axios.get('/api/admin/billing/plan-usage'))
      .then((response) => {
        if (!active) return;
        setUsage(Array.isArray(response?.data) ? response.data : []);
        setFailed(false);
      })
      .catch(() => {
        if (!active) return;
        setUsage([]);
        setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const ordered = useMemo(
    () => [...buildClientBillingRows(stores, usage || [])].sort(compareClientBilling),
    [stores, usage]
  );
  const visible = filterClientBilling(ordered, filter);
  const summary = overLimitSummary(ordered);
  const overCount = ordered.filter(countsAsOverLimit).length;
  const inicialCount = ordered.filter((row) => countsAsOverLimit(row) && isInicialPlan(row)).length;
  const nearCount = ordered.filter((row) => row.hasUsage && row.bandStatus === 'NEAR_LIMIT' && !row.billingTest).length;

  return (
    <Paper
      elevation={0}
      sx={{
        borderRadius: 2.5,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        overflow: 'hidden',
      }}
    >
      <Box sx={{ px: 2.5, py: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 700 }}>
          Clientes e faturamento do mês
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, maxWidth: 760 }}>
          Pedidos fechados no mês, com a mesma faixa da aba Planos. A mensalidade fica no plano.
          No Inicial vigente, R$ 39,90, a tabela vai até R$ 3 mil; a linha mostra o teto contratado.
          Lojas de teste entram na consulta, aparecem como Teste e o alerta considera só estabelecimentos reais.
        </Typography>
      </Box>

      <Stack spacing={1.5} sx={{ px: 2.5, pt: 2 }}>
        {failed ? (
          <Alert severity="warning">
            Não foi possível carregar o faturamento do mês. A lista segue com os estabelecimentos, sem a faixa.
          </Alert>
        ) : null}
        {summary ? <Alert severity="error">{summary}</Alert> : null}
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          <Chip
            label="Todos"
            color={filter === 'ALL' ? 'primary' : 'default'}
            variant={filter === 'ALL' ? 'filled' : 'outlined'}
            onClick={() => setFilter('ALL')}
          />
          <Chip
            label={overCount ? `Acima da faixa (${overCount})` : 'Acima da faixa'}
            color={overCount || filter === 'OVER_LIMIT' ? 'error' : 'default'}
            variant={filter === 'OVER_LIMIT' ? 'filled' : 'outlined'}
            onClick={() => setFilter('OVER_LIMIT')}
          />
          <Chip
            label={inicialCount ? `Inicial acima (${inicialCount})` : 'Inicial acima'}
            color={inicialCount || filter === 'INICIAL_OVER' ? 'error' : 'default'}
            variant={filter === 'INICIAL_OVER' ? 'filled' : 'outlined'}
            onClick={() => setFilter('INICIAL_OVER')}
            sx={filter === 'INICIAL_OVER' ? { fontWeight: 700 } : undefined}
          />
          <Chip
            label={nearCount ? `Próximo (${nearCount})` : 'Próximo'}
            color={filter === 'NEAR_LIMIT' ? 'warning' : 'default'}
            variant={filter === 'NEAR_LIMIT' ? 'filled' : 'outlined'}
            onClick={() => setFilter('NEAR_LIMIT')}
          />
        </Stack>
      </Stack>

      {loading ? (
        <LinearProgress aria-label="Carregando faturamento do mês" sx={{ mt: 2, color: PRIMARY }} />
      ) : null}

      {!loading && ordered.length === 0 ? (
        <EmptyState
          title="Nenhum estabelecimento cadastrado ainda"
          description="Quando houver clientes, o plano, o teto e o faturamento do mês aparecem aqui."
        />
      ) : (
        <>
          <TableContainer sx={{ display: { xs: 'none', sm: 'block' }, maxHeight: 480, mt: 1 }}>
            <Table size="small" stickyHeader aria-label="Clientes, plano e faturamento do mês" sx={{ minWidth: 760 }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Estabelecimento</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Plano</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Teto permitido</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Faturamento do mês</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Situação</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.map((row) => (
                  <TableRow key={row.storeId ?? row.name} hover sx={attentionSx(row)}>
                    <TableCell><ClientIdentity row={row} /></TableCell>
                    <TableCell><PlanCell row={row} /></TableCell>
                    <TableCell>{ceilingLabel(row)}</TableCell>
                    <TableCell><RevenueCell row={row} /></TableCell>
                    <TableCell><SituationChip row={row} loading={loading} /></TableCell>
                  </TableRow>
                ))}
                {visible.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                      Nenhum estabelecimento neste filtro.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <Stack spacing={1.5} sx={{ display: { xs: 'flex', sm: 'none' }, p: 1.5, maxHeight: 480, overflow: 'auto' }}>
            {visible.length === 0 && (
              <Typography align="center" sx={{ py: 3 }} color="text.secondary">
                Nenhum estabelecimento neste filtro.
              </Typography>
            )}
            {visible.map((row) => (
              <Box key={`card-${row.storeId ?? row.name}`} sx={{ p: 1.5, borderRadius: 2, ...cardSx(row) }}>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                  <ClientIdentity row={row} />
                  <SituationChip row={row} loading={loading} />
                </Stack>
                <Typography variant="body2" sx={{ mt: 0.75 }}>{planTitle(row)}</Typography>
                {planPriceLabel(row) ? (
                  <Typography variant="caption" color="text.secondary">{planPriceLabel(row)}</Typography>
                ) : null}
                <Typography variant="body2" sx={{ mt: 0.75 }}>
                  Teto {ceilingLabel(row)}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ fontWeight: countsAsOverLimit(row) ? 800 : 600, color: countsAsOverLimit(row) ? '#D32F2F' : 'text.primary' }}
                >
                  Faturamento do mês: {monthRevenueLabel(row)}
                </Typography>
                {usageCaption(row) ? (
                  <Typography variant="caption" color={countsAsOverLimit(row) ? 'error' : 'text.secondary'}>
                    {usageCaption(row)}
                  </Typography>
                ) : null}
              </Box>
            ))}
          </Stack>
        </>
      )}
    </Paper>
  );
}

export default MasterClientBilling;
