import { useEffect, useState } from 'react';
import TuneIcon from '@mui/icons-material/Tune';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import {
  Box,
  Button,
  FormControlLabel,
  IconButton,
  Popover,
  Slider,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import { requestSidebarCollapsed } from '../../../../commons/components/ShellHeaderSlot';
import { CART_WIDTH } from './posPreferences';

const SIDEBAR_KEY = 'weper.sidebar.collapsed';

function readSidebarCollapsed() {
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) === 'true';
  } catch {
    return false;
  }
}

function useFullscreen() {
  const [active, setActive] = useState(() => Boolean(document.fullscreenElement));
  useEffect(() => {
    const sync = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const supported = Boolean(document.documentElement?.requestFullscreen);
  const toggle = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  };
  return { active, supported, toggle };
}

function Option({ label, children }) {
  return (
    <Box sx={{ display: 'grid', gap: 0.75 }}>
      <Typography component="span" sx={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-secondary)' }}>
        {label}
      </Typography>
      {children}
    </Box>
  );
}

function Choice({ label, value, options, onChange }) {
  return (
    <Option label={label}>
      <ToggleButtonGroup
        exclusive
        size="small"
        fullWidth
        value={value}
        onChange={(_event, next) => {
          if (next) onChange(next);
        }}
        aria-label={label}
        className="pos-prefs__choice"
      >
        {options.map((option) => (
          <ToggleButton key={option.value} value={option.value}>{option.label}</ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Option>
  );
}

/** Preferências visuais do PDV. Valem só neste aparelho. */
export function PosPreferencesMenu({ prefs, onChange, onReset }) {
  const [anchor, setAnchor] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readSidebarCollapsed);
  const fullscreen = useFullscreen();

  const open = (event) => {
    setSidebarCollapsed(readSidebarCollapsed());
    setAnchor(event.currentTarget);
  };

  const changeSidebar = (collapsed) => {
    setSidebarCollapsed(collapsed);
    requestSidebarCollapsed(collapsed);
  };

  return (
    <>
      <Tooltip title="Preferências da tela">
        <IconButton aria-label="Preferências da tela" onClick={open} className="atendimento-topbar__icon">
          <TuneIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{
          role: 'dialog',
          'aria-label': 'Preferências da tela',
          sx: { mt: 1, width: 'min(340px, calc(100vw - 24px))', borderRadius: '14px', p: 2, display: 'grid', gap: 1.75 },
        }}
      >
        <Box>
          <Typography sx={{ fontWeight: 800 }}>Preferências da tela</Typography>
          <Typography variant="body2" color="text.secondary">Valem só neste aparelho.</Typography>
        </Box>
        <Choice
          label="Densidade"
          value={prefs.density}
          onChange={(density) => onChange({ density })}
          options={[
            { value: 'compact', label: 'Compacta' },
            { value: 'standard', label: 'Padrão' },
            { value: 'comfortable', label: 'Confortável' },
          ]}
        />
        <Choice
          label="Produtos"
          value={prefs.productView}
          onChange={(productView) => onChange({ productView })}
          options={[
            { value: 'cards', label: 'Cards' },
            { value: 'list', label: 'Lista' },
          ]}
        />
        <Choice
          label="Categorias"
          value={prefs.categoryView}
          onChange={(categoryView) => onChange({ categoryView })}
          options={[
            { value: 'chips', label: 'Chips PDV' },
            { value: 'cards', label: 'Cards' },
          ]}
        />
        <Option label={`Largura do pedido · ${prefs.cartWidth}px`}>
          <Slider
            size="small"
            min={CART_WIDTH.min}
            max={CART_WIDTH.max}
            step={10}
            value={prefs.cartWidth}
            onChange={(_event, value) => onChange({ cartWidth: value })}
            aria-label="Largura do pedido"
            sx={{ mx: 1, width: 'auto' }}
          />
        </Option>
        <Box sx={{ display: 'grid' }}>
          <FormControlLabel
            control={<Switch checked={prefs.showImages} onChange={(event) => onChange({ showImages: event.target.checked })} />}
            label="Mostrar fotos dos produtos"
          />
          <FormControlLabel
            control={<Switch checked={sidebarCollapsed} onChange={(event) => changeSidebar(event.target.checked)} />}
            label="Menu lateral recolhido"
          />
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {fullscreen.supported ? (
            <Button
              variant="outlined"
              size="small"
              startIcon={fullscreen.active ? <FullscreenExitIcon /> : <FullscreenIcon />}
              onClick={fullscreen.toggle}
              sx={{ textTransform: 'none', fontWeight: 700 }}
            >
              {fullscreen.active ? 'Sair da tela cheia' : 'Tela cheia'}
            </Button>
          ) : null}
          <Button
            size="small"
            startIcon={<RestartAltIcon />}
            onClick={() => {
              onReset();
              changeSidebar(false);
            }}
            sx={{ textTransform: 'none', fontWeight: 700 }}
          >
            Restaurar padrão
          </Button>
        </Box>
      </Popover>
    </>
  );
}
