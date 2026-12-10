import React, { useState } from 'react';
import { Alert, Box, Button, Link, TextField, Typography } from '@mui/material';
import { formatApiDateTime, formatApiTime } from '../../../services/apiDateTime';
import {
  completeIfoodAuthorization,
  connectErrorMessage,
  removeIfoodAuthorization,
  startIfoodAuthorization,
} from '../../../services/ifoodConnect';

// Autorização por loja (app distribuído do iFood): a loja digita o código de vínculo no Portal do
// Parceiro, autoriza a Weper e cola aqui o código de autorização. O token fica só no servidor.

export function IfoodStoreAuthorization({ connection, onChange }) {
  const [pending, setPending] = useState(() => (connection?.pendingUserCode
    ? {
      userCode: connection.pendingUserCode,
      verificationUrl: connection.pendingVerificationUrl,
      expiresAt: connection.pendingExpiresAt,
    }
    : null));
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);

  if (!connection?.storeAuthorizationAvailable) return null;

  const run = async (task) => {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (failure) {
      setError(connectErrorMessage(failure, 'Não foi possível falar com o iFood agora.'));
    } finally {
      setBusy(false);
    }
  };

  if (connection.authMode === 'STORE' && connection.authorizedAt) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Alert severity="success">
          Weper autorizada no iFood em {formatApiDateTime(connection.authorizedAt)}
          {connection.merchantName ? ` para ${connection.merchantName}` : ''}.
        </Alert>
        {error ? <Alert severity="error">{error}</Alert> : null}
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
          {confirmRemove ? (
            <>
              <Typography variant="body2">A loja para de receber pedidos do iFood na Weper.</Typography>
              <Button
                color="warning"
                variant="contained"
                disabled={busy}
                onClick={() => run(async () => {
                  const next = await removeIfoodAuthorization();
                  setConfirmRemove(false);
                  if (onChange) onChange(next);
                })}
                sx={{ textTransform: 'none' }}
              >
                Confirmar remoção
              </Button>
              <Button onClick={() => setConfirmRemove(false)} disabled={busy} sx={{ textTransform: 'none' }}>Voltar</Button>
            </>
          ) : (
            <Button variant="outlined" color="warning" onClick={() => setConfirmRemove(true)} sx={{ textTransform: 'none' }}>
              Remover autorização
            </Button>
          )}
        </Box>
        <Typography variant="caption" color="text.secondary">
          Para revogar de vez, remova a Weper também em Aplicativos no Portal do Parceiro iFood.
        </Typography>
      </Box>
    );
  }

  const portalUrl = pending?.verificationUrlComplete || pending?.verificationUrl || 'https://portal.ifood.com.br/apps/code';

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }} role="region" aria-label="Autorizar a Weper no iFood">
      <Typography sx={{ fontWeight: 700 }}>Autorizar a Weper no iFood</Typography>
      <Typography variant="body2" color="text.secondary">
        1. Gere o código de vínculo. 2. No Portal do Parceiro iFood, digite o código e autorize a Weper.
        3. Cole aqui o código de autorização que o Portal mostrar.
      </Typography>
      {pending ? (
        <Box sx={{ p: 1.5, border: '1px dashed', borderColor: 'divider', borderRadius: 1 }}>
          <Typography variant="caption" color="text.secondary">Código de vínculo</Typography>
          <Typography sx={{ fontWeight: 800, fontSize: 24, letterSpacing: 2 }}>{pending.userCode}</Typography>
          <Typography variant="body2">
            Vale até {formatApiTime(pending.expiresAt)}.{' '}
            <Link href={portalUrl} target="_blank" rel="noopener noreferrer">Abrir o Portal do Parceiro</Link>
          </Typography>
        </Box>
      ) : null}
      <Box>
        <Button
          variant={pending ? 'outlined' : 'contained'}
          disabled={busy}
          onClick={() => run(async () => setPending(await startIfoodAuthorization()))}
          sx={{ textTransform: 'none' }}
        >
          {pending ? 'Gerar outro código' : 'Gerar código de vínculo'}
        </Button>
      </Box>
      {pending ? (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <TextField
            size="small"
            label="Código de autorização"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            autoComplete="off"
            sx={{ minWidth: 260 }}
          />
          <Button
            variant="contained"
            disabled={busy || !code.trim()}
            onClick={() => run(async () => {
              const next = await completeIfoodAuthorization(code);
              setCode('');
              setPending(null);
              if (onChange) onChange(next);
            })}
            sx={{ textTransform: 'none' }}
          >
            Concluir autorização
          </Button>
        </Box>
      ) : null}
      {error ? <Alert severity="error">{error}</Alert> : null}
    </Box>
  );
}
