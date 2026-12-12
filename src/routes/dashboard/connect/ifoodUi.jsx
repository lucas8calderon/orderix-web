import { Alert } from '@mui/material';
import { TEST_ENVIRONMENT_NOTICE } from '../../../services/ifoodConnect';

export function IfoodTestNotice() {
  return (
    <Alert severity="warning" sx={{ mb: 2 }}>
      {TEST_ENVIRONMENT_NOTICE}
    </Alert>
  );
}

export function IfoodMark() {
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
        backgroundColor: '#EA1D2C',
        color: '#fff',
        fontWeight: 800,
        fontSize: 13,
        letterSpacing: '-0.04em',
        flex: '0 0 auto',
      }}
    >
      iF
    </span>
  );
}
