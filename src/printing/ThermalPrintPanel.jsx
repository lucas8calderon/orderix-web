import React, { useState } from 'react';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import { Alert, Box, Button, MenuItem, TextField, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { isDesktop } from '../desktop/desktopBridge';
import { getDeliverySettings, readDeliveryEstimateRange } from '../services/deliveryService';
import {
  diagnosticReport,
  isDeliveryReceiptAccount,
  loadDeliveryReceiptOptions,
  openThermalPrint,
  readThermalPaper,
  QR_MODE,
  RECEIPT_COPY,
  TEST_ACCOUNT,
  THERMAL_PAPER_58,
  thermalEnabled,
  writeThermalPaper,
} from './thermalPrint';
import { copyText } from '../commons/clipboard';

function receiptEstimateOptions() {
  return getDeliverySettings()
    .then((response) => {
      const range = readDeliveryEstimateRange(response?.data);
      if (!range || range.min > range.max) return {};
      return { estimateMin: range.min, estimateMax: range.max };
    })
    .catch(() => ({}));
}

const RESULTS = [
  'Ainda não testei',
  'Imprimiu corretamente',
  'Imprimiu, mas o layout ficou incorreto',
  'Não conseguiu imprimir',
  'Cancelei a impressão',
];

export function ThermalPrintPanel({ account, placeLabel = '' }) {
  const [attempt, setAttempt] = useState(null);
  const [result, setResult] = useState('Ainda não testei');
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('');
  const [tone, setTone] = useState('info');
  const [report, setReport] = useState('');
  const [busy, setBusy] = useState(false);
  const [paper, setPaper] = useState(readThermalPaper);
  // O QR do entregador já saiu nesta tela: aí faz sentido oferecer um QR novo (o antigo deixa de valer).
  const [runQrPrinted, setRunQrPrinted] = useState(false);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  if (!thermalEnabled()) return null;
  const finishPrint = (target, extra = {}) => {
    try {
      const printed = openThermalPrint(target, { test: !account, placeLabel: account ? placeLabel : '', paper, ...extra });
      setAttempt(printed);
      setTone('info');
      if (printed?.state === 'desktop_queued') {
        setMessage('Comanda enviada para a impressora pela Weper Desktop. Confira o papel; o histórico fica em Configurações → Weper Desktop.');
        printed.job.then((result) => {
          if (result && result.accepted === false) {
            setTone('error');
            setMessage('A Weper Desktop não aceitou a impressão. Tente de novo.');
          }
        }).catch((error) => {
          setAttempt({ state: 'error', time: new Date().toISOString() });
          setTone('error');
          setMessage(error?.message || 'Não foi possível enviar para a impressora.');
        });
        return;
      }
      setMessage('A janela de impressão foi aberta. Isso não confirma que o papel saiu. Se você cancelar essa janela, nada é impresso: escolha "Cancelei a impressão".');
    } catch (error) {
      setAttempt({ state: 'error', time: new Date().toISOString() });
      setTone('error');
      setMessage(error.message);
    }
  };
  const delivery = Boolean(account) && isDeliveryReceiptAccount(account);
  const print = (copy = RECEIPT_COPY.COURIER, { regenerate = false } = {}) => {
    if (busy) return;
    setConfirmRegenerate(false);
    setResult('Ainda não testei');
    setReport('');
    const target = account || TEST_ACCOUNT;
    if (delivery && copy === RECEIPT_COPY.KITCHEN) {
      setBusy(true);
      receiptEstimateOptions()
        .then((estimate) => finishPrint(target, { copy, ...estimate }))
        .finally(() => setBusy(false));
      return;
    }
    if (delivery) {
      setBusy(true);
      Promise.all([loadDeliveryReceiptOptions(account, { regenerate }), receiptEstimateOptions()])
        .then(([extra, estimate]) => {
          if (Object.values(extra?.qrModeByOrderId || {}).includes(QR_MODE.DELIVERY_RUN)) setRunQrPrinted(true);
          finishPrint(target, { ...estimate, ...extra, copy });
        })
        .catch((error) => {
          setAttempt({ state: 'error', time: new Date().toISOString() });
          setTone('error');
          setMessage(error.message || 'Não foi possível gerar o QR da rota.');
        })
        .finally(() => setBusy(false));
      return;
    }
    finishPrint(target);
  };
  const copy = async () => {
    const text = diagnosticReport({ result, notes, attempt, paper });
    setReport(text);
    setTone('info');
    if (await copyText(text)) setMessage('Relatório copiado. Envie para o suporte Weper.');
    else setMessage('Selecione e copie o relatório abaixo para enviar ao suporte.');
  };
  const narrow = paper === THERMAL_PAPER_58;
  const choosePaper = (value) => {
    setPaper(writeThermalPaper(value));
    setReport('');
  };
  if (account) {
    return <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1 }}>
      {delivery ? (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 1 }}>
          <Button type="button" variant="outlined" startIcon={<PrintOutlinedIcon />} onClick={() => print(RECEIPT_COPY.KITCHEN)} disabled={busy} sx={{ textTransform: 'none' }}>Imprimir cozinha</Button>
          <Button type="button" variant="outlined" startIcon={<PrintOutlinedIcon />} onClick={() => print(RECEIPT_COPY.COURIER)} disabled={busy} sx={{ textTransform: 'none' }}>Imprimir motoboy</Button>
          {runQrPrinted && !confirmRegenerate && (
            <Button type="button" variant="text" onClick={() => setConfirmRegenerate(true)} disabled={busy} sx={{ textTransform: 'none' }}>Gerar novo QR do entregador</Button>
          )}
        </Box>
      ) : (
        <Button type="button" variant="outlined" startIcon={<PrintOutlinedIcon />} onClick={() => print()} disabled={busy} sx={{ textTransform: 'none' }}>Imprimir</Button>
      )}
      {delivery && confirmRegenerate && (
        <Alert
          severity="warning"
          role="alert"
          action={(
            <Box sx={{ display: 'flex', gap: 0.5 }}>
              <Button type="button" color="inherit" size="small" onClick={() => setConfirmRegenerate(false)} disabled={busy}>Cancelar</Button>
              <Button type="button" color="inherit" size="small" onClick={() => print(RECEIPT_COPY.COURIER, { regenerate: true })} disabled={busy}>Gerar e imprimir</Button>
            </Box>
          )}
        >
          O QR impresso antes deixa de funcionar.
        </Alert>
      )}
      {tone === 'error' && message && <Alert severity="error" role="alert">{message}</Alert>}
    </Box>;
  }
  if (isDesktop()) {
    return <Box sx={{ my: 2, p: 2, maxWidth: 880, border: '1px solid', borderColor: 'divider', borderRadius: 2, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
      <Box>
        <Typography component="h2" variant="h6">Impressão na Weper Desktop</Typography>
        <Typography variant="body2">Impressoras por setor, bobina, vias e impressão automática ficam na seção Weper Desktop.</Typography>
      </Box>
      <Button component={RouterLink} to="/app/configuracoes/desktop" variant="contained" startIcon={<PrintOutlinedIcon />} sx={{ textTransform: 'none' }}>Configurar impressão</Button>
    </Box>;
  }
  return <Box sx={{ my: 2, p: 2, maxWidth: 880, border: '1px solid', borderColor: 'divider', borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
    <Typography component="h2" variant="h6">{narrow ? 'Impressão térmica — 58 mm' : 'Impressão térmica USB — 80 mm'}</Typography>
    <Typography variant="body2">
      {narrow
        ? 'No Windows, conecte a impressora portátil por USB ou Bluetooth. A bobina é de 58 mm. No Chrome ou Edge, selecione essa impressora, papel 58 mm, escala 100%, margens nenhuma e desative cabeçalhos e rodapés.'
        : 'No Windows, instale o driver da KP-IM609 e imprima a página de teste do sistema. No Chrome ou Edge, selecione a impressora, papel 80 mm, escala 100%, margens nenhuma e desative cabeçalhos e rodapés.'}
    </Typography>
    <Typography variant="body2">O teste não usa pedido de cliente. A janela do navegador não confirma a saída no papel. A bobina fica neste computador e vale para a comanda, a cozinha e a rota.</Typography>
    <Typography variant="body2">Não inclua dados de clientes no diagnóstico. A confirmação física é sua, no papel.</Typography>
    <TextField select fullWidth label="Bobina" value={paper} onChange={(event) => choosePaper(event.target.value)} margin="none">
      <MenuItem value="80">80 mm — balcão (KP-IM609)</MenuItem>
      <MenuItem value="58">58 mm — portátil USB/Bluetooth</MenuItem>
    </TextField>
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
      <Button type="button" variant="contained" onClick={() => print()}>{narrow ? 'Imprimir teste 58 mm' : 'Imprimir teste KP-IM609'}</Button>
      <Button type="button" variant="outlined" onClick={copy}>Copiar relatório de teste</Button>
    </Box>
    <TextField select fullWidth label="Resultado no papel" value={result} onChange={e => { setResult(e.target.value); setReport(''); }} margin="none">
      {RESULTS.map(value => <MenuItem key={value} value={value}>{value}</MenuItem>)}
    </TextField>
    <TextField fullWidth multiline label="Observações do teste" value={notes} onChange={e => { setNotes(e.target.value); setReport(''); }} inputProps={{ maxLength: 1500 }} />
    {message && <Alert severity={tone === 'error' ? 'error' : 'info'} role={tone === 'error' ? 'alert' : 'status'}>{message}</Alert>}
    {report && <TextField label="Relatório para suporte" fullWidth multiline value={report} InputProps={{ readOnly: true }} />}
  </Box>;
}
