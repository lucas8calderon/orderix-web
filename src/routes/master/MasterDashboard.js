import { PageHeader } from '../../commons/components/PageHeader';
import { EmptyState } from '../../commons/components/EmptyState';
import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import SellOutlinedIcon from '@mui/icons-material/SellOutlined';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import HandshakeOutlinedIcon from '@mui/icons-material/HandshakeOutlined';
import RequestQuoteOutlinedIcon from '@mui/icons-material/RequestQuoteOutlined';
import AccountBalanceOutlinedIcon from '@mui/icons-material/AccountBalanceOutlined';
import ExtensionOutlinedIcon from '@mui/icons-material/ExtensionOutlined';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import HubOutlinedIcon from '@mui/icons-material/HubOutlined';
import { IfoodAdminIntegrations } from '../dashboard/connect/IfoodAdminIntegrations';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../../commons/components/AppShell';
import weperLogo from '../../assets/images/weper-logo.png';
import weperMark from '../../assets/images/weper-mark-w.png';
import { logout } from '../../services/authService';
import { getRetainedPlan } from '../../config/pricingTiers';
import {
  PATHS,
  PLANS,
  SUBSCRIPTION_STATUS_LABELS,
  formatCurrency,
  formatDate,
  formatPlanSummary,
  getPostLoginPath,
  isCrmOperator,
  toDateInputValue,
} from '../../services/accessControl';
import { useMasterStores } from './hook/useMasterStores';
import { createStore, updateStore } from './service/storesService';
import { MasterOverview, statusColor } from './components/MasterOverview';
import { MasterPlans } from './components/MasterPlans';
import { MasterSubscriptions } from './components/MasterSubscriptions';
import { MasterAddons, SummaryChip } from './components/MasterAddons';
import { MasterGrowth } from './components/MasterGrowth';
import { getAddonOverview } from './service/addonAdminService';
import { MasterContratacoes } from './components/MasterContratacoes';
import { MasterPartners } from './components/MasterPartners';
import MasterFinance from './components/MasterFinance';
import MasterGeoapifyUsage from './components/MasterGeoapifyUsage';
import { CrmBoard } from './crm/CrmBoard';
import { useDialogResponsiveProps } from '../../commons/hooks/useResponsive';
import { getCurrentUser } from '../../services/session';

function contractedPlanOption(code) {
  if (!code || PLANS[code]) return null;
  if (code === 'PLAN_TEST') {
    return { id: code, label: 'Plano teste', volumeLabel: 'Homologação R$ 5,00' };
  }
  const retained = getRetainedPlan(code);
  if (retained) {
    return { id: retained.code, label: retained.name, volumeLabel: retained.label };
  }
  return { id: code, label: formatPlanSummary(code), volumeLabel: 'Plano já contratado' };
}

const emptyForm = {
  name: '',
  responsibleName: '',
  phone: '',
  email: '',
  adminEmail: '',
  adminPassword: '',
  plan: 'PLAN_01',
  price: PLANS.PLAN_01.price,
  subscriptionStatus: 'ACTIVE',
  billingTest: false,
  startDate: '',
  expiresAt: '',
};

function StoreFormDialog({ open, onClose, initialValues, onSubmit, saving }) {
  const [form, setForm] = useState(emptyForm);
  const dialogProps = useDialogResponsiveProps();

  React.useEffect(() => {
    if (!open) return;
    if (initialValues) {
      setForm({
        name: initialValues.name || '',
        responsibleName: initialValues.responsibleName || initialValues.adminName || '',
        phone: initialValues.phone || '',
        email: initialValues.email || '',
        adminEmail: initialValues.adminEmail || '',
        adminPassword: '',
        plan: initialValues.plan || 'PLAN_01',
        price: initialValues.price ?? PLANS[initialValues.plan || 'PLAN_01']?.price ?? PLANS.PLAN_01.price,
        subscriptionStatus: initialValues.subscriptionStatus || 'ACTIVE',
        billingTest: Boolean(initialValues.billingTest),
        startDate: toDateInputValue(initialValues.startDate),
        expiresAt: toDateInputValue(initialValues.expiresAt),
      });
    } else {
      const today = new Date();
      const nextMonth = new Date(today);
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      setForm({
        ...emptyForm,
        startDate: toDateInputValue(today),
        expiresAt: toDateInputValue(nextMonth),
      });
    }
  }, [open, initialValues]);

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'plan' && PLANS[value]) {
        next.price = PLANS[value].price;
      }
      return next;
    });
  };

  const handleSave = () => {
    onSubmit(form);
  };

  const isEdit = Boolean(initialValues?.id);
  const currentContract = contractedPlanOption(form.plan);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" {...dialogProps}>
      <DialogTitle>{isEdit ? 'Editar estabelecimento' : 'Cadastrar estabelecimento'}</DialogTitle>
      <DialogContent>
        <Typography variant="subtitle2" sx={{ mt: 1, mb: 1.5 }}>
          Informações do estabelecimento
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <TextField fullWidth label="Nome do estabelecimento" value={form.name} onChange={handleChange('name')} required />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField fullWidth label="Nome do responsável" value={form.responsibleName} onChange={handleChange('responsibleName')} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField fullWidth label="Telefone" value={form.phone} onChange={handleChange('phone')} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField fullWidth label="E-mail do estabelecimento" value={form.email} onChange={handleChange('email')} />
          </Grid>
        </Grid>

        <Typography variant="subtitle2" sx={{ mt: 3, mb: 1.5 }}>
          Credenciais de acesso
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="E-mail de acesso"
              value={form.adminEmail}
              onChange={handleChange('adminEmail')}
              required
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              type="password"
              label={isEdit ? 'Nova senha (opcional)' : 'Senha'}
              value={form.adminPassword}
              onChange={handleChange('adminPassword')}
              required={!isEdit}
              helperText={isEdit ? 'Deixe em branco para manter a senha atual' : 'Mínimo 6 caracteres'}
            />
          </Grid>
        </Grid>

        <Typography variant="subtitle2" sx={{ mt: 3, mb: 1.5 }}>
          Assinatura
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <FormControl fullWidth>
              <InputLabel id="plan-label">Faixa</InputLabel>
              <Select labelId="plan-label" label="Faixa" value={form.plan} onChange={handleChange('plan')}>
                {currentContract ? (
                  <MenuItem value={currentContract.id}>
                    {currentContract.label} — {currentContract.volumeLabel} — já contratado
                  </MenuItem>
                ) : null}
                {Object.values(PLANS).map((plan) => (
                  <MenuItem key={plan.id} value={plan.id}>
                    {plan.label} — {plan.volumeLabel} — {formatCurrency(plan.price)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
              Faixa do faturamento informado. No site o cliente vê apenas o valor.
            </Typography>
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              type="number"
              label="Valor mensal"
              value={form.price}
              onChange={handleChange('price')}
              inputProps={{ step: '0.01', min: '0' }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <FormControl fullWidth>
              <InputLabel id="status-label">Status da assinatura</InputLabel>
              <Select
                labelId="status-label"
                label="Status da assinatura"
                value={form.subscriptionStatus}
                onChange={handleChange('subscriptionStatus')}
              >
                {Object.entries(SUBSCRIPTION_STATUS_LABELS).map(([value, label]) => (
                  <MenuItem key={value} value={value}>
                    {label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12}>
            <FormControlLabel
              control={(
                <Switch
                  checked={Boolean(form.billingTest)}
                  onChange={(event) => setForm((prev) => ({ ...prev, billingTest: event.target.checked }))}
                />
              )}
              label="Loja de teste"
            />
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: -0.5 }}>
              Continua operando, mas não entra no faturamento da plataforma.
            </Typography>
          </Grid>
          <Grid item xs={12} sm={3}>
            <TextField
              fullWidth
              type="date"
              label="Data de início"
              value={form.startDate}
              onChange={handleChange('startDate')}
              InputLabelProps={{ shrink: true }}
            />
          </Grid>
          <Grid item xs={12} sm={3}>
            <TextField
              fullWidth
              type="date"
              label="Data de vencimento"
              value={form.expiresAt}
              onChange={handleChange('expiresAt')}
              InputLabelProps={{ shrink: true }}
            />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Button onClick={onClose} disabled={saving}>
          Cancelar
        </Button>
        <Button
          variant="contained"
          onClick={handleSave}
          disabled={saving}
          sx={{ backgroundColor: 'var(--color-primary)', '&:hover': { backgroundColor: 'var(--color-primary-dark)' } }}
        >
          {saving ? 'Salvando...' : 'Salvar'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const ADMIN_SECTIONS = {
  dashboard: PATHS.ADMIN_DASHBOARD,
  estabelecimentos: PATHS.ADMIN_ESTABELECIMENTOS,
  planos: PATHS.ADMIN_PLANOS,
  assinaturas: PATHS.ADMIN_ASSINATURAS,
  modulos: PATHS.ADMIN_MODULOS,
  crescimento: PATHS.ADMIN_CRESCIMENTO,
  crm: PATHS.ADMIN_CRM,
  contratacoes: PATHS.ADMIN_CONTRATACOES,
  parceiros: PATHS.ADMIN_PARTNERS,
  financeiro: PATHS.ADMIN_FINANCEIRO,
  integracoes: PATHS.ADMIN_INTEGRACOES,
};

const ADMIN_TITLES = {
  dashboard: 'Dashboard',
  estabelecimentos: 'Estabelecimentos',
  planos: 'Planos',
  assinaturas: 'Assinaturas',
  modulos: 'Módulos adicionais',
  crescimento: 'Crescimento e conversões',
  crm: 'CRM',
  contratacoes: 'Contratações',
  parceiros: 'Parceiros',
  financeiro: 'Financeiro',
  integracoes: 'Integrações',
};

export default function MasterDashboard() {
  const navigate = useNavigate();
  const { section } = useParams();
  const user = getCurrentUser();
  const operator = isCrmOperator(user);
  const { stores, summary, loading, error, refetch } = useMasterStores({ enabled: !operator });
  const [addonSummaries, setAddonSummaries] = useState({});

  React.useEffect(() => {
    if (operator || section !== 'estabelecimentos') return undefined;
    let active = true;
    getAddonOverview()
      .then((data) => {
        if (active) setAddonSummaries(Object.fromEntries((data?.stores || []).map((row) => [row.storeId, row.summary])));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [operator, section]);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingStore, setEditingStore] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const handleLogout = () => {
    logout();
    navigate(PATHS.LOGIN);
  };

  const goToSection = (slug) => {
    const path = ADMIN_SECTIONS[slug];
    if (path) {
      navigate(path);
    }
  };

  const openCreate = () => {
    setEditingStore(null);
    setDialogOpen(true);
  };

  const openEdit = (store) => {
    setEditingStore(store);
    setDialogOpen(true);
  };

  const handleSubmit = async (form) => {
    if (!form.name?.trim() || !form.adminEmail?.trim()) {
      setToast({ open: true, message: 'Informe o nome do estabelecimento e o e-mail de acesso.', severity: 'error' });
      return;
    }
    if (!editingStore && (!form.adminPassword || form.adminPassword.length < 6)) {
      setToast({ open: true, message: 'Informe uma senha com ao menos 6 caracteres.', severity: 'error' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        responsibleName: form.responsibleName?.trim() || undefined,
        phone: form.phone?.trim() || undefined,
        email: form.email?.trim() || undefined,
        adminName: form.responsibleName?.trim() || form.name.trim(),
        adminEmail: form.adminEmail.trim(),
        plan: form.plan,
        price: Number(form.price),
        subscriptionStatus: form.subscriptionStatus,
        billingTest: Boolean(form.billingTest),
        startDate: form.startDate || undefined,
        expiresAt: form.expiresAt || undefined,
      };
      if (form.adminPassword) {
        payload.adminPassword = form.adminPassword;
      }

      if (editingStore?.id) {
        await updateStore(editingStore.id, payload);
        setToast({ open: true, message: 'Estabelecimento atualizado.', severity: 'success' });
      } else {
        await createStore(payload);
        setToast({ open: true, message: 'Estabelecimento cadastrado.', severity: 'success' });
      }
      setDialogOpen(false);
      await refetch();
      navigate(PATHS.ADMIN_ESTABELECIMENTOS);
    } catch (err) {
      const message = err?.response?.data?.message || 'Não foi possível salvar o estabelecimento.';
      setToast({ open: true, message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const crmItem = { key: 'crm', title: 'CRM', icon: <GroupsOutlinedIcon />, to: PATHS.ADMIN_CRM, selected: section === 'crm' };
  const adminGroups = operator
    ? [{ label: 'Relacionamento', items: [crmItem] }]
    : [
    {
      label: 'Visão geral',
      items: [{ key: 'dashboard', title: 'Dashboard', icon: <DashboardOutlinedIcon />, to: PATHS.ADMIN_DASHBOARD, selected: section === 'dashboard' }],
    },
    {
      label: 'Gestão',
      items: [
        { key: 'estabelecimentos', title: 'Estabelecimentos', icon: <StorefrontOutlinedIcon />, to: PATHS.ADMIN_ESTABELECIMENTOS, selected: section === 'estabelecimentos' },
        { key: 'planos', title: 'Planos', icon: <SellOutlinedIcon />, to: PATHS.ADMIN_PLANOS, selected: section === 'planos' },
        { key: 'assinaturas', title: 'Assinaturas', icon: <ReceiptLongOutlinedIcon />, to: PATHS.ADMIN_ASSINATURAS, selected: section === 'assinaturas' },
        { key: 'crescimento', title: 'Crescimento', icon: <TrendingUpIcon />, to: PATHS.ADMIN_CRESCIMENTO, selected: section === 'crescimento' },
        { key: 'modulos', title: 'Módulos adicionais', icon: <ExtensionOutlinedIcon />, to: PATHS.ADMIN_MODULOS, selected: section === 'modulos' },
      ],
    },
    {
      label: 'Comercial',
      items: [
        { key: 'contratacoes', title: 'Contratações', icon: <RequestQuoteOutlinedIcon />, to: PATHS.ADMIN_CONTRATACOES, selected: section === 'contratacoes' },
      ],
    },
    {
      label: 'Relacionamento',
      items: [
        { key: 'crm', title: 'CRM', icon: <GroupsOutlinedIcon />, to: PATHS.ADMIN_CRM, selected: section === 'crm' },
        { key: 'parceiros', title: 'Parceiros', icon: <HandshakeOutlinedIcon />, to: PATHS.ADMIN_PARTNERS, selected: section === 'parceiros' },
        { key: 'financeiro', title: 'Financeiro', icon: <AccountBalanceOutlinedIcon />, to: PATHS.ADMIN_FINANCEIRO, selected: section === 'financeiro' },
        { key: 'integracoes', title: 'Integrações', icon: <HubOutlinedIcon />, to: PATHS.ADMIN_INTEGRACOES, selected: section === 'integracoes' },
      ],
    },
  ];

  if (operator && section !== 'crm') {
    return <Navigate to={PATHS.ADMIN_CRM} replace />;
  }

  if (section === 'restaurantes') {
    return <Navigate to={PATHS.ADMIN_ESTABELECIMENTOS} replace />;
  }

  if (!section || !ADMIN_SECTIONS[section]) {
    return <Navigate to={getPostLoginPath(user)} replace />;
  }

  return (
    <AppShell
      logo={weperLogo}
      brandMark={weperMark}
      contextLabel={operator ? 'Weper CRM' : 'Weper Master'}
      contextHint={ADMIN_TITLES[section]}
      groups={adminGroups}
      accountName={user?.name || (operator ? 'CRM' : 'Administração')}
      accountHint={operator ? 'Operação comercial' : 'Gestão da plataforma'}
      onLogout={handleLogout}
      flush={section === 'crm'}
    >
      {section === 'crm' ? (
          <Box sx={{ flex: 1, minHeight: 0, width: '100%', display: 'flex', flexDirection: 'column', height: '100%' }}>
            <CrmBoard />
          </Box>
        ) : (
          <>
        {loading && section !== 'assinaturas' && section !== 'modulos' && section !== 'crescimento' && section !== 'parceiros' && section !== 'contratacoes' && section !== 'financeiro' && section !== 'integracoes' && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
            <CircularProgress sx={{ color: 'var(--color-primary)' }} />
          </Box>
        )}

        {!loading && error && section !== 'modulos' && section !== 'crescimento' && section !== 'parceiros' && section !== 'contratacoes' && section !== 'financeiro' && section !== 'integracoes' && (
          <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" onClick={refetch}>Tentar novamente</Button>}>
            Não foi possível carregar os dados administrativos.
          </Alert>
        )}

        {!loading && !error && section === 'dashboard' && (
          <MasterOverview
            summary={summary}
            stores={stores}
            onViewAllStores={() => goToSection('estabelecimentos')}
          />
        )}

        {!loading && !error && section === 'planos' && (
          <MasterPlans stores={stores} />
        )}

        {section === 'assinaturas' && (
          <MasterSubscriptions />
        )}

        {section === 'crescimento' && (
          <MasterGrowth />
        )}

        {section === 'modulos' && (
          <MasterAddons />
        )}

        {section === 'contratacoes' && (
          <MasterContratacoes />
        )}

        {section === 'parceiros' && (
          <MasterPartners />
        )}

        {section === 'financeiro' && (
          <>
            <MasterFinance />
            <MasterGeoapifyUsage />
          </>
        )}

        {section === 'integracoes' && (
          <IfoodAdminIntegrations stores={stores} storesLoading={loading} storesError={error} />
        )}

        {!loading && !error && section === 'estabelecimentos' && (
          <>
            <PageHeader title="Estabelecimentos" description="Gerencie os estabelecimentos, o acesso e a assinatura de cada um." actions={<Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>Cadastrar estabelecimento</Button>} />

            <Paper
              elevation={0}
              sx={{ borderRadius: 2.5, border: '1px solid', borderColor: 'divider', overflow: 'hidden' }}
            >
              <Box sx={{ display: { xs: 'none', md: 'block' }, overflowX: 'auto' }}>
              <Table size="small" sx={{ minWidth: 720 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Estabelecimento</TableCell>
                    <TableCell>Responsável</TableCell>
                    <TableCell>Plano</TableCell>
                    <TableCell>Valor</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Vencimento</TableCell>
                    <TableCell align="right">Ações</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {stores.map((store) => (
                    <TableRow key={store.id} hover>
                      <TableCell sx={{ wordBreak: 'break-word' }}>{store.name}</TableCell>
                      <TableCell sx={{ wordBreak: 'break-word' }}>{store.responsibleName || store.adminName || '—'}</TableCell>
                      <TableCell>{formatPlanSummary(store.plan)}</TableCell>
                      <TableCell>{formatCurrency(store.price)}</TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                          <Chip
                            size="small"
                            label={
                              SUBSCRIPTION_STATUS_LABELS[store.subscriptionStatus]
                              || store.subscriptionStatus
                              || '—'
                            }
                            color={statusColor(store.subscriptionStatus)}
                          />
                          <SummaryChip summary={addonSummaries[store.id]} />
                          {store.billingTest ? (
                            <Chip size="small" label="Teste" variant="outlined" />
                          ) : null}
                        </Stack>
                      </TableCell>
                      <TableCell>{formatDate(store.expiresAt)}</TableCell>
                      <TableCell align="right">
                        <Button size="small" onClick={() => openEdit(store)} sx={{ textTransform: 'none' }}>
                          Editar
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {stores.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                        <EmptyState title="Cadastre o primeiro estabelecimento" description="Adicione um estabelecimento para configurar o acesso e a assinatura." actionLabel="Cadastrar estabelecimento" onAction={openCreate} />
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              </Box>

              <Stack spacing={1.5} sx={{ display: { xs: 'flex', md: 'none' }, p: 1.5 }}>
                {stores.length === 0 && (
                  <Typography align="center" sx={{ py: 4 }} color="text.secondary">
                    Nenhum estabelecimento cadastrado.
                  </Typography>
                )}
                {stores.map((store) => (
                  <Paper
                    key={store.id}
                    elevation={0}
                    sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}
                  >
                    <Stack spacing={1}>
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                        <Typography fontWeight={700} sx={{ wordBreak: 'break-word' }}>
                          {store.name}
                        </Typography>
                        <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                          <Chip
                            size="small"
                            label={
                              SUBSCRIPTION_STATUS_LABELS[store.subscriptionStatus]
                              || store.subscriptionStatus
                              || '—'
                            }
                            color={statusColor(store.subscriptionStatus)}
                          />
                          <SummaryChip summary={addonSummaries[store.id]} />
                          {store.billingTest ? (
                            <Chip size="small" label="Teste" variant="outlined" />
                          ) : null}
                        </Stack>
                      </Stack>
                      <Typography variant="body2" color="text.secondary" sx={{ wordBreak: 'break-word' }}>
                        {store.responsibleName || store.adminName || '—'}
                      </Typography>
                      <Typography variant="body2">
                        {formatPlanSummary(store.plan)} · {formatCurrency(store.price)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Vencimento: {formatDate(store.expiresAt)}
                      </Typography>
                      <Button
                        size="small"
                        onClick={() => openEdit(store)}
                        sx={{ textTransform: 'none', alignSelf: 'flex-start', minHeight: 40 }}
                      >
                        Editar
                      </Button>
                    </Stack>
                  </Paper>
                ))}
              </Stack>
            </Paper>
          </>
        )}
          </>
        )}
<StoreFormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        initialValues={editingStore}
        onSubmit={handleSubmit}
        saving={saving}
      />

      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={toast.severity} onClose={() => setToast((prev) => ({ ...prev, open: false }))}>
          {toast.message}
        </Alert>
      </Snackbar>
    </AppShell>
  );
}
