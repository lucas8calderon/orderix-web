import React, { useEffect, useState } from 'react';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { parseApiDateTime, formatApiTime } from '../../../services/apiDateTime';
import { answerIfoodDispute, connectErrorMessage } from '../../../services/ifoodConnect';

// Plataforma de negociação do iFood: o cliente pede cancelamento, reembolso ou mais prazo e a loja
// responde antes do prazo. Sem resposta, o iFood aplica a ação automática (timeoutLabel).

function minutesLeft(expiresAt, now) {
  const date = parseApiDateTime(expiresAt);
  if (!date) return null;
  return Math.ceil((date.getTime() - now) / 60000);
}

function brl(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '';
  return number.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function useNow(active) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

function ReasonSelect({ label, reasons, value, onChange }) {
  return (
    <TextField select size="small" label={label} value={value} onChange={(event) => onChange(event.target.value)} fullWidth>
      {reasons.map((reason) => (
        <MenuItem key={reason.code} value={reason.code}>{reason.label || reason.code}</MenuItem>
      ))}
    </TextField>
  );
}

export function IfoodDisputeBox({ dispute, onAnswered }) {
  const pending = dispute?.status === 'PENDING';
  const now = useNow(pending);
  const [choice, setChoice] = useState('');
  const [reason, setReason] = useState('');
  const [minutes, setMinutes] = useState('');
  const [amount, setAmount] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  if (!dispute) return null;

  if (dispute.status === 'SETTLED') {
    return (
      <Alert severity="info" sx={{ mt: 1.5 }}>
        <AlertTitle>{dispute.actionLabel}</AlertTitle>
        {dispute.settlementLabel || 'Negociação encerrada.'}
      </Alert>
    );
  }
  if (dispute.status === 'ANSWERED') {
    return (
      <Alert severity="info" sx={{ mt: 1.5 }}>
        <AlertTitle>{dispute.actionLabel}</AlertTitle>
        Resposta enviada ao iFood. Aguardando o resultado da negociação.
      </Alert>
    );
  }

  const left = minutesLeft(dispute.expiresAt, now);
  const expired = left !== null && left <= 0;
  const alternatives = Array.isArray(dispute.alternatives) ? dispute.alternatives : [];
  const alternative = alternatives.find((option) => `ALT:${option.type}` === choice);
  const acceptReasons = Array.isArray(dispute.acceptReasons) ? dispute.acceptReasons : [];
  const rejectReasons = Array.isArray(dispute.rejectReasons) ? dispute.rejectReasons : [];

  const pick = (next) => {
    setChoice(next);
    setReason('');
    setMinutes('');
    setAmount('');
    setError('');
  };

  const amountNumber = Number(String(amount).replace(',', '.'));
  const ready = (() => {
    if (choice === 'ACCEPT') return acceptReasons.length === 0 || Boolean(reason);
    if (choice === 'REJECT') return Boolean(reason);
    if (!alternative) return false;
    if (alternative.type === 'ADDITIONAL_TIME') {
      return Boolean(minutes) && (alternative.allowedReasons.length === 0 || Boolean(reason));
    }
    const max = Number(alternative.maxAmount);
    return amountNumber > 0 && (!Number.isFinite(max) || amountNumber <= max);
  })();

  const submit = async () => {
    if (!ready || sending) return;
    let body;
    if (choice === 'ACCEPT') body = { answer: 'ACCEPT', reason };
    else if (choice === 'REJECT') body = { answer: 'REJECT', reason };
    else if (alternative.type === 'ADDITIONAL_TIME') {
      body = { answer: 'ALTERNATIVE', alternativeType: 'ADDITIONAL_TIME', additionalMinutes: Number(minutes), reason };
    } else {
      body = { answer: 'ALTERNATIVE', alternativeType: alternative.type, amount: amountNumber };
    }
    setSending(true);
    setError('');
    try {
      await answerIfoodDispute(dispute.id, body);
      if (onAnswered) onAnswered();
    } catch (failure) {
      setError(connectErrorMessage(failure, 'Não foi possível enviar a resposta ao iFood.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <Alert severity="warning" sx={{ mt: 1.5 }} role="region" aria-label="Negociação do iFood">
      <AlertTitle>{dispute.actionLabel}</AlertTitle>
      {dispute.message ? <Typography variant="body2">“{dispute.message}”</Typography> : null}
      {Array.isArray(dispute.items) && dispute.items.length > 0 ? (
        <Typography variant="body2">Itens: {dispute.items.join(', ')}</Typography>
      ) : null}
      {dispute.evidences > 0 ? (
        <Typography variant="body2">
          O cliente enviou {dispute.evidences} {dispute.evidences === 1 ? 'foto' : 'fotos'}. Veja no Gestor de Pedidos do iFood.
        </Typography>
      ) : null}
      <Typography variant="body2" sx={{ fontWeight: 700, mt: 0.5 }}>
        {expired
          ? 'Prazo esgotado. O iFood aplica a ação automática.'
          : `Responda até ${formatApiTime(dispute.expiresAt)}${left !== null ? ` (faltam ${left} min)` : ''}.`}
      </Typography>
      <Typography variant="caption" display="block">{dispute.timeoutLabel}</Typography>

      {expired ? null : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button size="small" variant={choice === 'ACCEPT' ? 'contained' : 'outlined'} onClick={() => pick('ACCEPT')}>
              Aceitar
            </Button>
            <Button size="small" variant={choice === 'REJECT' ? 'contained' : 'outlined'} onClick={() => pick('REJECT')}>
              Recusar
            </Button>
            {alternatives.map((option) => (
              <Button
                key={option.type}
                size="small"
                variant={choice === `ALT:${option.type}` ? 'contained' : 'outlined'}
                onClick={() => pick(`ALT:${option.type}`)}
              >
                {option.label}
              </Button>
            ))}
          </Box>

          {choice === 'ACCEPT' && acceptReasons.length > 0 ? (
            <ReasonSelect label="Motivo" reasons={acceptReasons} value={reason} onChange={setReason} />
          ) : null}
          {choice === 'REJECT' ? (
            <ReasonSelect label="Motivo da recusa" reasons={rejectReasons} value={reason} onChange={setReason} />
          ) : null}
          {alternative && alternative.type === 'ADDITIONAL_TIME' ? (
            <>
              <TextField select size="small" label="Tempo a mais" value={minutes} onChange={(event) => setMinutes(event.target.value)} fullWidth>
                {alternative.allowedMinutes.map((value) => (
                  <MenuItem key={value} value={String(value)}>{value} min</MenuItem>
                ))}
              </TextField>
              {alternative.allowedReasons.length > 0 ? (
                <ReasonSelect label="Motivo do atraso" reasons={alternative.allowedReasons} value={reason} onChange={setReason} />
              ) : null}
            </>
          ) : null}
          {alternative && alternative.type !== 'ADDITIONAL_TIME' ? (
            <TextField
              size="small"
              label="Valor"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              helperText={alternative.maxAmount != null ? `Até ${brl(alternative.maxAmount)}` : ''}
              inputProps={{ inputMode: 'decimal' }}
              fullWidth
            />
          ) : null}
          {choice === 'ACCEPT' && dispute.action !== 'PROPOSED_ADDITIONAL_TIME' ? (
            <Typography variant="caption">Ao aceitar, o iFood cancela ou reembolsa o pedido conforme o pedido do cliente.</Typography>
          ) : null}
          {error ? <Typography variant="body2" color="error">{error}</Typography> : null}
          {choice ? (
            <Box>
              <Button size="small" variant="contained" color="warning" disabled={!ready || sending} onClick={submit}>
                {sending ? 'Enviando...' : 'Enviar resposta'}
              </Button>
            </Box>
          ) : null}
        </Box>
      )}
    </Alert>
  );
}
