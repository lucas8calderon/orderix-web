import { Alert } from '@mui/material';
import { FOOD99_TEST_NOTICE } from '../../../services/food99Connect';

export function Food99TestNotice() {
  return (
    <Alert severity="warning" sx={{ mb: 2 }}>
      {FOOD99_TEST_NOTICE}
    </Alert>
  );
}

export function Food99Mark() {
  return (
    <span
      aria-hidden="true"
      style={{
        width: 36,
        height: 36,
        borderRadius: 8,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#111111',
        color: '#FFE14A',
        fontWeight: 800,
        fontSize: 12,
        letterSpacing: '-0.04em',
        flex: '0 0 auto',
      }}
    >
      99
    </span>
  );
}
