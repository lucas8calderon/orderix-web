import { Alert } from '@mui/material';
import { KEETA_TEST_NOTICE } from '../../../services/keetaConnect';

export function KeetaTestNotice() {
  return (
    <Alert severity="warning" sx={{ mb: 2 }}>
      {KEETA_TEST_NOTICE}
    </Alert>
  );
}

export function KeetaMark() {
  return (
    <span
      aria-hidden="true"
      style={{
        minWidth: 36,
        height: 36,
        padding: '0 8px',
        borderRadius: 8,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#F5C518',
        color: '#1A1A1A',
        fontWeight: 800,
        fontSize: 12,
        letterSpacing: '-0.03em',
        flex: '0 0 auto',
      }}
    >
      Keeta
    </span>
  );
}
