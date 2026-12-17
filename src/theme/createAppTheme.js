import { createTheme } from '@mui/material/styles';

const fontFamily = '"Inter", sans-serif';

export function createAppTheme(mode = 'light') {
  const isDark = mode === 'dark';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: '#2563EB',
        light: isDark ? '#60A5FA' : '#3B82F6',
        dark: '#1D4ED8',
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: isDark ? '#93C5FD' : '#0B1220',
        contrastText: isDark ? '#0B1220' : '#FFFFFF',
      },
      background: {
        default: isDark ? '#0B1220' : '#F8FAFC',
        paper: isDark ? '#121A2B' : '#FFFFFF',
      },
      text: {
        primary: isDark ? '#F8FAFC' : '#0F172A',
        secondary: isDark ? '#94A3B8' : '#64748B',
        disabled: isDark ? '#64748B' : '#8B93A7',
      },
      divider: isDark ? '#2A3548' : '#E2E8F0',
      success: { main: isDark ? '#10B981' : '#15803D' },
      warning: { main: isDark ? '#FBBF24' : '#A16207' },
      error: { main: isDark ? '#F87171' : '#B91C1C' },
      info: { main: isDark ? '#60A5FA' : '#2563EB' },
      action: {
        hover: isDark ? 'rgba(37, 99, 235, 0.16)' : 'rgba(37, 99, 235, 0.08)',
        selected: isDark ? 'rgba(37, 99, 235, 0.22)' : 'rgba(37, 99, 235, 0.12)',
        disabled: isDark ? 'rgba(255, 255, 255, 0.3)' : 'rgba(0, 0, 0, 0.26)',
        disabledBackground: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.12)',
      },
    },
    typography: {
      fontFamily,
      fontWeightRegular: 400,
      fontWeightMedium: 600,
      fontWeightBold: 700,
      h1: { fontWeight: 700, letterSpacing: '-0.02em' },
      h2: { fontWeight: 600, letterSpacing: '-0.01em' },
      h3: { fontWeight: 600 },
      h4: { fontWeight: 600 },
      h5: { fontWeight: 600 },
      h6: { fontWeight: 600 },
      button: {
        fontWeight: 600,
        letterSpacing: '0',
        textTransform: 'none',
      },
    },
    shape: {
      borderRadius: 8,
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: 'var(--color-bg)',
            color: 'var(--color-text-primary)',
            fontFamily,
          },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            borderRadius: 8,
            textTransform: 'none',
            fontWeight: 600,
            boxShadow: 'none',
            '&:hover': {
              boxShadow: 'none',
            },
          },
          outlinedPrimary: { color: 'var(--color-info)', borderColor: 'var(--color-info)' },
          textPrimary: { color: 'var(--color-info)' },
          containedPrimary: {
            boxShadow: '0 1px 2px rgba(37, 99, 235, 0.18)',
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            backgroundColor: 'var(--color-surface)',
            color: 'var(--color-text-primary)',
            borderRadius: 8,
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            backgroundColor: 'var(--color-surface)',
            color: 'var(--color-text-primary)',
            backgroundImage: 'none',
            borderRadius: 8,
            border: '1px solid var(--color-border)',
            boxShadow: 'var(--color-shadow)',
          },
        },
      },
      MuiAppBar: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            boxShadow: 'none',
            backdropFilter: 'blur(12px)',
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundColor: 'var(--color-sidebar)',
            color: 'var(--color-sidebar-text)',
            borderColor: 'transparent',
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            maxWidth: '100%',
            backgroundColor: 'var(--color-surface-elevated)',
            color: 'var(--color-text-primary)',
            backgroundImage: 'none',
            borderRadius: 8,
            opacity: 1,
          },
        },
      },
      MuiDialogTitle: {
        styleOverrides: {
          root: {
            color: 'var(--color-text-primary)',
            fontWeight: 600,
          },
        },
      },
      MuiDialogContentText: {
        styleOverrides: {
          root: {
            color: 'var(--color-text-secondary)',
          },
        },
      },
      MuiPopover: {
        styleOverrides: {
          paper: {
            backgroundColor: 'var(--color-surface-elevated)',
            color: 'var(--color-text-primary)',
            backgroundImage: 'none',
            border: '1px solid var(--color-border)',
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            backgroundColor: 'var(--color-surface-elevated)',
            color: 'var(--color-text-primary)',
            backgroundImage: 'none',
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            backgroundColor: isDark ? '#152033' : '#0B1220',
            color: '#F8FAFC',
            fontFamily,
          },
        },
      },
      MuiTableContainer: { styleOverrides: { root: { maxWidth: '100%', overflowX: 'auto' } } },
      MuiTablePagination: { defaultProps: { labelRowsPerPage: 'Itens por página:', labelDisplayedRows: ({ from, to, count }) => from + '–' + to + ' de ' + count, getItemAriaLabel: type => ({ first: 'Primeira página', last: 'Última página', next: 'Próxima página', previous: 'Página anterior' }[type]) } },
      MuiTableCell: {
        styleOverrides: {
          root: {
            borderColor: 'var(--color-border)',
            color: 'var(--color-text-primary)',
            padding: '14px 16px',
            fontSize: 14,
            fontVariantNumeric: 'tabular-nums',
          },
          head: {
            backgroundColor: 'var(--color-table-header)',
            color: 'var(--color-text-secondary)',
            fontWeight: 600,
            fontSize: 12,
            letterSpacing: '0.02em',
          },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            '&:hover': {
              backgroundColor: 'var(--color-table-hover)',
            },
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: 'var(--color-border)',
            },
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: 'var(--color-primary)',
            },
          },
          input: {
            color: 'var(--color-text-primary)',
            '&::placeholder': {
              color: 'var(--color-text-muted)',
              opacity: 1,
            },
          },
        },
      },
      MuiFilledInput: {
        styleOverrides: {
          root: {
            backgroundColor: 'var(--color-surface-muted)',
            '&:hover': {
              backgroundColor: 'var(--color-surface-elevated)',
            },
            '&.Mui-focused': {
              backgroundColor: 'var(--color-surface-elevated)',
            },
          },
          input: {
            color: 'var(--color-text-primary)',
          },
        },
      },
      MuiInputLabel: {
        styleOverrides: {
          root: {
            color: 'var(--color-text-secondary)',
          },
        },
      },
      MuiSelect: {
        styleOverrides: {
          icon: {
            color: 'var(--color-text-secondary)',
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          outlined: {
            borderColor: 'var(--color-border)',
            color: 'var(--color-text-primary)',
          },
        },
      },
      MuiFormControlLabel: {
        styleOverrides: {
          label: {
            color: 'var(--color-text-primary)',
          },
        },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            color: 'var(--color-text-primary)',
            borderColor: 'var(--color-border)',
            '&.Mui-selected': {
              backgroundColor: 'var(--color-primary)',
              color: 'var(--color-on-primary)',
              '&:hover': {
                backgroundColor: 'var(--color-primary-dark)',
              },
            },
          },
        },
      },
      MuiDivider: {
        styleOverrides: {
          root: {
            borderColor: 'var(--color-border)',
          },
        },
      },
      MuiListItemIcon: {
        styleOverrides: {
          root: {
            color: 'var(--color-text-secondary)',
          },
        },
      },
      MuiListItemText: {
        styleOverrides: {
          primary: {
            color: 'inherit',
          },
        },
      },
      MuiContainer: {
        styleOverrides: {
          root: {
            paddingLeft: 16,
            paddingRight: 16,
            '@media (min-width:600px)': {
              paddingLeft: 24,
              paddingRight: 24,
            },
          },
        },
      },
      MuiSwitch: {
        defaultProps: {
          color: 'primary',
        },
        styleOverrides: {
          // index.css limita input a max-width: 100%; no Switch isso encolhe a área clicável (300% da base)
          // e, com o seletor desligado, ela fica fora dele: o clique para ligar não chega ao input.
          input: {
            maxWidth: 'none',
          },
          switchBase: {
            '&.Mui-checked': {
              color: 'var(--color-primary)',
            },
            '&.Mui-checked + .MuiSwitch-track': {
              backgroundColor: 'var(--color-primary)',
            },
          },
        },
      },
      MuiIconButton: {
        defaultProps: { size: 'medium' },
        styleOverrides: {
          root: {
            '&.Mui-focusVisible': {
              outline: '2px solid var(--color-primary)',
              outlineOffset: 2,
            },
          },
        },
      },
      MuiBackdrop: {
        styleOverrides: {
          root: {
            backgroundColor: 'var(--color-overlay)',
            backdropFilter: 'none',
          },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
          },
        },
      },
    },
  });
}
