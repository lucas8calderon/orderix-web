import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, FormControlLabel, InputAdornment, MenuItem, Paper, Slider, Stack,
  Switch, TextField, Typography,
} from '@mui/material';
import { Loading } from '../../../commons/components/Loading';
import { EmptyState } from '../../../commons/components/EmptyState';
import LoyaltyCard from '../../../commons/loyalty/LoyaltyCard';
import { STAMP_ICON_OPTIONS } from '../../../commons/loyalty/stampIcons';
import { DEFAULT_PROGRAM, STAMP_GOALS, safeColor } from '../../../commons/loyalty/loyaltyCopy';
import { formatCurrency } from '../../../services/accessControl';
import {
  getLoyaltyProducts, updateLoyaltyProducts, updateLoyaltyProgram,
} from '../../../services/loyaltyService';
import { formatCurrencyInput, parseCurrencyInput } from '../../../utils/currencyInput';
import { fileToCompressedDataUrl } from '../menu/utils/compressImage';

function apiMessage(error, fallback) {
  return error?.response?.data?.message || fallback;
}

function toForm(program) {
  return {
    ...DEFAULT_PROGRAM,
    ...program,
    description: program?.description || '',
    stampImageUrl: program?.stampImageUrl || '',
    primaryColor: program?.primaryColor || '',
    cardBackgroundColor: program?.cardBackgroundColor || '',
    rewardMode: program?.rewardMode || 'RANDOM_DRAW',
    // Números no estado; a máscara (R$ 40,00) é só de exibição.
    minimumOrderAmount: Number(program?.minimumOrderAmount ?? 0),
    minimumRedemptionAmount: Number(program?.minimumRedemptionAmount ?? 0),
    rewardValidityDays: String(program?.rewardValidityDays ?? 30),
  };
}

function toMoney(value) {
  const number = Number(String(value || '0').replace(',', '.'));
  return Number.isFinite(number) && number >= 0 ? Number(number.toFixed(2)) : NaN;
}

/** Campo de cor com seletor nativo e texto #RRGGBB (mesmo padrão para cor principal e fundo). */
function ColorField({ label, value, fallback, helperText, onChange }) {
  return (
    <TextField
      label={label} value={value} onChange={(e) => onChange(e.target.value)} placeholder="#RRGGBB"
      helperText={helperText} sx={{ flex: 1 }}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <input
              type="color" aria-label={`Escolher ${label.toLowerCase()}`} value={safeColor(value) || fallback}
              onChange={(e) => onChange(e.target.value.toUpperCase())}
              style={{ width: 28, height: 28, border: 0, padding: 0, background: 'none', cursor: 'pointer' }}
            />
          </InputAdornment>
        ),
        endAdornment: value ? (
          <InputAdornment position="end">
            <Button size="small" onClick={() => onChange('')}>Padrão</Button>
          </InputAdornment>
        ) : null,
      }}
    />
  );
}

export default function LoyaltySettingsTab({ program, onSaved }) {
  const [form, setForm] = useState(() => toForm(program));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [previewStamps, setPreviewStamps] = useState(7);
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [savingProducts, setSavingProducts] = useState(false);

  useEffect(() => { setForm(toForm(program)); }, [program]);

  useEffect(() => {
    let cancelled = false;
    getLoyaltyProducts()
      .then((response) => {
        if (cancelled) return;
        const list = response.data || [];
        setProducts(list);
        setSelected(new Set(list.filter((p) => p.selected).map((p) => p.productId)));
      })
      .catch((error) => !cancelled && setProductsError(apiMessage(error, 'Não foi possível carregar o cardápio.')))
      .finally(() => !cancelled && setProductsLoading(false));
    return () => { cancelled = true; };
  }, []);

  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  const setMoney = (field) => (event) => setForm((current) => ({ ...current, [field]: parseCurrencyInput(event.target.value) }));

  const save = async (overrides = {}) => {
    const next = { ...form, ...overrides };
    const minimumOrderAmount = toMoney(next.minimumOrderAmount);
    const minimumRedemptionAmount = toMoney(next.minimumRedemptionAmount);
    const rewardValidityDays = Number(next.rewardValidityDays);
    if (!next.name.trim()) return setMessage({ severity: 'error', text: 'Informe o nome do programa.' });
    if (Number.isNaN(minimumOrderAmount) || Number.isNaN(minimumRedemptionAmount)) {
      return setMessage({ severity: 'error', text: 'Valores mínimos precisam ser números positivos.' });
    }
    if (!Number.isInteger(rewardValidityDays) || rewardValidityDays < 1 || rewardValidityDays > 365) {
      return setMessage({ severity: 'error', text: 'A validade do brinde deve ficar entre 1 e 365 dias.' });
    }
    if ((next.primaryColor && !safeColor(next.primaryColor)) || (next.cardBackgroundColor && !safeColor(next.cardBackgroundColor))) {
      return setMessage({ severity: 'error', text: 'Use uma cor no formato #RRGGBB.' });
    }
    setSaving(true);
    setMessage(null);
    try {
      const response = await updateLoyaltyProgram({
        enabled: Boolean(next.enabled),
        name: next.name.trim(),
        description: next.description,
        requiredStamps: Number(next.requiredStamps),
        minimumOrderAmount,
        minimumRedemptionAmount,
        rewardValidityDays,
        stampIcon: next.stampIcon,
        stampImageUrl: next.stampIcon === 'CUSTOM' ? next.stampImageUrl : '',
        primaryColor: next.primaryColor,
        cardBackgroundColor: next.cardBackgroundColor,
        rewardMode: next.rewardMode,
      });
      onSaved(response.data);
      setMessage({ severity: 'success', text: 'Configurações salvas. Recompensas já conquistadas continuam valendo.' });
    } catch (error) {
      setMessage({ severity: 'error', text: apiMessage(error, 'Não foi possível salvar as configurações.') });
    } finally {
      setSaving(false);
    }
  };

  const toggleEnabled = (event) => {
    const enabled = event.target.checked;
    setForm((current) => ({ ...current, enabled }));
    save({ enabled });
  };

  const onImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file, { maxWidth: 256, maxHeight: 256 });
      setForm((current) => ({ ...current, stampIcon: 'CUSTOM', stampImageUrl: dataUrl }));
    } catch (error) {
      setMessage({ severity: 'error', text: 'Não foi possível ler a imagem. Use PNG ou JPG.' });
    }
  };

  const categories = useMemo(() => {
    const names = new Map();
    products.forEach((p) => p.categoryId && names.set(p.categoryId, p.categoryName));
    return [...names.entries()].map(([id, name]) => ({ id, name }));
  }, [products]);

  const filtered = products.filter((p) => {
    const text = search.trim().toLowerCase();
    if (text && !(p.name || '').toLowerCase().includes(text)) return false;
    if (category && String(p.categoryId) !== String(category)) return false;
    return true;
  });

  const toggleProduct = (productId) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(productId)) next.delete(productId); else next.add(productId);
      return next;
    });
  };

  const saveProducts = async () => {
    setSavingProducts(true);
    setProductsError('');
    try {
      const response = await updateLoyaltyProducts([...selected]);
      const list = response.data || [];
      setProducts(list);
      setSelected(new Set(list.filter((p) => p.selected).map((p) => p.productId)));
      setMessage({ severity: 'success', text: 'Produtos do brinde atualizados.' });
    } catch (error) {
      setProductsError(apiMessage(error, 'Não foi possível salvar os produtos.'));
    } finally {
      setSavingProducts(false);
    }
  };

  const previewProgram = {
    ...form,
    requiredStamps: Number(form.requiredStamps),
    stampImageUrl: form.stampIcon === 'LOGO' ? program?.storeLogoUrl : form.stampImageUrl,
  };
  const goal = Number(form.requiredStamps) || 10;

  return (
    <Stack spacing={3}>
      {message ? <Alert severity={message.severity} onClose={() => setMessage(null)}>{message.text}</Alert> : null}

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3 }}>
        <FormControlLabel
          control={<Switch checked={Boolean(form.enabled)} onChange={toggleEnabled} disabled={saving} inputProps={{ 'aria-describedby': 'loyalty-enable-help' }} />}
          label={<Typography fontWeight={700}>Ativar programa de fidelidade</Typography>}
        />
        <Typography id="loyalty-enable-help" color="text.secondary" fontSize={14} sx={{ mt: .5 }}>
          Incentive seus clientes a comprar novamente oferecendo recompensas a cada ciclo de pedidos.
        </Typography>
        <Typography color="text.secondary" fontSize={13} sx={{ mt: 1 }}>
          {form.enabled
            ? 'Ativo: pedidos de delivery finalizados a partir da ativação geram selos.'
            : 'Desativado: o cardápio não mostra selos. Saldos e brindes já conquistados continuam valendo.'}
        </Typography>
      </Paper>

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.1fr) minmax(320px, .9fr)' }, alignItems: 'start' }}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3 }}>
          <Typography component="h2" fontWeight={700} fontSize={17} sx={{ mb: 2 }}>Configurações gerais</Typography>
          <Stack spacing={2}>
            <TextField label="Nome do programa" value={form.name} onChange={set('name')} inputProps={{ maxLength: 80 }} required />
            <TextField
              select label="Quantidade de selos necessários" value={form.requiredStamps}
              onChange={(e) => setForm((c) => ({ ...c, requiredStamps: Number(e.target.value) }))}
              helperText="Um selo por pedido elegível."
            >
              {STAMP_GOALS.map((value) => <MenuItem key={value} value={value}>{value} selos</MenuItem>)}
            </TextField>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              <TextField
                label="Valor mínimo para ganhar selo" value={formatCurrencyInput(form.minimumOrderAmount)} onChange={setMoney('minimumOrderAmount')} placeholder="0,00"
                InputProps={{ startAdornment: <InputAdornment position="start">R$</InputAdornment> }}
                inputProps={{ inputMode: 'numeric' }}
                helperText="Só produtos pagos; a taxa de entrega não conta."
              />
              <TextField
                label="Valor mínimo para usar o brinde" value={formatCurrencyInput(form.minimumRedemptionAmount)} onChange={setMoney('minimumRedemptionAmount')} placeholder="0,00"
                InputProps={{ startAdornment: <InputAdornment position="start">R$</InputAdornment> }}
                inputProps={{ inputMode: 'numeric' }}
                helperText="Produtos pagos no pedido que usa o brinde."
              />
            </Box>
            <TextField
              label="Validade do brinde" value={form.rewardValidityDays} onChange={set('rewardValidityDays')}
              InputProps={{ endAdornment: <InputAdornment position="end">dias</InputAdornment> }}
              inputProps={{ inputMode: 'numeric' }}
            />
            <TextField label="Descrição do programa" value={form.description} onChange={set('description')} multiline minRows={2} inputProps={{ maxLength: 400 }} helperText="Aparece em “Como funciona?” no delivery." />
          </Stack>

          <Typography component="h3" fontWeight={700} fontSize={15} sx={{ mt: 3, mb: 1 }}>Como o cliente recebe o brinde</Typography>
          <Box role="radiogroup" aria-label="Como o cliente recebe o brinde" sx={{ display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            {[
              { value: 'RANDOM_DRAW', title: 'Roleta', text: 'O cliente gira a roleta e ganha um dos produtos habilitados, sorteado pela Weper.' },
              { value: 'CUSTOMER_CHOICE', title: 'Cliente escolhe', text: 'O cliente escolhe qual dos produtos habilitados quer ganhar.' },
            ].map((option) => (
              <Button
                key={option.value} role="radio" aria-checked={form.rewardMode === option.value}
                variant={form.rewardMode === option.value ? 'contained' : 'outlined'}
                onClick={() => setForm((c) => ({ ...c, rewardMode: option.value }))}
                sx={{ textTransform: 'none', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left' }}
              >
                <strong>{option.title}</strong><span style={{ fontSize: 12, opacity: 0.85 }}>{option.text}</span>
              </Button>
            ))}
          </Box>
          {form.rewardMode === 'RANDOM_DRAW' ? (
            <Typography color="text.secondary" fontSize={12} sx={{ mt: 1 }}>
              Promoção com sorteio pode exigir autorização prévia do Ministério da Fazenda (Lei 5.768/1971). Confirme com seu contador ou advogado.
            </Typography>
          ) : null}

          <Typography component="h3" fontWeight={700} fontSize={15} sx={{ mt: 3, mb: 1 }}>Selo</Typography>
          <Box role="radiogroup" aria-label="Ícone do selo" sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))', gap: 1 }}>
            {STAMP_ICON_OPTIONS.filter((o) => o.value !== 'CUSTOM').map(({ value, label, Icon }) => (
              <Button
                key={value} role="radio" aria-checked={form.stampIcon === value}
                variant={form.stampIcon === value ? 'contained' : 'outlined'}
                onClick={() => setForm((c) => ({ ...c, stampIcon: value }))}
                sx={{ flexDirection: 'column', gap: .5, py: 1.25, textTransform: 'none', fontSize: 12 }}
              >
                <Icon width={22} height={22} aria-hidden="true" />{label}
              </Button>
            ))}
            <Button
              component="label" role="radio" aria-checked={form.stampIcon === 'CUSTOM'}
              variant={form.stampIcon === 'CUSTOM' ? 'contained' : 'outlined'}
              sx={{ flexDirection: 'column', gap: .5, py: 1.25, textTransform: 'none', fontSize: 12 }}
            >
              {form.stampImageUrl ? <img src={form.stampImageUrl} alt="" width={22} height={22} style={{ borderRadius: '50%', objectFit: 'cover' }} /> : null}
              Enviar imagem
              <input hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={onImage} />
            </Button>
          </Box>
          {form.stampIcon === 'LOGO' && !program?.storeLogoUrl ? (
            <Alert severity="info" sx={{ mt: 1 }}>Sua loja ainda não tem logo no delivery. Envie em Configurações › Delivery.</Alert>
          ) : null}

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2 }}>
            <ColorField
              label="Cor principal da campanha"
              value={form.primaryColor}
              fallback="#2563eb"
              helperText="Vazio = cor do seu delivery."
              onChange={(value) => setForm((c) => ({ ...c, primaryColor: value }))}
            />
            <ColorField
              label="Cor de fundo do cartão"
              value={form.cardBackgroundColor}
              fallback="#ffffff"
              helperText="Vazio = cartão claro (branco)."
              onChange={(value) => setForm((c) => ({ ...c, cardBackgroundColor: value }))}
            />
          </Stack>

          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 3 }}>
            <Button variant="contained" onClick={() => save()} disabled={saving}>{saving ? 'Salvando…' : 'Salvar configurações'}</Button>
          </Box>
        </Paper>

        <Box sx={{ position: { lg: 'sticky' }, top: { lg: 16 } }}>
          <Typography fontWeight={700} fontSize={15} sx={{ mb: 1 }}>Prévia do cartão</Typography>
          <LoyaltyCard storeName={program?.storeName} program={previewProgram} stamps={Math.min(previewStamps, goal)} preview onHowItWorks={() => {}} />
          <Box sx={{ px: 1, mt: 2 }}>
            <Typography id="loyalty-preview-slider" fontSize={13} color="text.secondary">Simule a quantidade de selos</Typography>
            <Slider aria-labelledby="loyalty-preview-slider" value={Math.min(previewStamps, goal)} min={0} max={goal} step={1} marks valueLabelDisplay="auto" onChange={(_, v) => setPreviewStamps(v)} />
          </Box>
        </Box>
      </Box>

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1} sx={{ mb: 2 }}>
          <Box>
            <Typography component="h2" fontWeight={700} fontSize={17}>Produtos disponíveis como recompensa</Typography>
            <Typography color="text.secondary" fontSize={14}>
              {form.rewardMode === 'RANDOM_DRAW'
                ? 'Estes produtos entram na roleta. Ao completar o cartão, o cliente gira e ganha um deles, com a mesma chance para cada um.'
                : 'O cliente escolhe um destes produtos ao completar o cartão. A recompensa é garantida: não há sorteio.'}
            </Typography>
          </Box>
          <Chip label={`${selected.size} selecionado${selected.size === 1 ? '' : 's'}`} color={selected.size ? 'primary' : 'default'} sx={{ alignSelf: { sm: 'center' } }} />
        </Stack>
        {productsError ? <Alert severity="error" sx={{ mb: 2 }}>{productsError}</Alert> : null}
        {productsLoading ? <Loading loadingMessage="Carregando cardápio..." /> : null}
        {!productsLoading && products.length === 0 ? (
          <EmptyState title="Seu cardápio está vazio" description="Cadastre produtos no Catálogo para oferecê-los como brinde." />
        ) : null}
        {!productsLoading && products.length > 0 ? (
          <>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
              <TextField size="small" label="Pesquisar produto" value={search} onChange={(e) => setSearch(e.target.value)} sx={{ flex: 1 }} />
              <TextField size="small" select label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)} sx={{ minWidth: 200 }}>
                <MenuItem value="">Todas</MenuItem>
                {categories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
              </TextField>
            </Stack>
            <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
              {filtered.map((p) => (
                <Box
                  component="li" key={p.productId}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.25, border: '1px solid', borderColor: selected.has(p.productId) ? 'primary.main' : 'divider', borderRadius: 2, opacity: p.selectable ? 1 : .55 }}
                >
                  <Checkbox
                    checked={selected.has(p.productId)} disabled={!p.selectable}
                    onChange={() => toggleProduct(p.productId)} inputProps={{ 'aria-label': `Usar ${p.name} como brinde` }}
                  />
                  <Box sx={{ width: 48, height: 48, borderRadius: 1.5, bgcolor: 'action.hover', overflow: 'hidden', flex: '0 0 auto' }}>
                    {p.image ? <img src={p.image} alt="" width={48} height={48} style={{ objectFit: 'cover' }} loading="lazy" /> : null}
                  </Box>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography fontWeight={600} fontSize={14} noWrap>{p.name}</Typography>
                    <Typography color="text.secondary" fontSize={12} noWrap>
                      {p.categoryName || 'Sem categoria'} · {formatCurrency(p.price)}
                    </Typography>
                    {p.unavailableReason ? <Typography fontSize={12} color={p.selectable ? 'warning.main' : 'text.secondary'}>{p.unavailableReason}</Typography> : null}
                  </Box>
                  <Chip size="small" label={p.available ? 'Disponível' : 'Indisponível'} color={p.available ? 'success' : 'default'} variant="outlined" />
                </Box>
              ))}
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
              <Button variant="contained" onClick={saveProducts} disabled={savingProducts}>{savingProducts ? 'Salvando…' : 'Salvar produtos'}</Button>
            </Box>
          </>
        ) : null}
      </Paper>
    </Stack>
  );
}
