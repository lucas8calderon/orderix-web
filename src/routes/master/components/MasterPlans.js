import { PageHeader } from '../../../commons/components/PageHeader';
import React, { useEffect, useState } from 'react';
import { Alert, Box, Chip, Grid, Paper, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import axios from 'axios';
import '../../../services/apiConfig';
import { getCommercialPlanMap, formatCurrency } from '../../../services/accessControl';

function PlanCard({ plan, stores }) {
  const planStores = stores.filter((store) => store.plan === plan.id);
  const revenue = planStores
    .filter((store) => !store.billingTest && store.subscriptionStatus === 'ACTIVE')
    .reduce((sum, store) => sum + (Number(store.price) || 0), 0);

  return (
    <Grid item xs={12} sm={6} lg={4}>
      <Paper
        elevation={0}
        sx={{ p: 2.5, borderRadius: 2.5, border: '1px solid', borderColor: 'divider', height: '100%' }}
      >
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          {plan.label}
        </Typography>
        {plan.volumeLabel ? (
          <Typography variant="body2" color="text.secondary">
            {plan.volumeLabel}
          </Typography>
        ) : null}
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          {formatCurrency(plan.price)} / mês
        </Typography>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          {planStores.length}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          estabelecimentos · {formatCurrency(revenue)} no faturamento
        </Typography>
      </Paper>
    </Grid>
  );
}

const BAND_LABEL = {
  NORMAL: 'Normal',
  NEAR_LIMIT: 'Próximo do limite',
  OVER_LIMIT: 'Faixa ultrapassada',
  UNBOUNDED: 'Sem teto',
};

export function MasterPlans({ stores = [] }) {
  const plans = Object.values(getCommercialPlanMap());
  const [usage, setUsage] = useState([]);
  const [filter, setFilter] = useState('ALL');

  useEffect(() => {
    let active = true;
    axios.get('/api/admin/billing/plan-usage')
      .then((response) => {
        if (active) setUsage(Array.isArray(response?.data) ? response.data : []);
      })
      .catch(() => {
        if (active) setUsage([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const visible = usage.filter((row) => filter === 'ALL' || row.bandStatus === filter);

  return (
    <Box>
      <PageHeader
        title="Planos"
        description="Sete faixas comerciais, com as mesmas funcionalidades. A mensalidade contratada pode ser diferente da tabela vigente."
      />
      <Grid container spacing={2}>
        {plans.map((plan) => (
          <PlanCard key={plan.id} plan={plan} stores={stores} />
        ))}
      </Grid>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 3, mb: 1 }}>
        <Chip label="Todos" color={filter === 'ALL' ? 'primary' : 'default'} onClick={() => setFilter('ALL')} />
        <Chip label="Próximo do limite" color={filter === 'NEAR_LIMIT' ? 'warning' : 'default'} onClick={() => setFilter('NEAR_LIMIT')} />
        <Chip label="Faixa ultrapassada" color={filter === 'OVER_LIMIT' ? 'error' : 'default'} onClick={() => setFilter('OVER_LIMIT')} />
      </Box>
      {visible.length === 0 ? (
        <Alert severity="info">Nenhum estabelecimento neste indicador. O alerta não bloqueia pedidos nem muda a cobrança.</Alert>
      ) : (
        <Table size="small" aria-label="Uso da faixa contratada">
          <TableHead>
            <TableRow>
              <TableCell>Estabelecimento</TableCell>
              <TableCell>Plano contratado</TableCell>
              <TableCell>Mensalidade</TableCell>
              <TableCell>Tabela vigente</TableCell>
              <TableCell>Faturamento do mês</TableCell>
              <TableCell>Faixa</TableCell>
              <TableCell>Uso</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {visible.map((row) => (
              <TableRow key={row.storeId}>
                <TableCell>{row.storeName}</TableCell>
                <TableCell>{row.planName}{row.negotiated ? ' · condição especial' : ''}</TableCell>
                <TableCell>{formatCurrency(row.contractedPrice)}</TableCell>
                <TableCell>{row.catalogPrice == null ? '—' : formatCurrency(row.catalogPrice)}</TableCell>
                <TableCell>{formatCurrency(row.monthRevenue)}</TableCell>
                <TableCell>{BAND_LABEL[row.bandStatus] || row.bandStatus}</TableCell>
                <TableCell>{row.utilizationPercent == null ? '—' : `${row.utilizationPercent}%`}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Box>
  );
}

export default MasterPlans;
