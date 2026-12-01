import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, InputAdornment, MenuItem,
  Paper, Stack, Switch, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import { FirstPurchaseBannerView, FirstPurchaseOffer } from '../../../commons/marketing/FirstPurchasePromo';
import { REWARD_TYPES, formatBRL, simulateCampaign } from '../../../commons/marketing/firstPurchaseCopy';
import { getLoyaltyProducts } from '../../../services/loyaltyService';
import { listStoreNeighborhoods } from '../../../services/deliveryNeighborhoodService';
import {
  activateFirstPurchaseCampaign, pauseFirstPurchaseCampaign, saveFirstPurchaseCampaign,
} from '../../../services/firstPurchaseService';

const toInput = (v) => (v == null ? '' : String(v));
const toLocal = (v) => (v ? String(v).slice(0, 16) : '');
const num = (v) => {
  if (v === '' || v == null) return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

function toForm(c) {
  return {
    name: c.name || '', description: c.description || '', rewardType: c.rewardType || 'PERCENTAGE_DISCOUNT',
    discountPercentage: toInput(c.discountPercentage), fixedDiscountAmount: toInput(c.fixedDiscountAmount),
    maximumDiscountAmount: toInput(c.maximumDiscountAmount), minimumOrderAmount: toInput(c.minimumOrderAmount),
    rewardProductId: c.rewardProductId || '', deliveryFeeCap: toInput(c.deliveryFeeCap), eligibleNeighborhoodIds: c.eligibleNeighborhoodIds || [],
    budgetLimit: toInput(c.budgetLimit), maximumRedemptions: toInput(c.maximumRedemptions),
    startsAt: toLocal(c.startsAt), endsAt: toLocal(c.endsAt), indefinite: !c.endsAt,
    automaticApplication: c.automaticApplication, allowLoyaltyStamps: c.allowLoyaltyStamps,
    allowCombinedPromotions: c.allowCombinedPromotions, showModal: c.showModal, showBanner: c.showBanner,
  };
}

export default function FirstPurchaseSettingsTab({ campaign, onChange }) {
  const [form, setForm] = useState(() => toForm(campaign));
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmActivate, setConfirmActivate] = useState(false);
  const [device, setDevice] = useState('mobile');
  const [products, setProducts] = useState([]);
  const [neighborhoods, setNeighborhoods] = useState([]);
  const [sim, setSim] = useState({ customers: 50, averageTicket: 45, marginPercent: 30 });

  useEffect(() => { setForm(toForm(campaign)); }, [campaign]);
  useEffect(() => {
    Promise.resolve().then(getLoyaltyProducts).then((r) => setProducts((r?.data || []).filter((p) => p.selectable))).catch(() => {});
    Promise.resolve().then(() => listStoreNeighborhoods()).then((r) => setNeighborhoods(r?.data || [])).catch(() => {});
  }, []);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const toggle = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.checked }));
  const product = products.find((p) => String(p.productId) === String(form.rewardProductId));

  // Campanha como o cliente vai ver (prévia ao vivo).
  const live = useMemo(() => ({
    ...form,
    discountPercentage: num(form.discountPercentage), fixedDiscountAmount: num(form.fixedDiscountAmount),
    maximumDiscountAmount: num(form.maximumDiscountAmount), minimumOrderAmount: num(form.minimumOrderAmount),
    deliveryFeeCap: num(form.deliveryFeeCap), budgetLimit: num(form.budgetLimit),
    endsAt: form.indefinite ? null : form.endsAt, rewardProductName: product?.name, rewardProductImage: product?.image,
    rewardProductPrice: product?.price, productImages: products.filter((p) => p.image && p.available).slice(0, 3).map((p) => p.image),
  }), [form, product, products]);
  const simulation = simulateCampaign(sim, live);

  const payload = () => {
    const values = {
      discountPercentage: num(form.discountPercentage), fixedDiscountAmount: num(form.fixedDiscountAmount),
      maximumDiscountAmount: num(form.maximumDiscountAmount), minimumOrderAmount: num(form.minimumOrderAmount),
      deliveryFeeCap: num(form.deliveryFeeCap), budgetLimit: num(form.budgetLimit), maximumRedemptions: num(form.maximumRedemptions),
    };
    if (Object.values(values).some((v) => Number.isNaN(v) || (v != null && v < 0))) throw new Error('Use apenas números positivos nos valores.');
    return {
      ...values,
      name: form.name, description: form.description, rewardType: form.rewardType,
      minimumOrderAmount: values.minimumOrderAmount ?? 0,
      rewardProductId: form.rewardType === 'FREE_PRODUCT' && form.rewardProductId ? Number(form.rewardProductId) : null,
      eligibleNeighborhoodIds: form.rewardType === 'FREE_DELIVERY' ? form.eligibleNeighborhoodIds : [],
      startsAt: form.startsAt ? `${form.startsAt}:00` : null,
      endsAt: form.indefinite || !form.endsAt ? null : `${form.endsAt}:00`,
      automaticApplication: form.automaticApplication, allowLoyaltyStamps: form.allowLoyaltyStamps,
      allowCombinedPromotions: form.allowCombinedPromotions, showModal: form.showModal, showBanner: form.showBanner,
    };
  };

  const run = async (fn, success) => {
    setBusy(true);
    setMessage(null);
    try {
      const r = await fn();
      onChange(r.data);
      setMessage({ severity: 'success', text: success });
    } catch (err) {
      setMessage({ severity: 'error', text: err?.response?.data?.message || err?.message || 'Não foi possível salvar.' });
    } finally {
      setBusy(false);
    }
  };
  const save = () => run(() => saveFirstPurchaseCampaign(payload()), 'Campanha salva. Pedidos já criados mantêm as regras da época.');
  const activate = () => run(async () => {
    await saveFirstPurchaseCampaign(payload());
    return activateFirstPurchaseCampaign();
  }, 'Campanha ativada.');
  const pause = () => run(pauseFirstPurchaseCampaign, 'Campanha pausada. Benefícios já reservados continuam valendo.');
  const enabled = campaign.saved && ['ACTIVE', 'SCHEDULED', 'EXHAUSTED'].includes(campaign.effectiveStatus);

  return (
    <Stack spacing={3}>
      {message ? <Alert severity={message.severity} onClose={() => setMessage(null)}>{message.text}</Alert> : null}
      {!campaign.saved ? <Alert severity="info">Preenchemos uma configuração recomendada. Revise os valores: nada é ativado sem sua confirmação.</Alert> : null}

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3 }}>
        <FormControlLabel
          control={<Switch checked={enabled} disabled={busy} onChange={(e) => (e.target.checked ? setConfirmActivate(true) : pause())} />}
          label={<Typography fontWeight={700}>Ativar benefício de primeira compra</Typography>}
        />
        <Typography color="text.secondary" fontSize={14} sx={{ mt: .5 }}>
          Transforme novos visitantes em clientes oferecendo um benefício exclusivo no primeiro pedido realizado pelo seu delivery.
        </Typography>
        {campaign.saved && campaign.budgetLimit ? (
          <Typography fontSize={13} sx={{ mt: 1 }}>Orçamento: {formatBRL(campaign.budgetConsumed)} utilizado · {formatBRL(campaign.budgetReserved)} reservado · {formatBRL(campaign.budgetAvailable)} disponível</Typography>
        ) : null}
      </Paper>

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,1.1fr) minmax(340px,.9fr)' }, alignItems: 'start' }}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3 }}>
          <Stack spacing={2}>
            <Typography component="h2" fontWeight={700} fontSize={17}>Benefício</Typography>
            <TextField label="Nome da campanha" value={form.name} onChange={set('name')} inputProps={{ maxLength: 80 }} />
            <TextField label="Texto promocional" value={form.description} onChange={set('description')} multiline minRows={2} inputProps={{ maxLength: 400 }} />
            <Box role="radiogroup" aria-label="Tipo de benefício" sx={{ display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              {REWARD_TYPES.map((t) => (
                <Button key={t.value} role="radio" aria-checked={form.rewardType === t.value} variant={form.rewardType === t.value ? 'contained' : 'outlined'}
                  onClick={() => setForm((f) => ({ ...f, rewardType: t.value }))} sx={{ textTransform: 'none', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left' }}>
                  <strong>{t.label}</strong><span style={{ fontSize: 12, opacity: .85 }}>{t.example}</span>
                </Button>
              ))}
            </Box>
            {form.rewardType === 'PERCENTAGE_DISCOUNT' ? (
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                <TextField label="Percentual de desconto" value={form.discountPercentage} onChange={set('discountPercentage')} InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }} inputProps={{ inputMode: 'decimal' }} />
                <TextField label="Desconto máximo" value={form.maximumDiscountAmount} onChange={set('maximumDiscountAmount')} InputProps={{ startAdornment: <InputAdornment position="start">R$</InputAdornment> }} inputProps={{ inputMode: 'decimal' }} helperText="Vazio = sem teto" />
              </Box>
            ) : null}
            {form.rewardType === 'FIXED_DISCOUNT' ? (
              <TextField label="Valor do desconto" value={form.fixedDiscountAmount} onChange={set('fixedDiscountAmount')} InputProps={{ startAdornment: <InputAdornment position="start">R$</InputAdornment> }} inputProps={{ inputMode: 'decimal' }} helperText="Nunca passa do valor dos produtos." />
            ) : null}
            {form.rewardType === 'FREE_DELIVERY' ? (
              <>
                <TextField label="Limite do benefício na entrega" value={form.deliveryFeeCap} onChange={set('deliveryFeeCap')} InputProps={{ startAdornment: <InputAdornment position="start">R$</InputAdornment> }} inputProps={{ inputMode: 'decimal' }}
                  helperText="Vazio = entrega totalmente grátis. Com limite, comunicamos como desconto na entrega." />
                <TextField select SelectProps={{ multiple: true }} label="Bairros participantes (opcional)" value={form.eligibleNeighborhoodIds}
                  onChange={(e) => setForm((f) => ({ ...f, eligibleNeighborhoodIds: e.target.value }))} helperText="Nenhum selecionado = todos os bairros atendidos.">
                  {neighborhoods.map((n) => <MenuItem key={n.id} value={n.id}>{n.name}</MenuItem>)}
                </TextField>
              </>
            ) : null}
            {form.rewardType === 'FREE_PRODUCT' ? (
              <TextField select label="Produto do brinde" value={form.rewardProductId} onChange={set('rewardProductId')}
                helperText={product && !product.available ? 'Produto indisponível no momento: o brinde não será concedido até voltar.' : 'Usa o produto do cardápio, com controle de estoque.'}>
                {products.map((p) => <MenuItem key={p.productId} value={p.productId}>{p.name} · {formatBRL(p.price)}{p.available ? '' : ' (indisponível)'}</MenuItem>)}
              </TextField>
            ) : null}
            <TextField label="Valor mínimo do pedido" value={form.minimumOrderAmount} onChange={set('minimumOrderAmount')} InputProps={{ startAdornment: <InputAdornment position="start">R$</InputAdornment> }} inputProps={{ inputMode: 'decimal' }} helperText="Só produtos; a taxa de entrega não conta." />

            <Typography component="h2" fontWeight={700} fontSize={17} sx={{ pt: 1 }}>Período e limites</Typography>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              <TextField type="datetime-local" label="Início" InputLabelProps={{ shrink: true }} value={form.startsAt} onChange={set('startsAt')} />
              <TextField type="datetime-local" label="Encerramento" InputLabelProps={{ shrink: true }} value={form.indefinite ? '' : form.endsAt} onChange={set('endsAt')} disabled={form.indefinite} />
            </Box>
            <FormControlLabel control={<Switch checked={form.indefinite} onChange={toggle('indefinite')} />} label="Duração indeterminada" />
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              <TextField label="Orçamento máximo (opcional)" value={form.budgetLimit} onChange={set('budgetLimit')} InputProps={{ startAdornment: <InputAdornment position="start">R$</InputAdornment> }} inputProps={{ inputMode: 'decimal' }} helperText="Ao acabar, novas concessões param." />
              <TextField label="Máximo de utilizações (opcional)" value={form.maximumRedemptions} onChange={set('maximumRedemptions')} inputProps={{ inputMode: 'numeric' }} helperText="Sempre 1 por consumidor." />
            </Box>

            <Typography component="h2" fontWeight={700} fontSize={17} sx={{ pt: 1 }}>Regras</Typography>
            <FormControlLabel control={<Switch checked={form.automaticApplication} onChange={toggle('automaticApplication')} />} label="Aplicar automaticamente no carrinho" />
            <FormControlLabel control={<Switch checked={form.allowLoyaltyStamps} onChange={toggle('allowLoyaltyStamps')} />} label="Permitir acumular selos do Weper Fideliza" />
            <FormControlLabel control={<Switch checked={form.allowCombinedPromotions} onChange={toggle('allowCombinedPromotions')} />} label="Permitir combinar com outras promoções" />
            <FormControlLabel control={<Switch checked={form.showModal} onChange={toggle('showModal')} />} label="Modal promocional ao abrir o cardápio" />
            <FormControlLabel control={<Switch checked={form.showBanner} onChange={toggle('showBanner')} />} label="Banner promocional no cardápio" />
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
              <Button variant="contained" onClick={save} disabled={busy}>{busy ? 'Salvando…' : 'Salvar campanha'}</Button>
            </Box>
          </Stack>
        </Paper>

        <Stack spacing={2} sx={{ position: { lg: 'sticky' }, top: { lg: 16 } }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography fontWeight={700}>Prévia</Typography>
            <ToggleButtonGroup size="small" exclusive value={device} onChange={(_, v) => v && setDevice(v)} aria-label="Dispositivo da prévia">
              <ToggleButton value="mobile" sx={{ textTransform: 'none' }}>Celular</ToggleButton>
              <ToggleButton value="desktop" sx={{ textTransform: 'none' }}>Computador</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
          <Box sx={{ p: 2, borderRadius: 4, bgcolor: '#e5e7eb', display: 'grid', justifyItems: 'center', gap: 2 }}>
            <Box sx={{ width: device === 'mobile' ? 340 : '100%', maxWidth: '100%' }}>
              <FirstPurchaseBannerView offer={{ ...live, automaticApplication: form.automaticApplication }} color={campaign.store?.primaryColor} onOpen={() => {}} />
            </Box>
            <Box sx={{ width: device === 'mobile' ? 340 : 440, maxWidth: '100%', boxShadow: 6, borderRadius: '24px' }}>
              <FirstPurchaseOffer offer={live} storeName={campaign.store?.name} logoUrl={campaign.store?.logoUrl} color={campaign.store?.primaryColor}
                compact={device === 'mobile'} notice="Entre na sua conta para confirmar seu benefício na finalização do pedido." onPrimary={() => {}} onSecondary={() => {}} />
            </Box>
          </Box>

          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
            <Typography fontWeight={700}>Simulador financeiro</Typography>
            <Typography color="text.secondary" fontSize={12} sx={{ mb: 1.5 }}>Simulação para planejamento. Não é garantia de vendas nem de lucro.</Typography>
            <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(3, 1fr)' }}>
              <TextField size="small" label="Novos clientes" value={sim.customers} onChange={(e) => setSim((s) => ({ ...s, customers: e.target.value }))} inputProps={{ inputMode: 'numeric' }} />
              <TextField size="small" label="Ticket médio" value={sim.averageTicket} onChange={(e) => setSim((s) => ({ ...s, averageTicket: e.target.value }))} inputProps={{ inputMode: 'decimal' }} />
              <TextField size="small" label="Margem %" value={sim.marginPercent} onChange={(e) => setSim((s) => ({ ...s, marginPercent: e.target.value }))} inputProps={{ inputMode: 'decimal' }} />
            </Box>
            <Stack spacing={.5} sx={{ mt: 1.5, fontSize: 14 }}>
              <span>Faturamento bruto estimado: <strong>{formatBRL(simulation.gross)}</strong></span>
              <span>Investimento promocional: <strong>{formatBRL(simulation.investment)}</strong></span>
              <span>Faturamento após descontos: <strong>{formatBRL(simulation.net)}</strong></span>
              <span>Margem de contribuição estimada: <strong>{formatBRL(simulation.margin)}</strong></span>
              <span>Custo promocional por consumidor: <strong>{formatBRL(simulation.perCustomer)}</strong></span>
            </Stack>
            {!simulation.eligibleTicket ? <Alert severity="info" sx={{ mt: 1 }}>O ticket médio informado está abaixo do pedido mínimo: o benefício não seria concedido.</Alert> : null}
            {simulation.overBudget ? <Alert severity="warning" sx={{ mt: 1 }}>O investimento estimado passa do orçamento. O orçamento cobre cerca de {simulation.coveredCustomers} consumidores.</Alert> : null}
          </Paper>
        </Stack>
      </Box>

      <Dialog open={confirmActivate} onClose={() => setConfirmActivate(false)}>
        <DialogTitle>Ativar a campanha?</DialogTitle>
        <DialogContent>
          <Typography>Clientes que ainda não compraram pelo seu delivery passam a ver o benefício. O desconto é pago pela loja, dentro do orçamento definido.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmActivate(false)}>Cancelar</Button>
          <Button variant="contained" onClick={() => { setConfirmActivate(false); activate(); }}>Ativar campanha</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
