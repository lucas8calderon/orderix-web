import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Checkbox, CircularProgress, Dialog, FormControlLabel, IconButton, ToggleButton, ToggleButtonGroup, useMediaQuery } from '@mui/material';
import { Download, Share2, X } from 'lucide-react';
import { ART_FORMATS, loadImage } from '../../../commons/marketing/promoArt';
import { getGrowthBrand, trackShare } from '../../../services/growthService';
import { ART_COLOR, artIndicators, defaultIndicators, drawRecapArt, MAX_INDICATORS } from './recapArt';
import './RecapShare.css';

const FORMATS = [['stories', 'Stories'], ['feed', 'Feed'], ['square', 'Quadrado']];
const HEX = /^#[0-9a-f]{6}$/i;

function slug(text) {
  return String(text || 'loja').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function canShareFiles(file) {
  try {
    return Boolean(file && navigator.canShare?.({ files: [file] }));
  } catch {
    return false;
  }
}

/** Arte da retrospectiva: tudo é desenhado no aparelho, e nada é publicado pela Weper. */
export function RecapShare({ view, onClose }) {
  const small = useMediaQuery('(max-width: 760px)');
  const canvas = useRef(null);
  const [brand, setBrand] = useState(null);
  const [failed, setFailed] = useState(false);
  const [format, setFormat] = useState('stories');
  const [background, setBackground] = useState(ART_COLOR);
  const rows = useMemo(() => artIndicators(view), [view]);
  const [chosen, setChosen] = useState(() => defaultIndicators(rows));
  const [art, setArt] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    Promise.resolve().then(getGrowthBrand)
      .then(async (data) => {
        const [logo] = await Promise.all([loadImage(data.logoUrl), document.fonts?.ready]);
        if (!alive) return;
        setBrand({ ...data, logo });
        if (HEX.test(data.color || '')) setBackground(data.color.toUpperCase());
      })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  // O arquivo fica pronto antes do toque: o compartilhamento do celular exige resposta imediata.
  useEffect(() => {
    if (!brand || !canvas.current) return undefined;
    let alive = true;
    setArt(null);
    const texts = drawRecapArt(canvas.current, {
      view, format, background, accent: HEX.test(brand.color || '') ? brand.color : ART_COLOR, storeName: brand.name, logo: brand.logo, indicators: rows.filter((row) => chosen.includes(row.key)),
    });
    canvas.current.setAttribute('aria-label', `Prévia da arte: ${texts.join('. ')}`);
    canvas.current.toBlob((blob) => {
      if (alive && blob) setArt(new File([blob], `retrospectiva-${slug(brand.name)}-${format}.png`, { type: 'image/png' }));
    }, 'image/png');
    return () => { alive = false; };
  }, [brand, view, format, background, chosen, rows]);

  const toggle = (key) => setChosen((current) => (current.includes(key) ? current.filter((row) => row !== key) : [...current, key]));
  const save = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(art);
    link.download = art.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    trackShare(view.id, 'EXPORTED', format.toUpperCase());
  };
  const share = async () => {
    setError('');
    trackShare(view.id, 'SHARE_STARTED', format.toUpperCase());
    try {
      await navigator.share({ files: [art] });
    } catch (reason) {
      // Fechar a lista de aplicativos não é erro.
      if (reason?.name !== 'AbortError') setError('Não foi possível abrir o compartilhamento. Salve a imagem e publique pelo aplicativo.');
    }
  };

  const colors = [
    HEX.test(brand?.color || '') ? ['Cor da loja', brand.color.toUpperCase()] : null,
    ['Azul', ART_COLOR], ['Branco', '#FFFFFF'], ['Escuro', '#0F172A'],
  ].filter(Boolean);
  const options = (sensitive) => rows.filter((row) => Boolean(row.sensitive) === sensitive).map((row) => (
    <FormControlLabel
      key={row.key}
      label={row.label}
      control={<Checkbox checked={chosen.includes(row.key)} disabled={!chosen.includes(row.key) && chosen.length >= MAX_INDICATORS} onChange={() => toggle(row.key)} />}
    />
  ));
  const size = ART_FORMATS.find((row) => row.key === format);
  const ready = Boolean(art) && chosen.length > 0;

  return (
    <Dialog open onClose={onClose} fullWidth fullScreen={small} aria-labelledby="share-title" PaperProps={{ sx: { maxWidth: 860, borderRadius: small ? 0 : 4, backgroundImage: 'none' } }}>
      <div className="recap-share">
        <header>
          <h2 id="share-title">Compartilhar meus resultados</h2>
          <IconButton aria-label="Fechar" onClick={onClose}><X size={20} /></IconButton>
        </header>
        {failed ? <Alert severity="error">Não foi possível preparar a arte agora. Tente de novo em instantes.</Alert> : (
          <div className="recap-share__grid">
            <div className="recap-share__preview">
              {brand ? null : <CircularProgress aria-label="Preparando a arte" />}
              <canvas ref={canvas} role="img" aria-label="Prévia da arte" className={`is-${format}`} hidden={!brand} />
              {brand ? <small>{size.width} × {size.height} px</small> : null}
            </div>
            <div className="recap-share__options">
              <section>
                <h3 id="share-format">Formato</h3>
                <ToggleButtonGroup exclusive fullWidth size="small" value={format} onChange={(_, value) => value && setFormat(value)} aria-labelledby="share-format">
                  {FORMATS.map(([key, label]) => <ToggleButton key={key} value={key}>{label}</ToggleButton>)}
                </ToggleButtonGroup>
              </section>
              <section>
                <h3 id="share-color">Fundo</h3>
                <div className="recap-share__colors" role="group" aria-labelledby="share-color">
                  {colors.map(([label, value]) => (
                    <button key={label} type="button" aria-pressed={background === value} onClick={() => setBackground(value)}><i style={{ background: value }} />{label}</button>
                  ))}
                </div>
              </section>
              <section>
                <h3>O que mostrar</h3>
                <p>Escolha até {MAX_INDICATORS}.</p>
                <div className="recap-share__checks">{options(false)}</div>
                {rows.some((row) => row.sensitive) ? (
                  <>
                    <p>Valores e metas ficam fora da arte, a menos que você marque.</p>
                    <div className="recap-share__checks">{options(true)}</div>
                  </>
                ) : null}
              </section>
              {brand?.logoUrl && !brand.logo ? <Alert severity="info">Sua logo não pôde entrar na arte. Envie a imagem de novo em Configurações para usá-la.</Alert> : null}
              {error ? <Alert severity="warning">{error}</Alert> : null}
            </div>
          </div>
        )}
        {failed ? null : (
          <footer>
            <p>A Weper não publica nada por você.</p>
            <Button variant={canShareFiles(art) ? 'outlined' : 'contained'} size="large" disableElevation startIcon={<Download size={18} />} disabled={!ready} onClick={save}>Salvar imagem</Button>
            {canShareFiles(art) ? <Button variant="contained" size="large" disableElevation startIcon={<Share2 size={18} />} disabled={!ready} onClick={share}>Compartilhar</Button> : null}
          </footer>
        )}
      </div>
    </Dialog>
  );
}
