import { useEffect, useMemo, useRef, useState } from 'react';
import AddLocationAltOutlinedIcon from '@mui/icons-material/AddLocationAltOutlined';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  InputAdornment,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material';
import { formatCurrency } from '../../../services/accessControl';
import { listPublicNeighborhoods } from '../../../services/deliveryNeighborhoodService';
import { cepDigits, formatCepInput, isValidCep } from '../../../utils/cepInput';
import { CEP_NOT_FOUND, lookupCep } from '../../../services/viaCepService';
import {
  allNeighborhoodsFee,
  allNeighborhoodsFeeLabel,
  deliveryCoverageLabel,
  matchNeighborhood,
  placeKey,
  selectionStillValid,
  servesAllNeighborhoods,
} from '../utils/neighborhoodPlace';
import {
  isValidStoreWhatsApp,
  neighborhoodWhatsAppUrl,
} from '../utils/neighborhoodWhatsApp';

/** Busca sem diferenciar acento nem maiúscula: "ipe" encontra "Jardim Ipê". */
function searchKey(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

const emptyForm = {
  addressId: '',
  postalCode: '',
  street: '',
  number: '',
  complement: '',
  reference: '',
  city: '',
  state: '',
  neighborhoodId: '',
  viaCepNeighborhood: '',
  viaCepCity: '',
};

export default function DeliveryAddressGate({
  open,
  onClose,
  onConfirm,
  slug,
  catalog,
  addresses = [],
  initial = null,
}) {
  // Frete cotado pelo endereço: a taxa do bairro não é a que o cliente paga.
  const quotedFreight = catalog?.ifoodFreight === true;
  const [form, setForm] = useState(emptyForm);
  const [neighborhoods, setNeighborhoods] = useState([]);
  const [areasReady, setAreasReady] = useState(false);
  const [loadingAreas, setLoadingAreas] = useState(false);
  const [cepLookup, setCepLookup] = useState({ status: 'idle', message: '' });
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  const [requestedName, setRequestedName] = useState('');
  const [customNeighborhood, setCustomNeighborhood] = useState('');
  const lastFetchedCep = useRef('');
  const openArea = servesAllNeighborhoods(catalog);
  const flatFee = allNeighborhoodsFee(catalog);

  useEffect(() => {
    if (!open) return;
    setError('');
    setAsking(false);
    setRequestedName('');
    setCustomNeighborhood(initial?.openArea && !initial?.neighborhoodId ? (initial.neighborhood || '') : '');
    setNeighborhoods([]);
    setForm(initial ? {
      ...emptyForm,
      addressId: initial.addressId ? String(initial.addressId) : '',
      postalCode: formatCepInput(initial.postalCode || ''),
      street: initial.street || '',
      number: initial.number || '',
      complement: initial.complement || '',
      reference: initial.reference || '',
      city: initial.city || '',
      state: initial.state || '',
      neighborhoodId: initial.neighborhoodId ? String(initial.neighborhoodId) : '',
    } : emptyForm);
  }, [open, initial]);

  useEffect(() => {
    if (!open) {
      lastFetchedCep.current = '';
      return undefined;
    }
    if (form.addressId) {
      setCepLookup({ status: 'idle', message: '' });
      return undefined;
    }
    const cep = cepDigits(form.postalCode);
    if (cep.length !== 8) {
      setCepLookup({ status: 'idle', message: '' });
      return undefined;
    }
    if (lastFetchedCep.current === cep) return undefined;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setCepLookup({ status: 'loading', message: 'Consultando CEP...' });
      lookupCep(cep, { signal: controller.signal })
        .then((found) => {
          if (controller.signal.aborted) return;
          lastFetchedCep.current = cep;
          setForm((prev) => {
            if (cepDigits(prev.postalCode) !== cep || prev.addressId) return prev;
            const keepNeighborhood = Boolean(prev.neighborhoodId)
              && placeKey(prev.city)
              && placeKey(prev.city) === placeKey(found.city);
            return {
              ...prev,
              postalCode: found.postalCode || prev.postalCode,
              street: found.street || prev.street,
              city: found.city,
              state: found.state,
              viaCepNeighborhood: found.neighborhood || '',
              viaCepCity: found.city || '',
              neighborhoodId: keepNeighborhood ? prev.neighborhoodId : '',
            };
          });
          setCepLookup({
            status: 'ok',
            message: found.street
              ? 'Endereço encontrado. Escolha o bairro onde ele realmente fica.'
              : 'CEP encontrado. Informe rua, número e o bairro.',
          });
        })
        .catch((err) => {
          if (err?.name === 'AbortError' || controller.signal.aborted) return;
          setCepLookup({
            status: 'error',
            message: err?.code === CEP_NOT_FOUND
              ? 'CEP não encontrado. Confira ou preencha o endereço e escolha o bairro.'
              : 'Não foi possível consultar o CEP. Preencha o endereço e escolha o bairro.',
          });
        });
    }, 280);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, form.addressId, form.postalCode]);

  useEffect(() => {
    if (!open || !slug || form.state.trim().length !== 2 || !form.city.trim()) {
      setNeighborhoods([]);
      setAreasReady(false);
      return undefined;
    }
    const controller = new AbortController();
    setLoadingAreas(true);
    setAreasReady(false);
    listPublicNeighborhoods(slug, { state: form.state.trim(), city: form.city.trim() })
      .then((response) => {
        if (controller.signal.aborted) return;
        setNeighborhoods(response.data || []);
        setAreasReady(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setNeighborhoods([]);
          setAreasReady(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingAreas(false);
      });
    return () => controller.abort();
  }, [open, slug, form.state, form.city]);

  useEffect(() => {
    if (!open || !areasReady) return;
    setForm((prev) => {
      if (selectionStillValid(neighborhoods, prev.neighborhoodId)) return prev;
      const sameCity = placeKey(prev.city) && placeKey(prev.city) === placeKey(prev.viaCepCity);
      const matched = sameCity ? matchNeighborhood(neighborhoods, prev.viaCepNeighborhood) : null;
      if (matched) {
        return { ...prev, neighborhoodId: String(matched.id) };
      }
      if (prev.neighborhoodId) return { ...prev, neighborhoodId: '' };
      return prev;
    });
  }, [open, areasReady, neighborhoods, form.viaCepNeighborhood, form.city]);

  const selected = useMemo(
    () => neighborhoods.find((item) => String(item.id) === String(form.neighborhoodId)) || null,
    [neighborhoods, form.neighborhoodId]
  );

  const applySaved = (address) => {
    if (!address) {
      setForm((prev) => ({ ...emptyForm, addressId: '' }));
      return;
    }
    setAsking(false);
    setForm({
      ...emptyForm,
      addressId: String(address.id),
      postalCode: formatCepInput(address.postalCode || ''),
      street: address.street || '',
      number: address.number || '',
      complement: address.complement || '',
      reference: address.reference || '',
      city: address.city || '',
      state: address.state || '',
      neighborhoodId: address.neighborhoodId ? String(address.neighborhoodId) : '',
    });
  };

  const confirm = () => {
    if (!isValidCep(form.postalCode) || !form.street.trim() || !form.number.trim()
      || !form.city.trim() || form.state.trim().length !== 2) {
      setError('Preencha CEP, rua, número, cidade e UF.');
      return;
    }
    const typedName = customNeighborhood.trim();
    if (!selected && !(openArea && typedName)) {
      setError(openArea
        ? 'Escolha um bairro da lista ou escreva o nome do seu bairro.'
        : 'Escolha um bairro atendido nesta cidade. Sem isso a entrega não é concluída.');
      return;
    }
    setError('');
    if (openArea && !selected) {
      return onConfirm({
        addressId: form.addressId || '',
        postalCode: cepDigits(form.postalCode),
        street: form.street.trim(),
        number: form.number.trim(),
        complement: form.complement.trim(),
        reference: form.reference.trim(),
        city: form.city.trim(),
        state: form.state.trim().toUpperCase(),
        neighborhoodId: null,
        neighborhood: typedName,
        effectiveFee: flatFee,
        openArea: true,
      });
    }
    return onConfirm({
      addressId: form.addressId || '',
      postalCode: cepDigits(form.postalCode),
      street: form.street.trim(),
      number: form.number.trim(),
      complement: form.complement.trim(),
      reference: form.reference.trim(),
      city: selected.city,
      state: selected.state,
      neighborhoodId: selected.id,
      neighborhood: selected.name,
      effectiveFee: openArea ? flatFee : Number(selected.effectiveFee || 0),
      openArea,
    });
  };

  const sendWhatsApp = () => {
    const name = requestedName.trim();
    if (!name) {
      setError('Informe o nome do bairro para enviar a solicitação.');
      return;
    }
    const url = neighborhoodWhatsAppUrl(catalog?.phone, catalog?.storeName, name);
    if (!url) {
      setError('Esta loja ainda não tem um WhatsApp válido cadastrado. A loja precisa informar o telefone nas configurações. A solicitação não conclui o pedido.');
      return;
    }
    setError('');
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Onde você quer receber?</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {openArea
            ? `Informe o endereço. Se o bairro não estiver na lista, escreva o nome.${quotedFreight ? '' : ' A taxa é a mesma em qualquer bairro.'}`
            : 'Escolha o bairro onde o endereço realmente fica. A lista mostra somente os bairros ativos desta loja nesta cidade e UF.'}
        </Typography>
        {openArea ? (
          <Alert severity="info" sx={{ mb: 2 }}>
            {allNeighborhoodsFeeLabel(quotedFreight ? null : flatFee, formatCurrency)}
          </Alert>
        ) : null}
        {addresses.length > 0 ? (
          <FormControl sx={{ mb: 2 }}>
            <Typography variant="subtitle2">Endereços salvos</Typography>
            <RadioGroup
              value={form.addressId || ''}
              onChange={(event) => {
                const value = event.target.value;
                applySaved(addresses.find((item) => String(item.id) === value) || null);
              }}
            >
              {addresses.map((address) => (
                <FormControlLabel
                  key={address.id}
                  value={String(address.id)}
                  control={<Radio />}
                  label={`${address.street}, ${address.number} — ${address.neighborhood}`}
                />
              ))}
              <FormControlLabel value="" control={<Radio />} label="Cadastrar outro endereço" />
            </RadioGroup>
          </FormControl>
        ) : null}

        <TextField
          fullWidth
          label="CEP"
          sx={{ mb: 1.5 }}
          value={form.postalCode}
          placeholder="00000-000"
          helperText={cepLookup.message || 'O CEP preenche rua, cidade e UF.'}
          error={cepLookup.status === 'error'}
          inputProps={{ inputMode: 'numeric', maxLength: 9 }}
          InputProps={{
            endAdornment: cepLookup.status === 'loading' ? (
              <InputAdornment position="end"><CircularProgress size={18} /></InputAdornment>
            ) : null,
          }}
          onChange={(event) => {
            const postalCode = formatCepInput(event.target.value);
            setForm((prev) => ({
              ...emptyForm,
              postalCode,
              number: prev.number,
              complement: prev.complement,
              reference: prev.reference,
            }));
          }}
        />
        <TextField
          fullWidth
          label="Rua"
          sx={{ mb: 1.5 }}
          value={form.street}
          onChange={(event) => setForm((prev) => ({ ...prev, street: event.target.value, addressId: '' }))}
        />
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, mb: 1.5 }}>
          <TextField
            label="Número"
            value={form.number}
            onChange={(event) => setForm((prev) => ({ ...prev, number: event.target.value, addressId: '' }))}
          />
          <TextField
            label="Complemento"
            value={form.complement}
            onChange={(event) => setForm((prev) => ({ ...prev, complement: event.target.value, addressId: '' }))}
          />
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 1.5, mb: 1.5 }}>
          <TextField
            label="Cidade"
            value={form.city}
            onChange={(event) => setForm((prev) => ({
              ...prev,
              city: event.target.value,
              neighborhoodId: '',
              addressId: '',
            }))}
          />
          <TextField
            label="UF"
            value={form.state}
            inputProps={{ maxLength: 2 }}
            onChange={(event) => setForm((prev) => ({
              ...prev,
              state: event.target.value.toUpperCase().slice(0, 2),
              neighborhoodId: '',
              addressId: '',
            }))}
          />
        </Box>
        <Autocomplete
          fullWidth
          options={neighborhoods}
          value={selected}
          disabled={!form.city.trim() || form.state.trim().length !== 2}
          loading={loadingAreas}
          getOptionLabel={(item) => item?.name || ''}
          isOptionEqualToValue={(option, value) => String(option.id) === String(value.id)}
          filterOptions={(options, state) => {
            const query = searchKey(state.inputValue);
            return query ? options.filter((item) => searchKey(item.name).includes(query)) : options;
          }}
          noOptionsText="Nenhum bairro encontrado"
          loadingText="Buscando bairros atendidos..."
          openText="Abrir lista"
          closeText="Fechar lista"
          clearText="Limpar"
          onChange={(_event, item) => {
            setCustomNeighborhood('');
            setForm((prev) => ({
              ...prev,
              neighborhoodId: item ? String(item.id) : '',
              addressId: '',
            }));
          }}
          renderOption={(props, item) => {
            const itemFee = openArea ? flatFee : item.effectiveFee;
            return (
              <li {...props} key={item.id}>
                {item.name}
                {quotedFreight ? null : ` · ${Number(itemFee) === 0 ? 'Entrega grátis' : formatCurrency(itemFee)}`}
              </li>
            );
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Bairro"
              placeholder="Digite para buscar o bairro"
              helperText={loadingAreas
                ? 'Buscando bairros atendidos...'
                : openArea
                  ? 'Se o seu bairro aparecer aqui, escolha. Se não aparecer, escreva o nome abaixo.'
                  : 'Digite para buscar e escolha o bairro onde o endereço realmente fica. Só entram bairros ativos desta loja nesta cidade.'}
            />
          )}
          sx={{ mb: 1 }}
        />
        {openArea ? (
          <TextField
            fullWidth
            label="Bairro fora da lista"
            value={customNeighborhood}
            onChange={(event) => {
              setCustomNeighborhood(event.target.value);
              setForm((prev) => ({ ...prev, neighborhoodId: '', addressId: '' }));
            }}
            helperText={`Use quando o bairro não aparecer na lista.${quotedFreight ? '' : ' A taxa não muda.'}`}
            sx={{ mb: 1.5 }}
          />
        ) : null}
        {(selected || (openArea && customNeighborhood.trim())) ? (
          <Alert severity="success" sx={{ mb: 1.5 }}>
            {deliveryCoverageLabel(
              selected ? selected.name : customNeighborhood.trim(),
              quotedFreight ? null : (openArea ? flatFee : selected.effectiveFee),
              formatCurrency,
            )}
          </Alert>
        ) : null}
        {form.city.trim() && form.state.trim().length === 2 && !loadingAreas && neighborhoods.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            {openArea
              ? 'Nenhum bairro cadastrado nesta cidade. Escreva o nome do bairro. A entrega continua disponível.'
              : 'Nenhum bairro ativo desta loja nesta cidade. Sem um bairro da lista, o endereço não é atendido.'}
          </Typography>
        ) : null}

        {openArea ? null : (
        <>
        <Button
          variant="outlined"
          fullWidth
          startIcon={<AddLocationAltOutlinedIcon />}
          aria-expanded={asking}
          onClick={() => setAsking((prev) => !prev)}
          sx={{ mb: 1.5, py: 1.25, justifyContent: 'flex-start', textAlign: 'left', borderStyle: 'dashed' }}
        >
          <Box component="span" sx={{ display: 'flex', flexDirection: 'column' }}>
            <span>Não encontrou seu bairro?</span>
            <Typography component="span" variant="caption" color="text.secondary" sx={{ textTransform: 'none', fontWeight: 400 }}>
              Toque aqui para pedir que a loja passe a entregar nele.
            </Typography>
          </Box>
        </Button>
        {asking ? (
          <Box sx={{ mb: 1.5 }}>
            <TextField
              fullWidth
              required
              label="Qual é o seu bairro?"
              value={requestedName}
              onChange={(event) => setRequestedName(event.target.value)}
              sx={{ mb: 1 }}
            />
            <Button
              variant="contained"
              startIcon={<WhatsAppIcon />}
              onClick={sendWhatsApp}
              sx={{
                bgcolor: '#128C7E',
                color: '#fff',
                '&:hover': { bgcolor: '#0E7469' },
              }}
            >
              Enviar solicitação pelo WhatsApp
            </Button>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
              A loja vai verificar se consegue entregar nessa região. A solicitação não conclui o pedido.
            </Typography>
            {!isValidStoreWhatsApp(catalog?.phone) ? (
              <Alert severity="warning" sx={{ mt: 1 }}>
                Esta loja ainda não tem um WhatsApp válido. Ela precisa cadastrar o telefone nas configurações. O bairro não é incluído automaticamente.
              </Alert>
            ) : null}
          </Box>
        ) : null}
        </>
        )}
        <TextField
          fullWidth
          label="Referência"
          sx={{ mb: 1.5 }}
          value={form.reference}
          onChange={(event) => setForm((prev) => ({ ...prev, reference: event.target.value }))}
        />
        {error ? <Alert severity="error">{error}</Alert> : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Agora não</Button>
        <Button
          variant="contained"
          onClick={confirm}
          disabled={openArea ? !(selected || customNeighborhood.trim()) : !selected}
        >
          Usar este endereço
        </Button>
      </DialogActions>
    </Dialog>
  );
}
