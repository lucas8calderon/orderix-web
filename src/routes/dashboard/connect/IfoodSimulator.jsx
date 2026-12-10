import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import {
  IFOOD_SIMULATOR_SCENARIOS,
  buildSimulatorPayload,
  connectErrorMessage,
  createSimulatedIfoodOrder,
} from '../../../services/ifoodConnect';
import { createSimulatedFood99Order } from '../../../services/food99Connect';
import {
  KEETA_LOGISTICS_STEPS,
  KEETA_PROVISIONAL_LABELS,
  KEETA_SIMULATOR_SCENARIOS,
  buildKeetaSimulatorPayload,
  createSimulatedKeetaOrder,
  postKeetaLogisticsStep,
  startKeetaLogisticsSequence,
  stopKeetaLogisticsSequence,
} from '../../../services/keetaConnect';
import { publishConnectOrdersReload } from '../newOrderAlert/storeOrderSync';
import { Food99TestNotice } from './food99Ui';
import { IfoodTestNotice } from './ifoodUi';
import { KeetaTestNotice } from './keetaUi';

const PROVIDERS = [
  { id: 'IFOOD', label: 'iFood' },
  { id: 'FOOD99', label: '99Food' },
  { id: 'KEETA', label: 'Keeta' },
];

function resolveInitialProvider(value) {
  if (value === 'FOOD99' || value === 'KEETA') return value;
  return 'IFOOD';
}

function emptyItem() {
  return {
    name: '',
    quantity: '1',
    unitPrice: '',
    observations: '',
    options: [],
  };
}

function emptyOption() {
  return { name: '', quantity: '1', price: '' };
}

export function IfoodSimulator({
  variant = 'store',
  initialProvider = 'IFOOD',
  stores = [],
  storesLoading = false,
  storesError = '',
  onBack,
}) {
  const admin = variant === 'admin';
  const [provider, setProvider] = useState(resolveInitialProvider(initialProvider));
  const [storeId, setStoreId] = useState('');
  const [discount, setDiscount] = useState('');
  const [deliveryFee, setDeliveryFee] = useState('');
  const [useFixture, setUseFixture] = useState(true);
  const [customerName, setCustomerName] = useState('');
  const [items, setItems] = useState([emptyItem()]);
  const [fulfillment, setFulfillment] = useState('PLATFORM');
  const [paymentType, setPaymentType] = useState('ONLINE');
  const [paymentMethod, setPaymentMethod] = useState('PIX');
  const [scheduled, setScheduled] = useState(false);
  const [notes, setNotes] = useState('');
  const [scenario, setScenario] = useState(resolveInitialProvider(initialProvider) === 'KEETA' ? 'CREATED' : 'PLACED');
  const [logisticsOrderId, setLogisticsOrderId] = useState('');
  const [logisticsStep, setLogisticsStep] = useState('PICKUP_ONGOING');
  const [formError, setFormError] = useState('');
  const [result, setResult] = useState('');
  const [sending, setSending] = useState(false);

  const updateItem = (index, patch) => {
    setItems((current) => current.map((item, itemIndex) => (
      itemIndex === index ? { ...item, ...patch } : item
    )));
  };

  const updateOption = (itemIndex, optionIndex, patch) => {
    setItems((current) => current.map((item, index) => {
      if (index !== itemIndex) return item;
      return {
        ...item,
        options: item.options.map((option, currentIndex) => (
          currentIndex === optionIndex ? { ...option, ...patch } : option
        )),
      };
    }));
  };

  const submit = async () => {
    setFormError('');
    setResult('');
    const form = {
      provider,
      fulfillment,
      useFixture,
      items,
      customerName,
      paymentType,
      paymentMethod,
      scheduled,
      notes,
      scenario,
      discount: provider === 'IFOOD' ? undefined : discount,
      deliveryFee: provider === 'IFOOD' ? undefined : deliveryFee,
    };
    const payload = provider === 'KEETA' ? buildKeetaSimulatorPayload(form) : buildSimulatorPayload(form);
    if (!useFixture && payload.items.length === 0) {
      setFormError('Informe um produto ou marque a opção de dados fictícios.');
      return;
    }
    if (admin && !storeId) {
      setFormError('Selecione o estabelecimento. O simulador do admin não usa a loja de outra sessão.');
      return;
    }
    setSending(true);
    try {
      const createOrder = provider === 'KEETA'
        ? createSimulatedKeetaOrder
        : provider === 'FOOD99'
          ? createSimulatedFood99Order
          : createSimulatedIfoodOrder;
      await createOrder({
        admin,
        storeId: admin ? Number(storeId) : undefined,
        payload,
      });
      setResult('Pedido fictício enviado ao ambiente de testes. Ele não fica registrado nesta tela. O painel de pedidos busca a lista de novo.');
      publishConnectOrdersReload();
    } catch (error) {
      setFormError(connectErrorMessage(error, 'Não foi possível gerar o pedido fictício.'));
    } finally {
      setSending(false);
    }
  };

  const runLogistics = async (task) => {
    setFormError('');
    setResult('');
    const orderId = Number(logisticsOrderId);
    if (!orderId) {
      setFormError('Informe o id do pedido Keeta para o passo logístico.');
      return;
    }
    setSending(true);
    try {
      const response = await task(orderId);
      setResult(response?.message || 'Passo logístico registrado no simulador. A Keeta não foi chamada.');
      publishConnectOrdersReload();
    } catch (error) {
      setFormError(connectErrorMessage(error, 'Não foi possível avançar a logística simulada.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 860 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <Box>
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: 20 }}>
            Simulador de pedidos fictícios
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Tudo o que sair daqui é fictício. Não é um pedido de cliente. Esta integração ainda está em desenvolvimento.
          </Typography>
        </Box>
        {onBack ? (
          <Button onClick={onBack} sx={{ textTransform: 'none' }}>Voltar</Button>
        ) : null}
      </Box>
      {provider === 'KEETA' ? <KeetaTestNotice /> : provider === 'FOOD99' ? <Food99TestNotice /> : <IfoodTestNotice />}
      <TextField
        select
        label="Integração"
        value={provider}
        onChange={(event) => {
          const next = event.target.value;
          setProvider(next);
          setScenario(next === 'KEETA' ? 'CREATED' : 'PLACED');
        }}
        fullWidth
      >
        {PROVIDERS.map((item) => (
          <MenuItem key={item.id} value={item.id}>{item.label}</MenuItem>
        ))}
      </TextField>
      <Alert severity="info">
        A lista de produtos vazia pede ao servidor a fixture fictícia. O painel não grava o pedido gerado como se fosse a fonte da verdade.
      </Alert>
      {admin ? (
        <TextField
          select
          label="Estabelecimento"
          value={storeId}
          onChange={(event) => setStoreId(event.target.value)}
          helperText={storesError || 'O pedido fictício entra na loja escolhida. Loja desabilitada ou em perfil de produção é recusada pela API.'}
          disabled={storesLoading}
          fullWidth
        >
          <MenuItem value="">Selecione</MenuItem>
          {stores.map((store) => (
            <MenuItem key={store.id} value={String(store.id)}>{store.name || `Loja ${store.id}`}</MenuItem>
          ))}
        </TextField>
      ) : (
        <Typography variant="body2" color="text.secondary">
          O pedido fictício entra na loja desta sessão. Não é possível escolher outro estabelecimento.
        </Typography>
      )}
      <TextField
        label="Nome do cliente fictício"
        value={customerName}
        onChange={(event) => setCustomerName(event.target.value)}
        fullWidth
      />
      <FormControlLabel
        control={<Checkbox checked={useFixture} onChange={(event) => setUseFixture(event.target.checked)} />}
        label="Usar dados fictícios do servidor"
      />
      {!useFixture ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {items.map((item, index) => (
            <Box key={`item-${index}`} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
              <Typography sx={{ fontWeight: 700, mb: 1 }}>Produto fictício {index + 1}</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr 1fr' }, gap: 1.5 }}>
                <TextField label="Produto" value={item.name} onChange={(event) => updateItem(index, { name: event.target.value })} />
                <TextField label="Quantidade" value={item.quantity} onChange={(event) => updateItem(index, { quantity: event.target.value })} />
                <TextField label="Preço unitário" value={item.unitPrice} onChange={(event) => updateItem(index, { unitPrice: event.target.value })} />
              </Box>
              <TextField
                sx={{ mt: 1.5 }}
                fullWidth
                label="Observação do produto"
                value={item.observations}
                onChange={(event) => updateItem(index, { observations: event.target.value })}
              />
              {item.options.map((option, optionIndex) => (
                <Box key={`option-${optionIndex}`} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr 1fr' }, gap: 1.5, mt: 1.5 }}>
                  <TextField label="Complemento" value={option.name} onChange={(event) => updateOption(index, optionIndex, { name: event.target.value })} />
                  <TextField label="Qtd. complemento" value={option.quantity} onChange={(event) => updateOption(index, optionIndex, { quantity: event.target.value })} />
                  <TextField label="Preço do complemento" value={option.price} onChange={(event) => updateOption(index, optionIndex, { price: event.target.value })} />
                </Box>
              ))}
              <Button
                sx={{ mt: 1, textTransform: 'none' }}
                onClick={() => updateItem(index, { options: [...item.options, emptyOption()] })}
              >
                Adicionar complemento
              </Button>
            </Box>
          ))}
          <Button sx={{ alignSelf: 'flex-start', textTransform: 'none' }} onClick={() => setItems((current) => [...current, emptyItem()])}>
            Adicionar produto
          </Button>
        </Box>
      ) : null}
      <TextField
        select
        label="Modalidade de entrega"
        value={fulfillment}
        onChange={(event) => setFulfillment(event.target.value)}
        fullWidth
      >
        <MenuItem value="PLATFORM">
          {provider === 'KEETA' ? 'Entrega pela plataforma (MARKETPLACE)' : provider === 'FOOD99' ? 'Entrega pela plataforma' : 'Entrega pela plataforma iFood'}
        </MenuItem>
        <MenuItem value="MERCHANT">Entrega da loja</MenuItem>
        <MenuItem value="PICKUP">Retirada</MenuItem>
      </TextField>
      <TextField
        select
        label="Pagamento"
        value={paymentType}
        onChange={(event) => setPaymentType(event.target.value)}
        fullWidth
      >
        <MenuItem value="ONLINE">Pagamento online</MenuItem>
        <MenuItem value="OFFLINE">Pagamento na entrega</MenuItem>
      </TextField>
      <TextField
        label="Forma de pagamento"
        value={paymentMethod}
        onChange={(event) => setPaymentMethod(event.target.value)}
        helperText="Texto livre enviado ao ambiente de testes, por exemplo PIX."
        fullWidth
      />
      {provider === 'FOOD99' || provider === 'KEETA' ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
          <TextField
            label="Desconto"
            value={discount}
            onChange={(event) => setDiscount(event.target.value)}
            helperText="Opcional. O servidor soma itens, taxa e desconto."
          />
          <TextField
            label="Taxa de entrega"
            value={deliveryFee}
            onChange={(event) => setDeliveryFee(event.target.value)}
          />
        </Box>
      ) : null}
      <FormControlLabel
        control={<Checkbox checked={scheduled} onChange={(event) => setScheduled(event.target.checked)} />}
        label="Pedido agendado fictício"
      />
      <TextField
        select
        label="Cenário de teste"
        value={scenario}
        onChange={(event) => setScenario(event.target.value)}
        fullWidth
      >
        {(provider === 'KEETA' ? KEETA_SIMULATOR_SCENARIOS : IFOOD_SIMULATOR_SCENARIOS).map((item) => (
          <MenuItem key={item.id} value={item.id}>{item.label}</MenuItem>
        ))}
      </TextField>
      <TextField
        label="Observação do pedido fictício"
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        fullWidth
        multiline
        minRows={2}
      />
      {provider === 'KEETA' ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
          <Typography sx={{ fontWeight: 700 }}>Logística simulada</Typography>
          <Typography variant="body2" color="text.secondary">
            Um passo por vez, só com eventType confirmado. A sequência automática cobre entrega da plataforma: coleta, chegada na loja, pedido coletado, entregue e concluído.
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Rótulos provisórios, sem gravação: {KEETA_PROVISIONAL_LABELS.join(', ')}.
          </Typography>
          <TextField
            label="Id do pedido na loja"
            value={logisticsOrderId}
            onChange={(event) => setLogisticsOrderId(event.target.value)}
            fullWidth
          />
          <TextField
            select
            label="Passo logístico"
            value={logisticsStep}
            onChange={(event) => setLogisticsStep(event.target.value)}
            fullWidth
          >
            {KEETA_LOGISTICS_STEPS.map((item) => (
              <MenuItem key={item.id} value={item.id}>{item.label}</MenuItem>
            ))}
          </TextField>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button
              variant="outlined"
              disabled={sending}
              sx={{ textTransform: 'none' }}
              onClick={() => runLogistics((orderId) => postKeetaLogisticsStep({ orderId, eventType: logisticsStep }))}
            >
              Aplicar passo
            </Button>
            <Button
              variant="outlined"
              disabled={sending}
              sx={{ textTransform: 'none' }}
              onClick={() => runLogistics((orderId) => startKeetaLogisticsSequence(orderId))}
            >
              Iniciar sequência
            </Button>
            <Button
              variant="outlined"
              disabled={sending}
              sx={{ textTransform: 'none' }}
              onClick={() => runLogistics((orderId) => stopKeetaLogisticsSequence(orderId))}
            >
              Interromper
            </Button>
          </Box>
        </Box>
      ) : null}
      {formError ? <Alert severity="error">{formError}</Alert> : null}
      {result ? <Alert severity="success">{result}</Alert> : null}
      <Button
        variant="contained"
        onClick={submit}
        disabled={sending}
        sx={{ alignSelf: 'flex-start', textTransform: 'none' }}
      >
        {sending ? 'Gerando pedido fictício...' : 'Gerar pedido fictício'}
      </Button>
    </Box>
  );
}
