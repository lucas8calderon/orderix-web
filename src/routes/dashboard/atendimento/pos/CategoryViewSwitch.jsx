import GridViewIcon from '@mui/icons-material/GridView';
import ViewListIcon from '@mui/icons-material/ViewList';
import { Box, ToggleButton, ToggleButtonGroup } from '@mui/material';

export const CATEGORY_LAYOUT_CARDS = 'cards';
export const CATEGORY_LAYOUT_CHIPS = 'chips';

/** A escolha fica nas preferências do PDV (posPreferences), salva no aparelho. */
export function CategoryViewSwitch({ value, onChange }) {
  return (
    <Box
      sx={{
        flex: '0 0 auto',
        display: 'inline-flex',
        p: 0.25,
        borderRadius: '12px',
        border: '1px solid var(--color-border)',
        backgroundColor: 'var(--color-surface)',
      }}
    >
      <ToggleButtonGroup
        className="pdv-category-layout"
        exclusive
        size="small"
        value={value}
        onChange={(_, next) => {
          if (next) onChange(next);
        }}
        aria-label="Visualização das categorias"
      >
        <ToggleButton value={CATEGORY_LAYOUT_CARDS}>
          <GridViewIcon sx={{ fontSize: 18 }} />
          Cards
        </ToggleButton>
        <ToggleButton value={CATEGORY_LAYOUT_CHIPS}>
          <ViewListIcon sx={{ fontSize: 18 }} />
          Chips PDV
        </ToggleButton>
      </ToggleButtonGroup>
    </Box>
  );
}
