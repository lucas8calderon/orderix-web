import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Alert, Box, Button, Checkbox, Chip, Paper, Snackbar, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import { buildCaption, campaignLinks } from '../../../commons/marketing/firstPurchaseCopy';
import {
  ART_FORMATS, ART_TEMPLATES, DEFAULT_ART_BACKGROUND, drawPromoArt, formatByKey, loadImage,
} from '../../../commons/marketing/promoArt';
import { buildDeliveryUrl } from '../../../services/deliveryService';
import { getLoyaltyProducts } from '../../../services/loyaltyService';

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (error) {
    return false;
  }
}

const HEX = /^#[0-9a-f]{6}$/i;
const backgroundKey = (slug) => `weper.firstPurchase.artBackground.${slug || 'loja'}`;

function readBackground(slug) {
  try {
    const saved = window.localStorage.getItem(backgroundKey(slug));
    return HEX.test(saved || '') ? saved.toUpperCase() : DEFAULT_ART_BACKGROUND;
  } catch (error) {
    return DEFAULT_ART_BACKGROUND;
  }
}

/** Divulgação: artes PNG (Canvas), legenda editável, links com utm e QR Code do delivery. */
export default function FirstPurchaseSharingTab({ campaign }) {
  const canvasRef = useRef(null);
  const [template, setTemplate] = useState('launch');
  const [format, setFormat] = useState('feed');
  const [products, setProducts] = useState([]);
  const [chosen, setChosen] = useState([]);
  const [missingImages, setMissingImages] = useState(false);
  const [toast, setToast] = useState('');
  const [background, setBackground] = useState(() => readBackground(campaign.store?.slug));
  const baseUrl = buildDeliveryUrl(campaign.store?.slug);
  const links = useMemo(() => campaignLinks(baseUrl), [baseUrl]);
  const live = useMemo(() => ({ ...campaign }), [campaign]);
  const [caption, setCaption] = useState(() => buildCaption(campaign, { storeName: campaign.store?.name, url: links[0].url }));

  useEffect(() => {
    Promise.resolve().then(getLoyaltyProducts).then((r) => {
      const list = (r?.data || []).filter((p) => p.image && !String(p.image).startsWith('data:'));
      setProducts(list);
      const initial = campaign.rewardProductId ? list.filter((p) => p.productId === campaign.rewardProductId) : [];
      setChosen((initial.length ? initial : list.filter((p) => p.available).slice(0, 3)).map((p) => p.productId));
    }).catch(() => {});
  }, [campaign.rewardProductId]);

  useEffect(() => {
    try { window.localStorage.setItem(backgroundKey(campaign.store?.slug), background); } catch (error) { /* sem armazenamento: só não lembra */ }
  }, [background, campaign.store?.slug]);

  useEffect(() => {
    let cancelled = false;
    const images = products.filter((p) => chosen.includes(p.productId)).map((p) => p.image);
    const qrUrl = links.find((l) => l.key === 'qrcode')?.url;
    Promise.all([
      Promise.all(images.map(loadImage)),
      loadImage(campaign.store?.logoUrl),
      qrUrl ? QRCode.toDataURL(qrUrl, { margin: 1, width: 400 }).then(loadImage).catch(() => null) : Promise.resolve(null),
      document.fonts ? document.fonts.ready : Promise.resolve(),
    ]).then(([loaded, logo, qr]) => {
      if (cancelled || !canvasRef.current) return;
      setMissingImages(loaded.some((img) => !img));
      drawPromoArt(canvasRef.current, {
        template, format, campaign: live, storeName: campaign.store?.name, color: campaign.store?.primaryColor, background,
        images: loaded, logo, qr, url: baseUrl,
      });
    });
    return () => { cancelled = true; };
  }, [template, format, background, chosen, products, live, campaign.store, links, baseUrl]);

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `primeira-compra-${campaign.store?.slug || 'loja'}-${template}-${format}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, 'image/png');
  };

  if (!campaign.saved) {
    return <Alert severity="info">Salve a campanha em Configurações para gerar os materiais de divulgação com os valores reais.</Alert>;
  }
  const size = formatByKey(format);
  const storeColor = HEX.test(campaign.store?.primaryColor || '') ? campaign.store.primaryColor.toUpperCase() : null;
  const presets = [
    { label: 'Branco', value: DEFAULT_ART_BACKGROUND },
    ...(storeColor && storeColor !== DEFAULT_ART_BACKGROUND ? [{ label: 'Cor da loja', value: storeColor }] : []),
    { label: 'Azul escuro', value: '#0F172A' },
  ];

  return (
    <Stack spacing={3}>
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,1fr) minmax(0,1fr)' }, alignItems: 'start' }}>
        <Stack spacing={2}>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
            <Typography fontWeight={700} sx={{ mb: 1 }}>Modelo</Typography>
            <ToggleButtonGroup exclusive size="small" value={template} onChange={(_, v) => v && setTemplate(v)} aria-label="Modelo da arte" sx={{ flexWrap: 'wrap' }}>
              {ART_TEMPLATES.map((t) => <ToggleButton key={t.key} value={t.key} sx={{ textTransform: 'none' }}>{t.label}</ToggleButton>)}
            </ToggleButtonGroup>
            <Typography fontWeight={700} sx={{ mt: 2, mb: 1 }}>Formato</Typography>
            <ToggleButtonGroup exclusive size="small" value={format} onChange={(_, v) => v && setFormat(v)} aria-label="Formato da arte" sx={{ flexWrap: 'wrap' }}>
              {ART_FORMATS.map((f) => <ToggleButton key={f.key} value={f.key} sx={{ textTransform: 'none' }}>{f.label} · {f.width}×{f.height}</ToggleButton>)}
            </ToggleButtonGroup>
            <Typography fontWeight={700} sx={{ mt: 2, mb: 1 }}>Fundo da arte</Typography>
            <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
              {presets.map((preset) => (
                <Chip
                  key={preset.label} label={preset.label} variant={background === preset.value ? 'filled' : 'outlined'}
                  color={background === preset.value ? 'primary' : 'default'} onClick={() => setBackground(preset.value)}
                  avatar={<Box component="span" sx={{ bgcolor: preset.value, border: '1px solid', borderColor: 'divider', borderRadius: '50%' }} />}
                />
              ))}
              <Box component="label" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.25, py: .5, border: '1px solid', borderColor: presets.some((p) => p.value === background) ? 'divider' : 'primary.main', borderRadius: 4, cursor: 'pointer' }}>
                <input
                  type="color" aria-label="Escolher a cor de fundo da arte" value={background}
                  onChange={(e) => setBackground(e.target.value.toUpperCase())}
                  style={{ width: 24, height: 24, border: 0, padding: 0, background: 'none', cursor: 'pointer' }}
                />
                <Typography fontSize={13}>Outra cor · {background}</Typography>
              </Box>
            </Stack>
            <Typography fontWeight={700} sx={{ mt: 2, mb: 1 }}>Fotos do cardápio na arte</Typography>
            {products.length === 0 ? <Typography color="text.secondary" fontSize={13}>Nenhum produto com foto. A arte usa só as cores e a logo da loja.</Typography> : null}
            <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))' }}>
              {products.map((p) => (
                <Box key={p.productId} component="label" sx={{ display: 'flex', alignItems: 'center', gap: 1, p: .5, borderRadius: 2, border: '1px solid', borderColor: chosen.includes(p.productId) ? 'primary.main' : 'divider', cursor: 'pointer' }}>
                  <Checkbox size="small" checked={chosen.includes(p.productId)}
                    onChange={() => setChosen((c) => (c.includes(p.productId) ? c.filter((id) => id !== p.productId) : [...c, p.productId].slice(-3)))} />
                  <img src={p.image} alt="" width={36} height={36} style={{ borderRadius: 8, objectFit: 'cover' }} />
                  <Typography fontSize={12} noWrap>{p.name}</Typography>
                </Box>
              ))}
            </Box>
            {missingImages ? <Alert severity="warning" sx={{ mt: 1.5 }}>Algumas fotos não puderam entrar no PNG (o servidor das imagens não permite exportação). A arte foi gerada sem elas.</Alert> : null}
          </Paper>

          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
            <Typography fontWeight={700} sx={{ mb: 1 }}>Legenda</Typography>
            <TextField value={caption} onChange={(e) => setCaption(e.target.value)} multiline minRows={10} fullWidth inputProps={{ 'aria-label': 'Legenda da publicação' }} />
            <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
              <Button variant="contained" onClick={async () => setToast((await copy(caption)) ? 'Legenda copiada.' : 'Não foi possível copiar.')}>Copiar legenda</Button>
              <Button onClick={() => setCaption(buildCaption(campaign, { storeName: campaign.store?.name, url: links[0].url }))}>Gerar de novo</Button>
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
            <Typography fontWeight={700}>Links da promoção</Typography>
            <Typography color="text.secondary" fontSize={12} sx={{ mb: 1 }}>Os parâmetros só identificam a origem das vendas. O desconto continua sendo validado pela Weper no pedido.</Typography>
            <Stack spacing={1}>
              {links.map((l) => (
                <Stack key={l.key} direction="row" spacing={1} alignItems="center">
                  <Chip label={l.label} size="small" sx={{ minWidth: 120 }} />
                  <Typography fontSize={12} sx={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.url}</Typography>
                  <Button size="small" onClick={async () => setToast((await copy(l.url)) ? 'Link copiado.' : 'Não foi possível copiar.')}>Copiar</Button>
                </Stack>
              ))}
            </Stack>
          </Paper>
        </Stack>

        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, position: { lg: 'sticky' }, top: { lg: 16 } }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
            <Typography fontWeight={700}>Prévia · {size.width}×{size.height}</Typography>
            <Button variant="contained" onClick={download}>Baixar imagem</Button>
          </Stack>
          <Box sx={{ display: 'grid', placeItems: 'center', bgcolor: 'action.hover', borderRadius: 2, p: 2 }}>
            <canvas ref={canvasRef} data-testid="promo-art" aria-label="Prévia da arte promocional"
              style={{ width: '100%', maxWidth: format === 'stories' ? 300 : 420, height: 'auto', borderRadius: 12, boxShadow: '0 10px 30px rgba(0,0,0,.18)' }} />
          </Box>
          <Typography color="text.secondary" fontSize={12} sx={{ mt: 1 }}>PNG no tamanho exato do formato. Publicação feita pela loja; a Weper não publica automaticamente.</Typography>
        </Paper>
      </Box>
      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast('')} message={toast} />
    </Stack>
  );
}
