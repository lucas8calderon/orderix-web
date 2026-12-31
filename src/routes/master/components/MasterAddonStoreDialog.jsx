import React, { useEffect, useState } from 'react';
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, MenuItem, Stack, TextField, Typography,
} from '@mui/material';
import { formatCurrency, formatDate } from '../../../services/accessControl';
import { useDialogResponsiveProps } from '../../../commons/hooks/useResponsive';
import {
  getAddonStoreDetail, grantCourtesy, reduceContractPrice, resumeAddon, retryAddonSync, revokeCourtesy, saveStoreRule, suspendAddon,
} from '../service/addonAdminService';
import { SUMMARY_LABELS, eventLabel, moneyInput, parseMoney } from './addonAdmin';

const DATE = { type: 'date', size: 'small', InputLabelProps: { shrink: true } };

function Section({ title, children }) {
  return (
    <Stack spacing={1.5} component="section">
      <Typography component="h3" variant="subtitle1" fontWeight={700}>{title}</Typography>
      {children}
    </Stack>
  );
}

function paymentState(item) {
  if (item.reversedAt) return ` · devolvido em ${formatDate(item.reversedAt)}`;
  return item.paidAt ? ` · pago em ${formatDate(item.paidAt)}` : ' · em aberto';
}

/** Tudo de uma loja: situação, regra própria, cortesia, suspensão, cobranças e histórico. */
export function MasterAddonStoreDialog({ store, onClose, run, busy, error, notice }) {
  const dialogProps = useDialogResponsiveProps();
  const [detail, setDetail] = useState(null);
  const [detailError, setDetailError] = useState(false);
  const [rule, setRule] = useState({});
  const [courtesy, setCourtesy] = useState({ endsOn: '', reason: '' });
  const [reason, setReason] = useState('');
  const [price, setPrice] = useState('');
  const [invalid, setInvalid] = useState('');

  useEffect(() => {
    let active = true;
    setRule({
      enforced: store.ruleEnforced == null ? '' : String(store.ruleEnforced),
      enforcedFrom: store.ruleEnforcedFrom || '',
      releasedUntil: store.releasedUntil || '',
      customPrice: moneyInput(store.customPrice),
    });
    setDetailError(false);
    getAddonStoreDetail(store.storeId)
      .then((data) => { if (active) setDetail(data); })
      .catch(() => { if (active) setDetailError(true); });
    return () => { active = false; };
  }, [store]);

  const field = (setter, key) => (event) => setter((current) => ({ ...current, [key]: event.target.value }));
  const contracted = Boolean(store.status) && !['EXPIRED', 'CANCELLED'].includes(store.status);

  function saveRule() {
    const customPrice = parseMoney(rule.customPrice);
    if (Number.isNaN(customPrice)) {
      setInvalid('Informe o preço próprio como 14,90 ou deixe em branco.');
      return;
    }
    setInvalid('');
    run(() => saveStoreRule(store.storeId, {
      enforced: rule.enforced === '' ? null : rule.enforced === 'true',
      enforcedFrom: rule.enforcedFrom || null,
      releasedUntil: rule.releasedUntil || null,
      customPrice,
    }), 'Regra da loja salva.');
  }

  function savePrice() {
    const value = parseMoney(price);
    if (value == null || Number.isNaN(value)) {
      setInvalid('Informe o novo preço do contrato, como 14,90.');
      return;
    }
    setInvalid('');
    run(() => reduceContractPrice(store.storeId, value), 'Preço do contrato reduzido.');
  }

  return (
    <Dialog open onClose={busy ? undefined : onClose} maxWidth="md" fullWidth {...dialogProps} aria-labelledby="addon-store-title">
      <DialogTitle id="addon-store-title">{store.storeName}</DialogTitle>
      <DialogContent>
        <Stack spacing={3} divider={<Divider flexItem />}>
          <Stack spacing={0.5}>
            <Typography>
              {SUMMARY_LABELS[store.summary]}
              {contracted ? ` · ${formatCurrency(store.monthlyPrice)}/mês · ${store.statusLabel}` : ''}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {store.allowed ? 'Recursos liberados' : 'Recursos bloqueados'}
              {store.enforced ? ', loja sujeita ao módulo.' : ', loja ainda não sujeita ao módulo.'}
            </Typography>
            {invalid || error ? <Alert severity="error" role="alert">{invalid || error}</Alert> : null}
            {notice && !invalid && !error ? <Alert severity="success">{notice}</Alert> : null}
            {store.syncStatus === 'FAILED' ? (
              <Alert
                severity="warning"
                action={(
                  <Button
                    color="inherit"
                    size="small"
                    disabled={busy}
                    onClick={() => run(() => retryAddonSync(store.storeId), 'Nova tentativa registrada.')}
                  >
                    Tentar de novo
                  </Button>
                )}
              >
                O valor do cartão não foi atualizado no Mercado Pago. {store.syncError}
              </Alert>
            ) : null}
          </Stack>

          <Section title="Regra desta loja">
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} useFlexGap flexWrap="wrap">
              <TextField
                select
                size="small"
                label="Exigir o módulo"
                value={rule.enforced ?? ''}
                onChange={field(setRule, 'enforced')}
                sx={{ minWidth: 200 }}
                SelectProps={{ displayEmpty: true }}
                InputLabelProps={{ shrink: true }}
              >
                <MenuItem value="">Seguir a regra geral</MenuItem>
                <MenuItem value="true">Exigir</MenuItem>
                <MenuItem value="false">Não exigir</MenuItem>
              </TextField>
              <TextField {...DATE} label="Exigir a partir de" value={rule.enforcedFrom ?? ''} onChange={field(setRule, 'enforcedFrom')} />
              <TextField {...DATE} label="Liberada até" value={rule.releasedUntil ?? ''} onChange={field(setRule, 'releasedUntil')} />
              <TextField
                size="small"
                label="Preço próprio (R$)"
                value={rule.customPrice ?? ''}
                onChange={field(setRule, 'customPrice')}
                inputProps={{ inputMode: 'decimal' }}
                helperText="Vale para novas contratações"
                sx={{ width: { sm: 220 } }}
              />
            </Stack>
            <Button variant="contained" disabled={busy} onClick={saveRule} sx={{ alignSelf: 'flex-start' }}>Salvar regra</Button>
          </Section>

          <Section title="Cortesia">
            {store.courtesy ? (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
                <Typography variant="body2">
                  Ativa {store.courtesyEndsOn ? `até ${formatDate(store.courtesyEndsOn)}` : 'sem data para terminar'}.
                </Typography>
                <Button color="error" disabled={busy} onClick={() => run(() => revokeCourtesy(store.storeId), 'Cortesia encerrada.')}>
                  Encerrar cortesia
                </Button>
              </Stack>
            ) : (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'flex-start' }}>
                <TextField
                  {...DATE}
                  label="Termina em"
                  value={courtesy.endsOn}
                  onChange={field(setCourtesy, 'endsOn')}
                  helperText="Em branco, sem fim"
                />
                <TextField size="small" label="Motivo da cortesia" value={courtesy.reason} onChange={field(setCourtesy, 'reason')} sx={{ flex: 1 }} />
                <Button
                  variant="outlined"
                  disabled={busy || !courtesy.reason.trim()}
                  onClick={() => run(
                    () => grantCourtesy(store.storeId, { endsOn: courtesy.endsOn || null, reason: courtesy.reason.trim() }),
                    'Cortesia concedida.',
                  )}
                >
                  Conceder
                </Button>
              </Stack>
            )}
          </Section>

          {contracted ? (
            <Section title="Contrato">
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'flex-start' }}>
                <TextField
                  size="small"
                  label="Novo preço (R$)"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                  inputProps={{ inputMode: 'decimal' }}
                  helperText="Só redução, a partir da próxima cobrança"
                />
                <Button variant="outlined" disabled={busy || !price.trim()} onClick={savePrice}>Reduzir preço</Button>
              </Stack>
              {store.status === 'SUSPENDED' ? (
                <Button
                  variant="outlined"
                  disabled={busy}
                  sx={{ alignSelf: 'flex-start' }}
                  onClick={() => run(() => resumeAddon(store.storeId), 'Módulo retomado.')}
                >
                  Retomar módulo
                </Button>
              ) : (
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                  <TextField
                    size="small"
                    label="Motivo da suspensão"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    sx={{ flex: 1 }}
                  />
                  <Button
                    color="error"
                    variant="outlined"
                    disabled={busy || !reason.trim()}
                    onClick={() => run(
                      () => suspendAddon(store.storeId, reason.trim()),
                      'Módulo suspenso. A assinatura principal continua igual.',
                    )}
                  >
                    Suspender módulo
                  </Button>
                </Stack>
              )}
            </Section>
          ) : null}

          <Section title="Cobranças do módulo">
            {detailError ? (
              <Typography variant="body2" color="error">Não foi possível carregar as cobranças e o histórico.</Typography>
            ) : null}
            {detail && !detail.payments.length ? <Typography variant="body2" color="text.secondary">Nenhuma cobrança.</Typography> : null}
            {(detail?.payments || []).map((item, index) => (
              <Stack key={`${item.periodStart}-${index}`} direction="row" justifyContent="space-between" spacing={2}>
                <Typography variant="body2">
                  {item.description} · {formatDate(item.periodStart)} a {formatDate(item.periodEnd)}{paymentState(item)}
                </Typography>
                <Typography variant="body2" fontWeight={650} noWrap>{formatCurrency(item.amount)}</Typography>
              </Stack>
            ))}
          </Section>

          <Section title="Histórico">
            {detail && !detail.events.length ? <Typography variant="body2" color="text.secondary">Nenhum registro.</Typography> : null}
            {(detail?.events || []).map((event) => (
              <Stack key={event.id}>
                <Typography variant="body2" fontWeight={650}>
                  {eventLabel(event.type)}{event.amount != null ? ` · ${formatCurrency(event.amount)}` : ''}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {formatDate(event.createdAt)}
                  {event.actorUserId ? ` · usuário ${event.actorUserId}` : ' · automático'}
                  {event.detail ? ` · ${event.detail}` : ''}
                </Typography>
              </Stack>
            ))}
          </Section>
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose} disabled={busy}>Fechar</Button></DialogActions>
    </Dialog>
  );
}
