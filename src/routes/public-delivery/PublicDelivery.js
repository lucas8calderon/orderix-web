import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Checkbox,
  FormControl,
  FormControlLabel,
  IconButton,
  Radio,
  RadioGroup,
  Snackbar,
  TextField,
  Typography,
  InputAdornment,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  useMediaQuery,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import CloseIcon from '@mui/icons-material/Close';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import { formatCurrency } from '../../services/accessControl';
import { scheduleForDisplay } from '../../services/storeHoursService';
import StoreClosedHoursCard from '../../commons/components/StoreClosedHoursCard';
import { createDeliveryOrder, getDeliveryCatalog, quoteDeliveryDistance } from '../../services/deliveryService';
import { useAvailabilityRefresh } from '../../commons/hooks/useAvailabilityRefresh';
import { unavailableProductsMessage } from './utils/unavailableProducts';
import { getStoreWhatsAppChannel } from '../../services/whatsappService';
import {
  chargeWithFeeConfirmation,
  createDeliveryPixPayment,
  createInfinitePayCheckout,
  isInfinitePayCheckoutUrl,
} from '../../services/deliveryPaymentService';
import DeliveryCardCheckout from './components/DeliveryCardCheckout';
import ServiceFeeLine from './components/ServiceFeeLine';
import { useServiceFeeConfirm } from './components/useServiceFeeConfirm';
import { listDeliveryCustomerAddresses, createDeliveryCustomerAddress } from '../../services/deliveryCustomerService';
import { readDeliveryCustomerSession } from '../../services/deliveryCustomerSession';
import { cepDigits, formatCepInput, isValidCep } from '../../utils/cepInput';
import { formatPhoneInput, isValidBrazilianPhone, phoneDigits } from '../../utils/phoneInput';
import { CEP_NOT_FOUND, lookupCep } from '../../services/viaCepService';
import {
  addCartItem,
  cartTotals,
  clearCart,
  readCart,
  removeCartItem,
  updateCartQuantity,
  writeCart,
} from '../../services/deliveryCart';
import { readLastOrder, writeLastOrder } from '../../services/deliveryLastOrder';
import {
  cartScheduleLead, isMixedCart, MADE_TO_ORDER_NOTICE, MIXED_CART_NOTICE, SCHEDULING_MODES,
} from '../../services/orderSchedule';
import useCategoryScrollSpy from './hooks/useCategoryScrollSpy';
import DeliveryBottomNav from './components/DeliveryBottomNav';
import DeliveryCartBar from './components/DeliveryCartBar';
import DeliveryCartPanel from './components/DeliveryCartPanel';
import DeliveryCategoryNav from './components/DeliveryCategoryNav';
import DeliveryFeaturedRow from './components/DeliveryFeaturedRow';
import DeliveryStickyTop from './components/DeliveryStickyTop';
import FreeShippingHint from './components/FreeShippingHint';
import DeliveryRecommendations from './components/DeliveryRecommendations';
import { useRecommendations } from './hooks/useRecommendations';
import { needsChoices } from './utils/recommendations';
import DeliveryMenuSkeleton from './components/DeliveryMenuSkeleton';
import DeliveryProductCard from './components/DeliveryProductCard';
import MandatoryChoiceList from '../dashboard/menu/components/MandatoryChoiceList';
import { fromPrice, highestPrices, mandatoryReady, selectionRecords } from '../dashboard/menu/utils/mandatoryChoices';
import DeliveryPromoBanners from './components/DeliveryPromoBanners';
import DeliveryStoreHeader from './components/DeliveryStoreHeader';
import DeliveryAccountBar from './components/DeliveryAccountBar';
import DeliveryAuthDialog from './components/DeliveryAuthDialog';
import DeliveryPaymentGroups from './components/DeliveryPaymentGroups';
import CheckoutNotice from './components/CheckoutNotice';
import DeliverySchedulePicker from './components/DeliverySchedulePicker';
import QuantityInput from './components/QuantityInput';
import ScheduleBadge from './components/ScheduleBadge';
import WeightStepper from './components/WeightStepper';
import ScheduleSummary from './components/ScheduleSummary';
import DeliveryPixCheckout from './components/DeliveryPixCheckout';
import ManualPixCheckout from './components/ManualPixCheckout';
import { collectFeaturedProducts, collectPromoBanners } from './utils/catalogHighlights';
import { draftLineTotal } from './utils/draftLineTotal';
import { weightSteps } from './utils/weightSteps';
import { activeVariations, formatProductPrice } from '../dashboard/menu/utils/productVariations';
import {
  defaultFulfillment,
  offersDelivery,
  resolveFulfillmentModes,
} from './utils/fulfillmentModes';
import {
  channelPaymentOptions,
  checkoutPaymentStillValid,
  defaultCheckoutPayment,
} from './utils/channelPayment';
import { deliveryChangeForError, deliveryChangeForPayload } from './utils/deliveryChange';
import { indexCatalogProducts, orderItemPayload, prepareCartForCheckout } from './utils/checkoutItems';
import { productTags, resolveDeliveryImage } from './utils/resolveDeliveryImage';
import MenuItemPlaceholder from '../../commons/menuPlaceholder/MenuItemPlaceholder';
import { isUserProvidedImage } from '../dashboard/menu/utils/defaultMenuImage';
import DeliveryAddressGate from './components/DeliveryAddressGate';
import { listPublicNeighborhoods } from '../../services/deliveryNeighborhoodService';
import {
  allNeighborhoodsFee,
  allNeighborhoodsFeeLabel,
  deliveryCoverageLabel,
  hasServiceNeighborhood,
  moneyCents,
  servesAllNeighborhoods,
} from './utils/neighborhoodPlace';
import { clearServiceAddress, readServiceAddress, writeServiceAddress } from './utils/serviceAddress';
import WeperPlatformPromo, { WEPER_PLATFORM_NOTE_DELIVERY } from '../../components/WeperPlatformPromo';
import LoyaltyMenuBanner from './loyalty/LoyaltyMenuBanner';
import FirstPurchaseModal from './marketing/FirstPurchaseModal';
import FirstPurchaseCartSection from './marketing/FirstPurchaseCartSection';
import { useFirstPurchase, useFirstPurchasePreview } from './marketing/useFirstPurchase';
import { FirstPurchaseBannerView } from '../../commons/marketing/FirstPurchasePromo';
import { captureCampaignSource, trackFirstPurchaseEvent } from '../../services/firstPurchaseService';
import LoyaltyCartSection from './loyalty/LoyaltyCartSection';
import { readSelectedReward, useDeliveryLoyalty, writeSelectedReward } from './loyalty/useDeliveryLoyalty';
import './PublicDelivery.css';
import './components/DeliveryCheckout.css';

function categoryLabelForIcon(category) {
  return [category?.parentName, category?.name].filter(Boolean).join(' ');
}

const emptyCheckout = {
  customerName: '',
  customerPhone: '',
  fulfillment: 'DELIVERY',
  postalCode: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
  reference: '',
  paymentMethod: 'PIX',
  onlinePayment: false,
  needsChange: false,
  changeFor: '',
  addressId: '',
  saveAddress: true,
};

/** Limite por item da pronta entrega. Encomendas usam o que a loja publica no cardápio. */
const READY_MAX_QUANTITY = 20;

const AVAILABILITY_FILTERS = [
  { value: 'ALL', label: 'Todos' },
  { value: 'READY', label: 'Pronta entrega' },
  { value: 'SCHEDULED', label: 'Sob encomenda' },
];

function newIdempotencyKey() {
  return window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

export default function PublicDelivery() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useMediaQuery('(max-width:600px)');
  const isDesktop = useMediaQuery('(min-width:1024px)');
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);
  const [query, setQuery] = useState('');
  useEffect(() => {
    const campaign = searchParams.get('wa');
    if (slug && campaign && /^[A-Za-z0-9]{8,32}$/.test(campaign)) {
      sessionStorage.setItem(`weper.wa.${slug}`, campaign);
    }
  }, [slug, searchParams]);
  // Aviso de ofertas: o texto vem da API, só para loja com WhatsApp conectado. Sem texto na tela, o pedido não autoriza nada.
  const [offersNotice, setOffersNotice] = useState('');
  useEffect(() => {
    let active = true;
    setOffersNotice('');
    if (!slug) return undefined;
    getStoreWhatsAppChannel(slug)
      .then((response) => { if (active) setOffersNotice(response?.data?.promotionalNotice || ''); })
      .catch(() => { if (active) setOffersNotice(''); });
    return () => { active = false; };
  }, [slug]);
  const [cart, setCart] = useState(() => readCart(slug));
  const [lastOrder, setLastOrder] = useState(() => readLastOrder(slug));
  const [selected, setSelected] = useState(null);
  const [draftQty, setDraftQty] = useState(1);
  const [draftObs, setDraftObs] = useState('');
  const [draftExtras, setDraftExtras] = useState({});
  const [draftSelections, setDraftSelections] = useState({});
  const [draftVariationId, setDraftVariationId] = useState('');
  const [draftSource, setDraftSource] = useState(null);
  // Produto que estava sendo montado quando o cliente abriu um recomendado: volta inteiro ao fechar.
  const [draftParent, setDraftParent] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  // Incentivo ao pagamento online: no máximo uma vez por abertura do checkout.
  const [onlineNudgeShown, setOnlineNudgeShown] = useState(false);
  // Cliente logado com nome e telefone: mostra só o resumo; "Alterar" reabre os campos.
  const [editContact, setEditContact] = useState(false);
  // Endereço salvo já escolhido: cartão compacto; "Trocar" abre a lista.
  const [addressPickerOpen, setAddressPickerOpen] = useState(false);
  useEffect(() => {
    if (checkoutOpen) {
      setOnlineNudgeShown(false);
      setEditContact(false);
      setAddressPickerOpen(false);
    }
  }, [checkoutOpen]);
  const [checkout, setCheckout] = useState(emptyCheckout);
  // Encomendas: { date, time } escolhidos; reloadKey busca as vagas de novo quando o horário se perde.
  const [schedule, setSchedule] = useState(null);
  const [scheduleReloadKey, setScheduleReloadKey] = useState(0);
  const [availabilityFilter, setAvailabilityFilter] = useState('ALL');
  const [distanceQuote, setDistanceQuote] = useState(null);
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [quotingDistance, setQuotingDistance] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState(null);
  const setCheckoutError = (message) => setCheckoutNotice(message ? { title: 'Não foi possível enviar', items: [{ message }] } : null);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '' });
  const [customer, setCustomer] = useState(() => readDeliveryCustomerSession());
  const [addresses, setAddresses] = useState([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [pendingCheckout, setPendingCheckout] = useState(false);
  const [cepLookup, setCepLookup] = useState({ status: 'idle', message: '' });
  const lastLookedUpCep = useRef('');
  const autoAppliedAddressRef = useRef(false);
  const [pixOpen, setPixOpen] = useState(false);
  const [manualPixOpen, setManualPixOpen] = useState(false);
  const [manualPixOrder, setManualPixOrder] = useState(null);
  const [pixPayment, setPixPayment] = useState(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [cardOrder, setCardOrder] = useState(null);
  const [pixError, setPixError] = useState('');
  const [pixCreating, setPixCreating] = useState(false);
  const [confirmServiceFee, serviceFeeDialog] = useServiceFeeConfirm();
  // Taxa que o cliente viu ou aceitou no pedido atual; vale também para "Gerar novo Pix".
  const pixFeeOptionsRef = useRef({});
  const [serviceAddress, setServiceAddress] = useState(() => readServiceAddress(slug));
  const [addressGateOpen, setAddressGateOpen] = useState(false);
  // Weper Fideliza: o brinde vai como loyaltyRewardId; preço e validade são conferidos no backend.
  const loyalty = useDeliveryLoyalty(slug, customer?.token);
  const [loyaltyRewardId, setLoyaltyRewardId] = useState(() => readSelectedReward(slug));
  const selectLoyaltyReward = (rewardId) => {
    setLoyaltyRewardId(rewardId);
    writeSelectedReward(slug, rewardId);
  };
  useEffect(() => {
    if (location.state?.openCart) setCartOpen(true);
  }, [location.state]);
  // Weper Primeira Compra: oferta pública + elegibilidade do backend. utm_* só serve para atribuição.
  const firstPurchase = useFirstPurchase(slug, customer?.token);
  const [fpManual, setFpManual] = useState(false);
  const [fpModalForce, setFpModalForce] = useState(false);
  useEffect(() => { captureCampaignSource(); }, []);
  const selectedLoyaltyReward = customer?.token && loyaltyRewardId
    ? (loyalty.progress?.rewards || []).find((reward) => reward.id === loyaltyRewardId && reward.status === 'AVAILABLE') || null
    : null;
  const checkoutAfterAddressRef = useRef(false);

  useEffect(() => {
    const sync = () => setCustomer(readDeliveryCustomerSession());
    window.addEventListener('weper-delivery-customer-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('weper-delivery-customer-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    getDeliveryCatalog(slug)
      .then((response) => {
        if (!cancelled) {
          setCatalog(response.data);
          if (response.data?.storeName) {
            document.title = `${response.data.storeName} · Delivery`;
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setCatalog(null);
          setError(err?.response?.data?.message || 'Delivery indisponível no momento.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [slug, reloadToken]);

  // Cardápio Inteligente: na virada do horário, troca o cardápio sem mostrar o carregamento de novo.
  const refreshCatalogSilently = useCallback(() => {
    getDeliveryCatalog(slug)
      .then((response) => {
        if (response?.data) setCatalog(response.data);
      })
      .catch(() => {});
  }, [slug]);
  useAvailabilityRefresh(catalog?.availabilityNextChangeAt, refreshCatalogSilently);

  const fulfillmentModes = useMemo(() => resolveFulfillmentModes(catalog), [catalog]);

  useEffect(() => {
    if (!catalog) return;
    setCheckout((prev) => {
      const nextMode = fulfillmentModes.includes(prev.fulfillment)
        ? prev.fulfillment
        : defaultFulfillment(fulfillmentModes);
      const payment = checkoutPaymentStillValid(catalog, nextMode, prev)
        ? null
        : defaultCheckoutPayment(catalog, nextMode);
      if (nextMode === prev.fulfillment && !payment) return prev;
      return { ...prev, fulfillment: nextMode, ...(payment || {}) };
    });
  }, [catalog, fulfillmentModes]);

  useEffect(() => {
    writeCart(slug, cart);
  }, [slug, cart]);

  useEffect(() => {
    setLastOrder(readLastOrder(slug));
  }, [slug]);

  useEffect(() => {
    if (!customer) {
      setAddresses([]);
      return undefined;
    }
    let cancelled = false;
    listDeliveryCustomerAddresses()
      .then((response) => {
        if (cancelled) return;
        const saved = response.data || [];
        setAddresses(saved);
        // Endereço escolhido em outra sessão não vale como salvo: segue preenchido e é enviado por extenso.
        const known = (id) => !id || saved.some((item) => String(item.id) === String(id));
        setServiceAddress((prev) => {
          if (!prev || known(prev.addressId)) return prev;
          const next = { ...prev, addressId: '' };
          writeServiceAddress(slug, next);
          return next;
        });
        setCheckout((prev) => (known(prev.addressId) ? prev : { ...prev, addressId: '', saveAddress: true }));
      })
      .catch(() => {
        if (!cancelled) setAddresses([]);
      });
    return () => { cancelled = true; };
  }, [customer, slug]);

  useEffect(() => {
    setServiceAddress(readServiceAddress(slug));
  }, [slug]);

  useEffect(() => {
    const listed = Boolean(serviceAddress?.neighborhoodId);
    const typedOpen = Boolean(serviceAddress?.openArea) && String(serviceAddress?.neighborhood || '').trim();
    if (!listed && !typedOpen) return;
    setCheckout((prev) => ({
      ...prev,
      addressId: serviceAddress.addressId ? String(serviceAddress.addressId) : prev.addressId,
      postalCode: formatCepInput(serviceAddress.postalCode || ''),
      street: serviceAddress.street || '',
      number: serviceAddress.number || '',
      complement: serviceAddress.complement || '',
      neighborhood: serviceAddress.neighborhood || '',
      neighborhoodId: serviceAddress.neighborhoodId || '',
      city: serviceAddress.city || '',
      state: serviceAddress.state || '',
      reference: serviceAddress.reference || '',
      saveAddress: !serviceAddress.addressId,
    }));
  }, [serviceAddress]);

  useEffect(() => {
    if (!catalog || servesAllNeighborhoods(catalog)) return;
    if (serviceAddress?.openArea && !serviceAddress?.neighborhoodId) {
      clearServiceAddress(slug);
      setServiceAddress(null);
    }
  }, [catalog, serviceAddress, slug]);

  useEffect(() => {
    if (!catalog?.usesNeighborhoodPricing || !serviceAddress?.neighborhoodId || !serviceAddress.city || !serviceAddress.state) {
      return undefined;
    }
    const openArea = servesAllNeighborhoods(catalog);
    let cancelled = false;
    listPublicNeighborhoods(slug, { state: serviceAddress.state, city: serviceAddress.city })
      .then((response) => {
        if (cancelled) return;
        const match = (response.data || []).find((item) => String(item.id) === String(serviceAddress.neighborhoodId));
        if (!match) {
          if (openArea && String(serviceAddress.neighborhood || '').trim()) {
            const next = {
              ...serviceAddress,
              neighborhoodId: '',
              openArea: true,
              effectiveFee: allNeighborhoodsFee(catalog),
            };
            writeServiceAddress(slug, next);
            setServiceAddress(next);
            return;
          }
          clearServiceAddress(slug);
          setServiceAddress(null);
          setToast({ open: true, message: 'Este bairro não está mais disponível para entrega. Escolha outro.' });
          return;
        }
        const nextFee = openArea ? allNeighborhoodsFee(catalog) : Number(match.effectiveFee || 0);
        if (moneyCents(nextFee) !== moneyCents(serviceAddress.effectiveFee) || (openArea && match.name !== serviceAddress.neighborhood)) {
          const next = {
            ...serviceAddress,
            neighborhood: match.name,
            city: match.city,
            state: match.state,
            effectiveFee: nextFee,
            openArea: openArea || serviceAddress.openArea,
          };
          writeServiceAddress(slug, next);
          setServiceAddress(next);
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [catalog, slug, serviceAddress]);

  useEffect(() => {
    if (!checkoutOpen || !customer) return;
    setCheckout((prev) => {
      const next = { ...prev };
      if (!next.customerName) next.customerName = customer.name || '';
      if (!next.customerPhone) next.customerPhone = formatPhoneInput(customer.phone || '');
      const preferred = addresses.find((item) => item.isDefault) || addresses[0];
      const alreadyTypingAddress = Boolean(cepDigits(next.postalCode));
      const hasArea = Boolean(serviceAddress?.neighborhoodId)
        || (Boolean(serviceAddress?.openArea) && String(serviceAddress?.neighborhood || '').trim());
      if (preferred && !next.addressId && next.fulfillment === 'DELIVERY' && !alreadyTypingAddress && !hasArea) {
        next.addressId = String(preferred.id);
        next.postalCode = formatCepInput(preferred.postalCode || '');
        next.street = preferred.street || '';
        next.number = preferred.number || '';
        next.complement = preferred.complement || '';
        next.neighborhood = preferred.neighborhood || '';
        next.city = preferred.city || '';
        next.state = preferred.state || '';
        next.reference = preferred.reference || '';
        next.saveAddress = false;
      }
      return next;
    });
  }, [checkoutOpen, customer, addresses]);

  useEffect(() => {
    if (!checkoutOpen) {
      autoAppliedAddressRef.current = false;
      return;
    }
    if (autoAppliedAddressRef.current) return;
    if (checkout.fulfillment !== 'DELIVERY' || !offersDelivery(fulfillmentModes)) return;
    if (!catalog?.usesNeighborhoodPricing) return;
    if (hasServiceNeighborhood(catalog, serviceAddress)) {
      autoAppliedAddressRef.current = true;
      return;
    }
    const preferred = addresses.find((item) => item.isDefault) || addresses[0];
    if (!preferred) return;
    const areaOpen = servesAllNeighborhoods(catalog);
    const usable = areaOpen
      ? Boolean(String(preferred.neighborhood || '').trim())
      : Boolean(preferred.neighborhoodId);
    if (!usable) return;
    autoAppliedAddressRef.current = true;
    const next = {
      addressId: String(preferred.id),
      postalCode: preferred.postalCode || '',
      street: preferred.street || '',
      number: preferred.number || '',
      complement: preferred.complement || '',
      reference: preferred.reference || '',
      city: preferred.city || '',
      state: preferred.state || '',
      neighborhoodId: preferred.neighborhoodId || null,
      neighborhood: preferred.neighborhood || '',
      effectiveFee: areaOpen ? allNeighborhoodsFee(catalog) : Number(preferred.effectiveFee || 0),
      openArea: areaOpen,
    };
    writeServiceAddress(slug, next);
    setServiceAddress(next);
  }, [checkoutOpen, checkout.fulfillment, fulfillmentModes, catalog, addresses, serviceAddress, slug]);

  useEffect(() => {
    if (!checkoutOpen || checkout.fulfillment !== 'DELIVERY' || checkout.addressId) {
      setCepLookup({ status: 'idle', message: '' });
      return undefined;
    }
    const cep = cepDigits(checkout.postalCode);
    if (cep.length !== 8) {
      lastLookedUpCep.current = '';
      setCepLookup({ status: 'idle', message: '' });
      return undefined;
    }
    if (lastLookedUpCep.current === cep) return undefined;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setCepLookup({ status: 'loading', message: 'Consultando CEP...' });
      lookupCep(cep, { signal: controller.signal })
        .then((found) => {
          if (controller.signal.aborted) return;
          lastLookedUpCep.current = cep;
          setCheckout((prev) => {
            if (cepDigits(prev.postalCode) !== cep || prev.addressId) return prev;
            return {
              ...prev,
              postalCode: found.postalCode || prev.postalCode,
              street: found.street,
              neighborhood: found.neighborhood,
              city: found.city,
              state: found.state,
            };
          });
          setCepLookup({
            status: 'ok',
            message: found.street ? 'Endereço encontrado. Confira o número.' : 'CEP encontrado. Informe rua e número.',
          });
        })
        .catch((err) => {
          if (err?.name === 'AbortError' || controller.signal.aborted) return;
          lastLookedUpCep.current = '';
          setCepLookup({
            status: 'error',
            message: err?.code === CEP_NOT_FOUND
              ? 'CEP não encontrado. Confira ou preencha o endereço.'
              : 'Não foi possível consultar o CEP. Preencha o endereço.',
          });
        });
    }, 280);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [checkoutOpen, checkout.fulfillment, checkout.addressId, checkout.postalCode]);

  const distancePricing = catalog?.pricingMethod === 'BY_RADIUS';
  // Loja que usa o entregador iFood: o frete vem do iFood pelo endereço, em qualquer forma de cobrança.
  const ifoodFreight = catalog?.ifoodFreight === true;
  const quotedPricing = distancePricing || ifoodFreight;
  // O iFood não respondeu: vale a taxa que a loja configurou.
  const storeFeeQuote = distanceQuote?.status === 'STORE_FEE';
  const freightQuoted = distanceQuote?.status === 'AVAILABLE';
  const freightReady = freightQuoted || storeFeeQuote;
  const distanceAddressKey = [
    cepDigits(checkout.postalCode),
    checkout.street.trim(),
    checkout.number.trim(),
    checkout.neighborhood.trim(),
    checkout.city.trim(),
    checkout.state.trim(),
  ].join('|');

  useEffect(() => {
    if (!checkoutOpen || !quotedPricing || checkout.fulfillment !== 'DELIVERY') {
      return undefined;
    }
    const complete = isValidCep(checkout.postalCode)
      && checkout.street.trim()
      && checkout.number.trim()
      && checkout.neighborhood.trim()
      && checkout.city.trim()
      && checkout.state.trim().length === 2;
    if (!complete) {
      setDistanceQuote(null);
      setQuotingDistance(false);
      return undefined;
    }
    const controller = new AbortController();
    setQuotingDistance(true);
    setDistanceQuote(null);
    const timer = setTimeout(() => {
      quoteDeliveryDistance(slug, {
        postalCode: cepDigits(checkout.postalCode),
        street: checkout.street.trim(),
        number: checkout.number.trim(),
        complement: checkout.complement,
        neighborhood: checkout.neighborhood.trim(),
        city: checkout.city.trim(),
        state: checkout.state.trim(),
        addressId: checkout.addressId ? Number(checkout.addressId) : null,
      }, controller.signal).then((response) => {
        setDistanceQuote(response.data);
      }).catch((err) => {
        if (controller.signal.aborted) return;
        setDistanceQuote({
          status: 'UNAVAILABLE',
          message: err?.response?.data?.message || 'O cálculo da entrega está temporariamente indisponível.',
        });
      }).finally(() => {
        if (!controller.signal.aborted) setQuotingDistance(false);
      });
    }, 800);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    checkoutOpen,
    quotedPricing,
    quoteAttempt,
    checkout.fulfillment,
    distanceAddressKey,
    checkout.complement,
    checkout.addressId,
    slug,
    checkout.postalCode,
    checkout.street,
    checkout.number,
    checkout.neighborhood,
    checkout.city,
    checkout.state,
  ]);

  const productsById = useMemo(() => indexCatalogProducts(catalog), [catalog]);
  // O filtro só ajuda quando a loja tem os dois tipos de produto no cardápio.
  const hasBothKinds = useMemo(() => {
    const products = [...productsById.values()];
    return products.some((product) => product.scheduleLeadMinutes != null)
      && products.some((product) => product.scheduleLeadMinutes == null);
  }, [productsById]);
  const activeFilter = hasBothKinds ? availabilityFilter : 'ALL';

  const filteredCategories = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (catalog?.categories || [])
      .map((category) => ({
        ...category,
        products: (category.products || []).filter((product) => {
          if (activeFilter !== 'ALL' && (product.scheduleLeadMinutes != null) !== (activeFilter === 'SCHEDULED')) return false;
          if (!term) return true;
          return `${product.name} ${product.observation || ''}`.toLowerCase().includes(term);
        }),
      }))
      .filter((category) => category.products.length > 0);
  }, [catalog, query, activeFilter]);

  const categoryIds = useMemo(
    () => filteredCategories.map((category) => category.id),
    [filteredCategories]
  );

  const { activeId, scrollToCategory } = useCategoryScrollSpy(categoryIds, {
    enabled: !loading && !query.trim() && categoryIds.length > 0,
    offset: 206,
  });

  const categoryNameByProduct = useMemo(() => {
    const names = new Map();
    (catalog?.categories || []).forEach((category) => {
      const name = categoryLabelForIcon(category);
      (category.products || []).forEach((product) => {
        if (!names.has(product.id)) names.set(product.id, name);
      });
    });
    return names;
  }, [catalog]);

  const featuredProducts = useMemo(() => collectFeaturedProducts(catalog), [catalog]);
  const promoBanners = useMemo(() => collectPromoBanners(catalog), [catalog]);
  const openArea = servesAllNeighborhoods(catalog);
  const flatFee = allNeighborhoodsFee(catalog);
  const distanceFee = quotedPricing && freightQuoted
    ? Number(distanceQuote.deliveryFee || 0)
    : null;
  const quotedFee = quotedPricing && !storeFeeQuote
    ? (distanceFee ?? 0)
    : openArea
      ? flatFee
      : catalog?.usesNeighborhoodPricing
        ? Number(serviceAddress?.effectiveFee || 0)
        : catalog?.deliveryFee;
  const totals = cartTotals(cart, {
    deliveryFee: quotedFee,
    fulfillment: checkout.fulfillment,
    // Loja que já entrega de graça em toda a região não precisa do aviso.
    freeDeliveryFrom: offersDelivery(fulfillmentModes) && !(openArea && flatFee === 0) ? catalog?.freeDeliveryFrom : null,
  });
  const freeShipping = Boolean(totals.freeShipping?.reached);
  const closed = catalog && (!catalog.acceptingOrders || !catalog.open);
  const cartNeedsSchedule = cartScheduleLead(cart.items, productsById) != null;
  // Loja fechada pelo horário ainda recebe encomenda, se ela permitir.
  const schedulesWhileClosed = Boolean(closed && catalog.deliveryEnabled !== false && catalog.scheduling?.acceptOutsideHours);
  const cartClosed = closed && !(schedulesWhileClosed && cartNeedsSchedule);
  const productClosed = (product) => Boolean(closed)
    && !(schedulesWhileClosed && (product.scheduleLeadMinutes != null || cartNeedsSchedule));
  const scheduledMaxQuantity = catalog?.scheduling?.maxQuantity || READY_MAX_QUANTITY;
  const cartMaxQuantity = (item) => (
    productsById.get(String(item.productId))?.scheduleLeadMinutes != null ? scheduledMaxQuantity : null
  );
  const recommended = useRecommendations({
    slug, catalog, cartItems: cart.items, productsById, current: selected, isBlocked: productClosed,
  });
  const cartNotice = isMixedCart(cart.items, productsById) ? MIXED_CART_NOTICE : '';
  const fpPreview = useFirstPurchasePreview(slug, Boolean(customer?.token) && firstPurchase.potentiallyEligible, {
    subtotal: totals.subtotal,
    deliveryFee: totals.deliveryFee,
    fulfillment: checkout.fulfillment,
    neighborhoodId: serviceAddress?.neighborhoodId,
    sessionToken: customer?.token,
  });
  const fpApplied = Boolean(customer?.token && fpPreview?.applied
    && (firstPurchase.offer?.automaticApplication || fpManual));
  const fpSavings = fpApplied ? Number(fpPreview.savings || 0) : 0;
  const displayTotal = Math.max(0, totals.total - fpSavings);
  const onlineMpCheckout = Boolean(
    catalog?.onlinePaymentProvider === 'MERCADOPAGO'
    && checkout?.onlinePayment
    && (
      (checkout.paymentMethod === 'PIX' && catalog?.onlinePixEnabled)
      || (checkout.paymentMethod === 'CREDIT' && catalog?.onlineCardEnabled)
    )
  );
  const platformFeeEligible = Boolean(
    onlineMpCheckout
    && catalog?.platformServiceFee?.eligible
    && Number(catalog?.platformServiceFee?.amount) > 0
  );
  const platformFeeAmount = platformFeeEligible
    ? Number(catalog.platformServiceFee.amount)
    : 0;
  const checkoutChargeTotal = displayTotal + platformFeeAmount;
  // Só esconde quando a conta já tem os dois dados válidos; os campos ocultos nunca ficam inválidos.
  const contactSummaryOnly = Boolean(
    customer
    && !editContact
    && String(customer.name || '').trim()
    && isValidBrazilianPhone(formatPhoneInput(customer.phone || ''))
    && checkout.customerName.trim()
    && isValidBrazilianPhone(checkout.customerPhone)
  );
  const chargePix = async (orderId, publicToken) => {
    setPixCreating(true);
    setPixError('');
    try {
      const { response, options } = await chargeWithFeeConfirmation(
        (feeOptions) => createDeliveryPixPayment(slug, orderId, newIdempotencyKey(), feeOptions),
        pixFeeOptionsRef.current,
        confirmServiceFee
      );
      pixFeeOptionsRef.current = options;
      setPixPayment({ ...response.data, publicToken });
    } catch (pixErr) {
      setPixError(pixErr?.response?.data?.message || 'Não foi possível gerar o Pix.');
    } finally {
      setPixCreating(false);
    }
  };
  const fpCartLines = fpApplied ? [
    Number(fpPreview.discount) > 0 ? { label: 'Desconto primeira compra', amount: Number(fpPreview.discount) } : null,
    Number(fpPreview.deliveryDiscount) > 0 ? { label: 'Desconto na entrega', amount: Number(fpPreview.deliveryDiscount) } : null,
  ].filter(Boolean) : [];
  const brandColor = loyalty.program?.primaryColor || null;
  useEffect(() => {
    if (cart.items.length > 0 && firstPurchase.potentiallyEligible) trackFirstPurchaseEvent(slug, 'ADD_TO_CART');
  }, [cart.items.length, firstPurchase.potentiallyEligible, slug]);
  useEffect(() => {
    if (checkoutOpen && firstPurchase.potentiallyEligible) trackFirstPurchaseEvent(slug, 'CHECKOUT_STARTED');
  }, [checkoutOpen, firstPurchase.potentiallyEligible, slug]);
  const selectedVariations = selected ? activeVariations(selected) : [];
  const selectedWeights = weightSteps(selectedVariations);
  const selectedTotal = selected
    ? draftLineTotal(selected, draftQty, draftExtras, draftSelections, draftVariationId)
    : 0;
  const storePrimary = catalog?.primaryColor || catalog?.themeColor;
  const deliverySelected = checkout.fulfillment === 'DELIVERY' && offersDelivery(fulfillmentModes);

  const openProduct = (product) => {
    if (product.isAvailable === false || product.sellable === false || productClosed(product)) return;
    setSelected(product);
    setDraftSource(null);
    setDraftParent(null);
    setDraftQty(1);
    setDraftObs('');
    setDraftExtras({});
    setDraftSelections({});
    const variations = activeVariations(product);
    const first = weightSteps(variations)?.options[0] || (variations.length === 1 ? variations[0] : null);
    setDraftVariationId(first ? String(first.id) : '');
  };

  const closeProduct = () => {
    const parent = draftParent;
    setDraftParent(null);
    setSelected(parent ? parent.selected : null);
    if (!parent) return;
    setDraftSource(parent.source);
    setDraftQty(parent.qty);
    setDraftObs(parent.obs);
    setDraftExtras(parent.extras);
    setDraftSelections(parent.selections);
    setDraftVariationId(parent.variationId);
  };

  const addRecommended = (product, source) => {
    if (needsChoices(product)) {
      const parent = selected ? {
        selected, source: draftSource, qty: draftQty, obs: draftObs, extras: draftExtras, selections: draftSelections, variationId: draftVariationId,
      } : null;
      openProduct(product);
      setDraftSource(source);
      setDraftParent(parent);
      return;
    }
    setCart((prev) => addCartItem(prev, {
      productId: product.id,
      variationId: null,
      name: product.name,
      unitPrice: product.value,
      quantity: 1,
      observation: '',
      extras: [],
      mandatorySelections: [],
      recommendationSource: source,
    }));
    recommended.added(product.id, 1, source);
    setToast({ open: true, message: 'Adicionado ao carrinho' });
  };
  const cartRecommendations = (
    <DeliveryRecommendations
      title="Peça também 😋"
      subtitle="Deixe seu pedido ainda mais gostoso."
      products={recommended.forCart}
      categoryNameByProduct={categoryNameByProduct}
      onAdd={(product) => addRecommended(product, 'CART')}
      onSeen={(ids) => recommended.seen(ids, 'CART')}
    />
  );

  const addSelected = () => {
    const extras = (selected.extras || [])
      .filter((extra) => draftExtras[extra.id])
      .map((extra) => ({
        productExtraId: extra.id,
        name: extra.name,
        price: extra.price,
        quantity: 1,
      }));
    const mandatorySelections = selectionRecords(selected, draftSelections);
    if (!mandatoryReady(selected, draftSelections)) return;
    const variations = activeVariations(selected);
    const chosen = variations.find((variation) => String(variation.id) === String(draftVariationId));
    if (variations.length && !chosen) return;
    const item = {
      productId: selected.id,
      variationId: chosen?.id || null,
      name: chosen ? `${selected.name} — ${chosen.name}` : selected.name,
      unitPrice: chosen ? Number(chosen.price) : selected.value,
      quantity: draftQty,
      observation: draftObs.trim(),
      extras,
      mandatorySelections,
      ...(draftSource ? { recommendationSource: draftSource } : {}),
    };
    setCart((prev) => addCartItem(prev, item));
    if (draftSource) recommended.added(selected.id, draftQty, draftSource);
    closeProduct();
    setToast({ open: true, message: 'Adicionado ao carrinho' });
  };

  const acceptServiceAddress = async (draft) => {
    let next = { ...draft };
    if (customer && !draft.addressId) {
      try {
        const response = await createDeliveryCustomerAddress({
          postalCode: draft.postalCode,
          street: draft.street,
          number: draft.number,
          complement: draft.complement,
          neighborhood: draft.neighborhood,
          neighborhoodId: draft.neighborhoodId,
          city: draft.city,
          state: draft.state,
          reference: draft.reference,
          isDefault: addresses.length === 0,
        });
        next = { ...next, addressId: response.data?.id || '' };
        if (response.data) setAddresses((prev) => [response.data, ...prev.filter((item) => item.id !== response.data.id)]);
      } catch (err) {
        setToast({
          open: true,
          message: err?.response?.data?.message || 'Não foi possível salvar o endereço. Escolha um bairro atendido.',
        });
        return;
      }
    }
    writeServiceAddress(slug, next);
    setServiceAddress(next);
    setAddressGateOpen(false);
    if (checkoutAfterAddressRef.current) {
      checkoutAfterAddressRef.current = false;
      showCheckout();
    }
  };

  const showCheckout = () => {
    setCheckout((prev) => ({
      ...prev,
      ...defaultCheckoutPayment(catalog, prev.fulfillment),
      changeFor: '',
    }));
    setCheckoutOpen(true);
  };

  // Entrega ou retirada só depois da conta. O endereço de entrega vem em seguida, no checkout.
  const openAuthenticatedCheckout = () => {
    showCheckout();
  };

  const beginCheckout = () => {
    setCartOpen(false);
    if (!customer) {
      setPendingCheckout(true);
      setAuthOpen(true);
      return;
    }
    openAuthenticatedCheckout();
  };

  const addressIssue = () => {
    if (!deliverySelected) return '';
    if (!distancePricing && catalog?.usesNeighborhoodPricing && !hasServiceNeighborhood(catalog, serviceAddress)) {
      return openArea
        ? 'Informe o endereço e o bairro antes de confirmar.'
        : 'Escolha o endereço e um bairro atendido antes de confirmar.';
    }
    if (quotedPricing) {
      if (quotingDistance) return 'Calculando a taxa de entrega...';
      if (!freightReady) {
        return distanceQuote?.message || 'Informe o endereço para calcular a taxa de entrega.';
      }
    }
    if (!isValidCep(checkout.postalCode)) return 'Informe um CEP válido.';
    if (!checkout.street.trim() || !checkout.number.trim() || !checkout.neighborhood.trim() || !checkout.city.trim() || checkout.state.trim().length !== 2) {
      return 'Preencha o endereço de entrega.';
    }
    return '';
  };

  const paymentIssue = () => {
    const paymentOptions = channelPaymentOptions(catalog, checkout.fulfillment);
    if (checkout.manualPix && !paymentOptions.manualPix) {
      return 'O Pix desta loja não está disponível.';
    }
    if (!paymentOptions.showPayOnFulfillment && !paymentOptions.showOnline && !paymentOptions.manualPix) {
      if (paymentOptions.prepaid) {
        return 'Esta loja exige pagamento antecipado e nenhum meio online (Pix ou cartão) está disponível no momento.';
      }
      return 'Este canal não tem uma forma de pagamento disponível.';
    }
    if (checkout.onlinePayment && !paymentOptions.prepaid) {
      return 'Esta loja não aceita pagamento antecipado neste tipo de pedido.';
    }
    if (!checkout.onlinePayment && !checkout.manualPix && !paymentOptions.showPayOnFulfillment) {
      return 'Esta loja exige pagamento online antes de produzir o pedido.';
    }
    if (!checkout.paymentMethod) return 'Escolha a forma de pagamento.';
    return deliveryChangeForError(checkout, displayTotal);
  };

  // Tudo o que falta, na ordem da tela. Vazio = pode confirmar.
  const checkoutIssues = () => {
    if (!customer) return [{ message: 'Informe seu WhatsApp e seu nome para continuar.' }];
    const minOrder = Number(catalog?.minOrder || 0);
    return [
      cartClosed && { message: 'A loja está fechada e não está recebendo pedidos agora.' },
      !checkout.customerName.trim() && { message: 'Informe o nome.', section: 'contact' },
      !isValidBrazilianPhone(checkout.customerPhone) && { message: 'Informe um telefone válido.', section: 'contact' },
      { message: addressIssue(), section: 'address' },
      cartNeedsSchedule && !schedule && { message: 'Escolha a data e o horário da sua encomenda.', section: 'schedule' },
      { message: paymentIssue(), section: 'payment' },
      minOrder > 0 && totals.subtotal < minOrder && { message: `Pedido mínimo de ${formatCurrency(minOrder)}.` },
    ].filter((issue) => issue && issue.message);
  };

  const showCheckoutSection = (section) => {
    if (!section) return;
    document.querySelector(`[data-checkout-section="${section}"]`)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };

  const submitOrder = async () => {
    const issues = checkoutIssues();
    if (issues.length) {
      setCheckoutNotice({ title: issues.length > 1 ? 'Falta completar o pedido' : 'Confira seu pedido', items: issues });
      return;
    }
    if (!openArea && catalog?.usesNeighborhoodPricing && deliverySelected && serviceAddress?.neighborhoodId) {
      try {
        const fresh = await listPublicNeighborhoods(slug, {
          state: checkout.state,
          city: checkout.city,
        });
        const match = (fresh.data || []).find((item) => String(item.id) === String(serviceAddress.neighborhoodId));
        if (!match) {
          clearServiceAddress(slug);
          setServiceAddress(null);
          setCheckoutError('Este bairro não está mais disponível para entrega. Escolha outro endereço.');
          return;
        }
        if (!freightQuoted && moneyCents(match.effectiveFee) !== moneyCents(serviceAddress.effectiveFee)) {
          const next = {
            ...serviceAddress,
            neighborhood: match.name,
            effectiveFee: Number(match.effectiveFee || 0),
          };
          writeServiceAddress(slug, next);
          setServiceAddress(next);
          setCheckoutError(`A taxa de entrega mudou. O valor atual é ${formatCurrency(match.effectiveFee)}. Confira o total antes de confirmar.`);
          return;
        }
      } catch {
        // O backend recalcula mesmo se a lista pública falhar.
      }
    }
    const prepared = prepareCartForCheckout(cart.items, catalog);
    if (!prepared.ok) {
      setCheckoutError(`As escolhas de ${prepared.name} não pertencem mais a este produto. Remova o item e monte de novo.`);
      return;
    }
    if (prepared.changed) {
      setCart({ items: prepared.items });
      setCheckoutError('O cardápio mudou. Confira o total e confirme de novo.');
      return;
    }
    setSubmitting(true);
    setCheckoutError('');
    try {
      const payload = {
        customerName: checkout.customerName.trim(),
        customerPhone: phoneDigits(checkout.customerPhone),
        fulfillment: checkout.fulfillment,
        paymentMethod: checkout.paymentMethod,
        manualPix: Boolean(catalog?.manualPixEnabled && checkout.manualPix && !checkout.onlinePayment),
        onlinePayment: Boolean(
          !checkout.manualPix
          && channelPaymentOptions(catalog, checkout.fulfillment).prepaid
          && (
            (catalog?.onlinePixEnabled && checkout.onlinePayment && checkout.paymentMethod === 'PIX')
            || (catalog?.onlineCardEnabled && checkout.onlinePayment && checkout.paymentMethod === 'CREDIT')
          )
        ),
        changeFor: deliveryChangeForPayload(checkout),
        postalCode: cepDigits(checkout.postalCode),
        street: checkout.street,
        number: checkout.number,
        complement: checkout.complement,
        neighborhood: checkout.neighborhood,
        city: checkout.city,
        state: checkout.state,
        reference: checkout.reference,
        neighborhoodId: !deliverySelected || distancePricing
          ? null
          : (openArea
            ? (serviceAddress?.neighborhoodId ? Number(serviceAddress.neighborhoodId) : null)
            : (catalog?.usesNeighborhoodPricing && serviceAddress?.neighborhoodId
              ? Number(serviceAddress.neighborhoodId)
              : null)),
        quoteId: deliverySelected && quotedPricing ? distanceQuote?.quoteId : null,
        expectedDeliveryFee: deliverySelected && quotedPricing && !storeFeeQuote
          ? Number(distanceQuote?.deliveryFee || 0)
          : deliverySelected && (openArea || (catalog?.usesNeighborhoodPricing && serviceAddress?.neighborhoodId))
            ? Number(openArea ? flatFee : (serviceAddress?.effectiveFee || 0))
            : null,
        expectedFreeDelivery: deliverySelected && freeShipping ? true : null,
        addressId: checkout.addressId ? Number(checkout.addressId) : null,
        saveAddress: Boolean(customer) && deliverySelected && !checkout.addressId && checkout.saveAddress,
        promotionalNoticeShown: Boolean(offersNotice),
        whatsappCampaignToken: sessionStorage.getItem(`weper.wa.${slug}`) || null,
        loyaltyRewardId: selectedLoyaltyReward ? Number(selectedLoyaltyReward.id) : null,
        applyFirstPurchase: firstPurchase.offer?.automaticApplication ? null : (fpManual && (fpApplied || !freeShipping) ? true : null),
        firstPurchaseExpectedSavings: fpApplied ? Number(fpPreview.savings || 0) : null,
        campaignSource: captureCampaignSource().source,
        ...(cartNeedsSchedule ? { scheduledDate: schedule.date, scheduledTime: schedule.time } : {}),
        items: orderItemPayload(prepared.items),
        ...(recommended.active ? { recommendationSessionId: recommended.session() } : {}),
      };
      const idempotencyKey = (window.crypto && window.crypto.randomUUID)
        ? window.crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`;
      const response = await createDeliveryOrder(slug, payload, idempotencyKey);
      recommended.finish();
      if (payload.loyaltyRewardId) {
        selectLoyaltyReward(null);
        loyalty.reload();
      }
      if (fpApplied) firstPurchase.reload();
      const publicToken = response.data?.publicToken;
      if (publicToken) {
        writeLastOrder(slug, {
          token: publicToken,
          orderId: response.data?.id ?? null,
          createdAt: new Date().toISOString(),
        });
        setLastOrder(readLastOrder(slug));
      }
      setCheckoutOpen(false);
      setCartOpen(false);
      if (response.data?.manualPix && response.data?.manualPixPayment) {
        clearCart(slug);
        setCart({ items: [] });
        setManualPixOrder(response.data);
        setManualPixOpen(true);
        return;
      }
      const infinitePay = catalog?.onlinePaymentProvider === 'INFINITEPAY';
      if (infinitePay && payload.onlinePayment && response.data?.id && publicToken) {
        try {
          const payKey = (window.crypto && window.crypto.randomUUID)
            ? window.crypto.randomUUID()
            : `${Date.now()}-${Math.random()}`;
          const created = await createInfinitePayCheckout(slug, response.data.id, payKey);
          const url = created.data?.ticketUrl;
          if (!isInfinitePayCheckoutUrl(url)) {
            navigate(`/delivery/pedido/${publicToken}`, {
              state: { slug, paymentNotice: 'failed' },
            });
            return;
          }
          window.location.assign(url);
        } catch (payErr) {
          navigate(`/delivery/pedido/${publicToken}`, {
            state: {
              slug,
              paymentNotice: 'failed',
              paymentError: payErr?.response?.data?.message || 'Não foi possível abrir o checkout.',
            },
          });
        }
        return;
      }
      const onlineCard = Boolean(catalog?.onlineCardEnabled && checkout.onlinePayment && checkout.paymentMethod === 'CREDIT');
      if (onlineCard && response.data?.id) {
        const orderTotal = Number(response.data.total ?? totals.total);
        setCardOrder({
          orderId: response.data.id,
          orderCode: response.data.displayCode,
          publicToken,
          amount: platformFeeEligible
            ? orderTotal + platformFeeAmount
            : orderTotal,
          storeAmount: orderTotal,
          platformFeeAmount: platformFeeEligible ? platformFeeAmount : 0,
        });
        setCardOpen(true);
        return;
      }
      if (payload.onlinePayment && response.data?.id) {
        setPixOpen(true);
        // Mantém orderId/token mesmo se a cobrança falhar, para permitir "Gerar novo Pix".
        setPixPayment({ orderId: response.data.id, publicToken });
        pixFeeOptionsRef.current = { displayedServiceFee: platformFeeAmount };
        await chargePix(response.data.id, publicToken);
        return;
      }
      clearCart(slug);
      setCart({ items: [] });
      navigate(`/delivery/pedido/${publicToken}`, { state: { order: response.data, slug } });
    } catch (err) {
      const unavailable = unavailableProductsMessage(err?.response?.data);
      if (unavailable) {
        // O carrinho fica como está: a loja remove só o que saiu do ar e envia de novo.
        setCheckoutError(unavailable);
        refreshCatalogSilently();
      } else {
        const reason = err?.response?.data?.message || '';
        setCheckoutError(reason || 'Não foi possível enviar o pedido.');
        if (deliverySelected && err?.response?.status === 400) {
          // O frete pode ter mudado ou vencido: busca o valor atual para a pessoa conferir antes de pagar.
          if (quotedPricing) setQuoteAttempt((value) => value + 1);
          else refreshCatalogSilently();
        }
        if (/frete grátis/i.test(reason)) refreshCatalogSilently();
        if (/encomenda/i.test(reason)) {
          // Vaga perdida ou regra mudada pela loja: mostra as datas e o cardápio atuais.
          setScheduleReloadKey((value) => value + 1);
          refreshCatalogSilently();
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Apagado, mas clicável: o toque mostra o que falta.
  const checkoutIncomplete = checkoutOpen && checkoutIssues().length > 0;

  if (loading) {
    return <DeliveryMenuSkeleton />;
  }

  if (error || !catalog) {
    return (
      <Box className="delivery-state">
        <Typography variant="h5">Delivery indisponível</Typography>
        <Typography color="text.secondary">{error || 'Esta loja não está atendendo por delivery.'}</Typography>
        <Button variant="contained" onClick={() => setReloadToken((value) => value + 1)}>
          Tentar de novo
        </Button>
      </Box>
    );
  }

  let freightText = 'Informe o endereço para calcular o frete.';
  if (quotingDistance) freightText = 'Calculando o frete...';
  else if (freightReady && freeShipping) freightText = 'Entrega grátis neste pedido.';
  else if (freightReady) freightText = `Frete para este endereço: ${formatCurrency(totals.deliveryFee)}.`;
  else if (distanceQuote?.message) freightText = distanceQuote.message;
  const freightNotice = (
    <Alert severity={freightReady ? 'success' : distanceQuote ? 'warning' : 'info'} sx={{ mb: 1.5 }}>
      {freightText}
    </Alert>
  );

  const scheduleRows = scheduleForDisplay(catalog.schedule);
  const navCategories = query.trim() ? [] : (activeFilter === 'ALL' ? catalog.categories || [] : filteredCategories).filter((category) => (category.products || []).length > 0);
  const pageClass = [
    'delivery-page',
    'has-bottom-nav',
    totals.itemCount > 0 && !isDesktop ? 'has-cart-bar' : '',
  ].filter(Boolean).join(' ');
  const pickupAddress = String(catalog.storeAddress || '').trim();
  const goToOrders = () => {
    if (customer) {
      navigate(`/delivery/${encodeURIComponent(slug)}/conta/pedidos`);
      return;
    }
    if (lastOrder?.token) {
      navigate(`/delivery/pedido/${lastOrder.token}`);
      return;
    }
    setAuthOpen(true);
  };

  return (
    <Box
      className={pageClass}
      style={storePrimary ? { '--delivery-primary': storePrimary } : undefined}
    >
      <FirstPurchaseModal
        slug={slug}
        storeName={catalog?.storeName}
        logoUrl={catalog?.logoUrl}
        color={brandColor}
        firstPurchase={firstPurchase}
        loggedIn={Boolean(customer?.token)}
        onLogin={() => setAuthOpen(true)}
        forceOpen={fpModalForce}
        onForceClose={() => setFpModalForce(false)}
      />
      <DeliveryStoreHeader
        catalog={catalog}
        fulfillmentModes={fulfillmentModes}
        accountSlot={<DeliveryAccountBar slug={slug} variant="header" />}
      />

      <div className="delivery-shell">
        <div className="delivery-layout">
          <div className="delivery-main">
            {closed ? (
              <StoreClosedHoursCard
                title="Loja fechada"
                copy={schedulesWhileClosed
                  ? (catalog.scheduling.mode === SCHEDULING_MODES.SCHEDULED_ONLY
                    ? 'Você já pode fazer sua encomenda e escolher a data e o horário.'
                    : 'Agora só os produtos sob encomenda podem ser pedidos, com data e horário marcados.')
                  : 'Você pode ver o cardápio, mas não é possível enviar pedido agora.'}
                scheduleRows={scheduleRows}
                variant="delivery"
              />
            ) : null}

            {!query.trim() && firstPurchase.potentiallyEligible && firstPurchase.offer?.showBanner ? (
              <FirstPurchaseBannerView offer={firstPurchase.offer} color={brandColor} onOpen={() => setFpModalForce(true)} />
            ) : null}
            {!query.trim() && !(firstPurchase.potentiallyEligible && firstPurchase.offer?.showBanner) ? (
              <LoyaltyMenuBanner
                program={loyalty.program}
                progress={loyalty.progress}
                loggedIn={Boolean(customer?.token)}
                onOpenCard={() => navigate(`/delivery/${encodeURIComponent(slug)}/conta/pedidos`)}
                onLogin={() => setAuthOpen(true)}
              />
            ) : null}

            <DeliveryStickyTop catalog={catalog} query={query} onQueryChange={setQuery} />

            {!query.trim() && navCategories.length > 0 ? (
              <DeliveryCategoryNav
                categories={navCategories}
                activeId={activeId}
                onSelect={scrollToCategory}
              />
            ) : null}

            {hasBothKinds ? (
              <div className="delivery-schedule-filters" role="group" aria-label="Filtrar por disponibilidade">
                {AVAILABILITY_FILTERS.map((filter) => (
                  <button key={filter.value} type="button" aria-pressed={activeFilter === filter.value} onClick={() => setAvailabilityFilter(filter.value)}>
                    {filter.label}
                  </button>
                ))}
              </div>
            ) : null}

            {!query.trim() && activeFilter === 'ALL' ? <DeliveryFeaturedRow products={featuredProducts} categoryNameByProduct={categoryNameByProduct} isDisabled={productClosed} onOpen={openProduct} /> : null}
            {!query.trim() ? <DeliveryPromoBanners banners={promoBanners} /> : null}

            <main className="delivery-menu-content">
              {filteredCategories.length === 0 ? (
                <div className="delivery-empty-state">
                  <Typography className="delivery-empty-title">
                    {query.trim() ? 'Nenhum produto encontrado' : 'Cardápio vazio'}
                  </Typography>
                  <Typography className="delivery-empty-copy">
                    {query.trim()
                      ? 'Tente outro termo ou limpe a busca.'
                      : 'Esta loja ainda não publicou itens para delivery.'}
                  </Typography>
                </div>
              ) : (
                filteredCategories.map((category, categoryIndex) => (
                  <section
                    key={category.id}
                    id={`delivery-cat-${category.id}`}
                    data-category-id={category.id}
                    className="delivery-menu-section"
                  >
                    <div className="delivery-section-head">
                      <h2 className="delivery-section-title">
                        {category.parentName ? `${category.parentName} · ${category.name}` : category.name}
                      </h2>
                      <span className="delivery-section-count">
                        {category.products.length}
                        {' '}
                        {category.products.length === 1 ? 'item' : 'itens'}
                      </span>
                    </div>
                    <div className="delivery-product-grid">
                      {category.products.map((product, productIndex) => (
                        <DeliveryProductCard
                          key={product.id}
                          product={product}
                          categoryName={categoryLabelForIcon(category)}
                          disabled={productClosed(product)}
                          onOpen={openProduct}
                          priority={categoryIndex === 0 && productIndex < 3}
                        />
                      ))}
                    </div>
                  </section>
                ))
              )}
            </main>
            <WeperPlatformPromo note={WEPER_PLATFORM_NOTE_DELIVERY} spaced />
          </div>

          {isDesktop ? (
            <aside className="delivery-aside" aria-label="Seu pedido">
              <div className="delivery-aside-card">
                <Typography className="delivery-aside-title" component="h2">Seu pedido</Typography>
                <DeliveryCartPanel
                  items={cart.items}
                  totals={totals}
                  deliveryFeeText={quotedPricing ? 'Calculada no endereço' : ''}
                  closed={cartClosed}
                  notice={cartNotice}
                  maxQuantityFor={cartMaxQuantity}
                  recommendationSlot={cartRecommendations}
                  showContinue={false}
                  promoLines={fpCartLines}
                  totalOverride={fpApplied ? displayTotal : null}
                  loyaltySlot={(
                    <>
                    <FirstPurchaseCartSection
                      firstPurchase={firstPurchase}
                      preview={fpPreview}
                      color={brandColor}
                      loggedIn={Boolean(customer?.token)}
                      manualApplied={fpManual}
                      onToggleManual={setFpManual}
                      onLogin={() => setAuthOpen(true)}
                    />
                    <LoyaltyCartSection
                      program={loyalty.program}
                      progress={loyalty.progress}
                      paidSubtotal={totals.subtotal}
                      selectedRewardId={loyaltyRewardId}
                      onSelect={selectLoyaltyReward}
                      loggedIn={Boolean(customer?.token)}
                      onLogin={() => setAuthOpen(true)}
                    />
                    </>
                  )}
                  onQuantity={(key, quantity) => setCart((prev) => updateCartQuantity(prev, key, quantity))}
                  onRemove={(key) => setCart((prev) => removeCartItem(prev, key))}
                  onClear={() => { clearCart(slug); setCart({ items: [] }); }}
                  onCheckout={beginCheckout}
                />
              </div>
            </aside>
          ) : null}
        </div>
      </div>

      {!isDesktop ? (
        <DeliveryCartBar
          itemCount={totals.itemCount}
          total={displayTotal}
          onOpen={() => setCartOpen(true)}
        />
      ) : null}

      <DeliveryBottomNav
        slug={slug}
        active="menu"
        hasSession={Boolean(customer)}
        lastOrderToken={lastOrder?.token || ''}
        onAccount={() => {
          if (!customer) {
            setAuthOpen(true);
            return;
          }
          navigate(`/delivery/${encodeURIComponent(slug)}/conta`);
        }}
      />

      <Snackbar
        open={toast.open}
        autoHideDuration={2200}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        message={toast.message}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        sx={{
          top: {
            xs: 'calc(16px + env(safe-area-inset-top, 0px))',
            sm: 'calc(24px + env(safe-area-inset-top, 0px))',
          },
        }}
      />

      <Dialog
        open={Boolean(selected)}
        onClose={closeProduct}
        fullWidth
        maxWidth="sm"
        fullScreen={isMobile}
        className="delivery-product-dialog"
        PaperProps={{ className: isMobile ? 'delivery-sheet-paper' : undefined }}
      >
        {selected ? (
          <>
            <div className="delivery-sheet-media">
              {isUserProvidedImage(selected.image) ? (
                <img src={resolveDeliveryImage(selected.image)} alt={selected.name} loading="lazy" />
              ) : (
                <MenuItemPlaceholder
                  categoryName={categoryNameByProduct.get(selected.id)}
                  productName={selected.name}
                />
              )}
            </div>
            <DialogTitle className="delivery-sheet-title">{selected.name}</DialogTitle>
            <DialogContent key={selected.id} className="delivery-sheet-content">
              {selected.observation ? (
                <Typography className="delivery-sheet-desc">{selected.observation}</Typography>
              ) : null}
              {productTags(selected).length > 0 ? (
                <div className="delivery-product-tags" style={{ marginBottom: 12 }}>
                  {productTags(selected).map((tag) => (
                    <span key={tag} className="delivery-product-tag">{tag}</span>
                  ))}
                </div>
              ) : null}
              <Typography className="delivery-sheet-price">
                {selectedVariations.some((variation) => String(variation.id) === String(draftVariationId))
                  ? formatCurrency(selectedVariations.find((variation) => String(variation.id) === String(draftVariationId)).price)
                  : highestPrices(selected).length
                    ? `A partir de ${formatCurrency(fromPrice(selected))}`
                    : formatProductPrice(selected, formatCurrency)}
              </Typography>
              {selected.scheduleLeadMinutes != null ? (
                <div className="delivery-schedule-note">
                  <ScheduleBadge leadMinutes={selected.scheduleLeadMinutes} />
                  <div>{MADE_TO_ORDER_NOTICE}</div>
                </div>
              ) : null}
              {selectedWeights ? (
                <WeightStepper
                  steps={selectedWeights}
                  value={draftVariationId}
                  onChange={setDraftVariationId}
                  formatCurrency={formatCurrency}
                />
              ) : null}
              {selectedVariations.length > 0 && !selectedWeights ? (
                <Box sx={{ mb: 1.5 }}>
                  <Typography variant="subtitle2">Escolha uma variação</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                    A escolha é obrigatória para pedir.
                  </Typography>
                  <RadioGroup
                    value={draftVariationId}
                    onChange={(event) => setDraftVariationId(event.target.value)}
                  >
                    {selectedVariations.map((variation) => (
                      <FormControlLabel
                        key={variation.id}
                        value={String(variation.id)}
                        control={<Radio />}
                        label={`${variation.name} — ${formatCurrency(variation.price)}`}
                      />
                    ))}
                  </RadioGroup>
                </Box>
              ) : null}
              <MandatoryChoiceList
                groups={selected.mandatoryGroups || []}
                selections={draftSelections}
                onChange={(groupId, ids) => setDraftSelections((prev) => ({ ...prev, [groupId]: ids }))}
                formatCurrency={formatCurrency}
              />
              {(selected.extras || []).length > 0 ? (
                <Box sx={{ mb: 1 }}>
                  <Typography variant="subtitle2">Adicionais</Typography>
                  {(selected.extras || []).map((extra) => (
                    <FormControlLabel
                      key={extra.id}
                      control={(
                        <Checkbox
                          checked={Boolean(draftExtras[extra.id])}
                          onChange={() => setDraftExtras((prev) => ({ ...prev, [extra.id]: !prev[extra.id] }))}
                        />
                      )}
                      label={`${extra.name} (+${formatCurrency(extra.price)})`}
                    />
                  ))}
                </Box>
              ) : null}
              <TextField
                fullWidth
                label="Observações"
                value={draftObs}
                onChange={(e) => setDraftObs(e.target.value)}
                sx={{ mt: 2 }}
              />
              <Box className="delivery-sheet-qty" sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 2 }}>
                {selectedWeights ? <Typography variant="subtitle2" sx={{ mr: 'auto' }}>Unidades</Typography> : null}
                <IconButton onClick={() => setDraftQty((qty) => Math.max(1, qty - 1))} aria-label="Diminuir quantidade">
                  <RemoveIcon />
                </IconButton>
                {selected.scheduleLeadMinutes != null ? (
                  <QuantityInput value={draftQty} max={scheduledMaxQuantity} onChange={setDraftQty} label="Quantidade" />
                ) : <Typography aria-live="polite">{draftQty}</Typography>}
                <IconButton onClick={() => setDraftQty((qty) => Math.min(selected.scheduleLeadMinutes != null ? scheduledMaxQuantity : READY_MAX_QUANTITY, qty + 1))} aria-label="Aumentar quantidade">
                  <AddIcon />
                </IconButton>
              </Box>
              {draftParent ? null : (
                <DeliveryRecommendations
                  title="Combina com"
                  subtitle="Aproveite e complete seu pedido."
                  products={recommended.forProduct}
                  categoryNameByProduct={categoryNameByProduct}
                  onAdd={(product) => addRecommended(product, 'PRODUCT_DETAILS')}
                  onSeen={(ids) => recommended.seen(ids, 'PRODUCT_DETAILS')}
                />
              )}
            </DialogContent>
            <DialogActions className="delivery-sheet-actions">
              <Button onClick={closeProduct}>{draftParent ? 'Voltar' : 'Cancelar'}</Button>
              <Button
                variant="contained"
                onClick={addSelected}
                disabled={(selectedVariations.length > 0 && !draftVariationId) || !mandatoryReady(selected, draftSelections)}
              >
                Adicionar ao carrinho
                {' · '}
                {formatCurrency(selectedTotal)}
              </Button>
            </DialogActions>
          </>
        ) : null}
      </Dialog>

      <Dialog open={cartOpen} onClose={() => setCartOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Seu pedido</DialogTitle>
        <DialogContent>
          <DeliveryCartPanel
            items={cart.items}
            totals={totals}
            deliveryFeeText={quotedPricing ? 'Calculada no endereço' : ''}
            closed={cartClosed}
            notice={cartNotice}
            maxQuantityFor={cartMaxQuantity}
            recommendationSlot={cartRecommendations}
            onQuantity={(key, quantity) => setCart((prev) => updateCartQuantity(prev, key, quantity))}
            onRemove={(key) => setCart((prev) => removeCartItem(prev, key))}
            onClear={() => { clearCart(slug); setCart({ items: [] }); }}
            onContinue={() => setCartOpen(false)}
            onCheckout={beginCheckout}
            promoLines={fpCartLines}
            totalOverride={fpApplied ? displayTotal : null}
            loyaltySlot={(
              <>
              <FirstPurchaseCartSection
                firstPurchase={firstPurchase}
                preview={fpPreview}
                color={brandColor}
                loggedIn={Boolean(customer?.token)}
                manualApplied={fpManual}
                onToggleManual={setFpManual}
                onLogin={() => setAuthOpen(true)}
              />
              <LoyaltyCartSection
                program={loyalty.program}
                progress={loyalty.progress}
                paidSubtotal={totals.subtotal}
                selectedRewardId={loyaltyRewardId}
                onSelect={selectLoyaltyReward}
                loggedIn={Boolean(customer?.token)}
                onLogin={() => setAuthOpen(true)}
              />
              </>
            )}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={checkoutOpen} onClose={() => setCheckoutOpen(false)} fullWidth maxWidth="sm" className="delivery-checkout-dialog">
        <DialogTitle className="delivery-checkout-title">
          <span>Finalizar pedido</span>
          <span className="delivery-checkout-title-end">
            <strong className="delivery-checkout-title-total">{formatCurrency(checkoutChargeTotal)}</strong>
            <IconButton className="delivery-checkout-close" aria-label="Fechar" size="small" onClick={() => setCheckoutOpen(false)}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </span>
        </DialogTitle>
        <DialogContent className="delivery-checkout-content">
          {!customer ? (
            <Alert
              severity="info"
              sx={{ mb: 2 }}
              action={(
                <Button
                  color="inherit"
                  size="small"
                  onClick={() => {
                    setPendingCheckout(true);
                    setAuthOpen(true);
                  }}
                >
                  Informar
                </Button>
              )}
            >
              Informe seu WhatsApp e seu nome para finalizar. Depois você escolhe entrega ou retirada.
            </Alert>
          ) : null}
          {customer ? (
            <>
          {fulfillmentModes.length > 1 ? (
            <FormControl className="delivery-checkout-section">
              <Typography variant="subtitle2" className="delivery-checkout-section-title">Como você recebe</Typography>
              <RadioGroup
                row
                className="delivery-checkout-modes"
                value={checkout.fulfillment}
                onChange={(e) => {
                  const fulfillment = e.target.value;
                  setCheckout((prev) => ({
                    ...prev,
                    fulfillment,
                    ...defaultCheckoutPayment(catalog, fulfillment),
                    changeFor: '',
                  }));
                }}
              >
                {fulfillmentModes.includes('DELIVERY') ? (
                  <FormControlLabel className="delivery-choice delivery-mode-card" value="DELIVERY" control={<Radio />} label="Entrega" />
                ) : null}
                {fulfillmentModes.includes('PICKUP') ? (
                  <FormControlLabel className="delivery-choice delivery-mode-card" value="PICKUP" control={<Radio />} label="Retirada" />
                ) : null}
              </RadioGroup>
            </FormControl>
          ) : null}
          {!deliverySelected ? (
            <Box className="delivery-pickup-address">
              <span className="delivery-pickup-address__icon" aria-hidden="true">
                <StorefrontOutlinedIcon fontSize="small" />
              </span>
              <span className="delivery-pickup-address__text">
                <Typography component="strong" className="delivery-pickup-address__title">
                  {catalog?.storeName ? `Retirada no balcão • ${catalog.storeName}` : 'Retirada no balcão'}
                </Typography>
                <Typography component="span" className="delivery-pickup-address-text">
                  {pickupAddress || 'Retirada no local não precisa de bairro.'}
                </Typography>
              </span>
            </Box>
          ) : null}
          <div data-checkout-section="contact" />
          {contactSummaryOnly ? (
            <Box className="delivery-contact-summary">
              <div className="delivery-contact-summary__text">
                <span className="delivery-contact-summary__label">Pedido em nome de</span>
                <strong className="delivery-contact-summary__name">{checkout.customerName.trim()}</strong>
                <span className="delivery-contact-summary__phone">{checkout.customerPhone}</span>
              </div>
              <Button size="small" onClick={() => setEditContact(true)} aria-label="Alterar nome e telefone">
                Alterar
              </Button>
            </Box>
          ) : (
          <>
          <Typography variant="subtitle2" className="delivery-checkout-section-title">Seus dados</Typography>
          <TextField fullWidth label="Nome" sx={{ mb: 1.5 }} value={checkout.customerName} onChange={(e) => setCheckout((prev) => ({ ...prev, customerName: e.target.value }))} />
          <TextField
            fullWidth
            label="Telefone"
            sx={{ mb: 1.5 }}
            value={checkout.customerPhone}
            inputProps={{ inputMode: 'tel', maxLength: 15 }}
            placeholder="(11) 98888-8888"
            onChange={(e) => setCheckout((prev) => ({
              ...prev,
              customerPhone: formatPhoneInput(e.target.value),
            }))}
          />
          </>
          )}
          <div data-checkout-section="address" />
          {deliverySelected ? (
            catalog?.usesNeighborhoodPricing && !distancePricing ? (
              <Box sx={{ mb: 2 }}>
                {serviceAddress?.neighborhood ? (
                  <>
                  <Box className="delivery-saved-address">
                    <span className="delivery-saved-address__icon" aria-hidden="true">
                      <PlaceOutlinedIcon fontSize="small" />
                    </span>
                    <span className="delivery-saved-address__text">
                      <span className="delivery-saved-address__label">Endereço de entrega</span>
                      <strong className="delivery-saved-address__line">
                        {[serviceAddress.street, serviceAddress.number].filter(Boolean).join(', ')}
                        {serviceAddress.neighborhood ? ` — ${serviceAddress.neighborhood}` : ''}
                      </strong>
                      <span className="delivery-saved-address__fee">
                        {deliveryCoverageLabel(
                          serviceAddress.neighborhood,
                          ifoodFreight && !storeFeeQuote ? null : (openArea ? flatFee : serviceAddress.effectiveFee),
                          formatCurrency,
                        )}
                      </span>
                    </span>
                    <Button size="small" onClick={() => setAddressGateOpen(true)} aria-label="Trocar endereço">Trocar</Button>
                  </Box>
                  {ifoodFreight ? <Box sx={{ mt: 1.5 }}>{freightNotice}</Box> : null}
                  </>
                ) : (
                  <Button variant="outlined" onClick={() => setAddressGateOpen(true)}>
                    Cadastrar endereço de entrega
                  </Button>
                )}
              </Box>
            ) : (
            <>
              {ifoodFreight ? freightNotice : distancePricing ? (
                <Alert severity={distanceQuote?.status === 'AVAILABLE' ? 'success' : distanceQuote ? 'warning' : 'info'} sx={{ mb: 1.5 }}>
                  {quotingDistance ? 'Calculando a distância pelas ruas...' : (distanceQuote?.message || 'Informe o endereço para calcular a taxa.')}
                  {distanceQuote?.status === 'AVAILABLE'
                    ? ` Distância: ${String(distanceQuote.distanceKm).replace('.', ',')} km. Taxa: ${formatCurrency(distanceQuote.deliveryFee)}.`
                    : ''}
                  {distanceQuote?.attribution ? ` ${distanceQuote.attribution}` : ''}
                </Alert>
              ) : openArea ? (
                <Alert severity="info" sx={{ mb: 1.5 }}>
                  {allNeighborhoodsFeeLabel(flatFee, formatCurrency)}
                </Alert>
              ) : null}
              {addresses.length > 0 && checkout.addressId && !addressPickerOpen
                && addresses.some((item) => String(item.id) === String(checkout.addressId)) ? (
                (() => {
                  const chosen = addresses.find((item) => String(item.id) === String(checkout.addressId));
                  return (
                    <Box className="delivery-saved-address">
                      <span className="delivery-saved-address__icon" aria-hidden="true">
                        <PlaceOutlinedIcon fontSize="small" />
                      </span>
                      <span className="delivery-saved-address__text">
                        <span className="delivery-saved-address__label">Endereço salvo</span>
                        <strong className="delivery-saved-address__line">
                          {`${chosen.street}, ${chosen.number} — ${chosen.neighborhood}`}
                        </strong>
                      </span>
                      <Button size="small" onClick={() => setAddressPickerOpen(true)} aria-label="Trocar endereço">Trocar</Button>
                    </Box>
                  );
                })()
              ) : addresses.length > 0 ? (
                <FormControl sx={{ mb: 1.5 }}>
                  <Typography variant="subtitle2">Endereço de entrega</Typography>
                  <RadioGroup
                    className="delivery-checkout-addresses"
                    value={checkout.addressId || ''}
                    onChange={(e) => {
                      const value = e.target.value;
                      const selectedAddress = addresses.find((item) => String(item.id) === value);
                      lastLookedUpCep.current = '';
                      if (value) setAddressPickerOpen(false);
                      setCheckout((prev) => ({
                        ...prev,
                        addressId: value,
                        saveAddress: !value,
                        postalCode: formatCepInput(selectedAddress?.postalCode || ''),
                        street: selectedAddress?.street || '',
                        number: selectedAddress?.number || '',
                        complement: selectedAddress?.complement || '',
                        neighborhood: selectedAddress?.neighborhood || '',
                        city: selectedAddress?.city || '',
                        state: selectedAddress?.state || '',
                        reference: selectedAddress?.reference || '',
                      }));
                    }}
                  >
                    {addresses.map((address) => (
                      <FormControlLabel
                        className="delivery-choice"
                        key={address.id}
                        value={String(address.id)}
                        control={<Radio />}
                        label={`${address.street}, ${address.number} — ${address.neighborhood}`}
                      />
                    ))}
                    <FormControlLabel className="delivery-choice" value="" control={<Radio />} label="Cadastrar outro endereço" />
                  </RadioGroup>
                </FormControl>
              ) : (
                <Typography variant="subtitle2" sx={{ mb: 1.5 }}>Cadastre o endereço de entrega</Typography>
              )}
              {!checkout.addressId ? (
                <>
                  <TextField
                    fullWidth
                    label="CEP"
                    sx={{ mb: 1.5 }}
                    value={checkout.postalCode}
                    placeholder="00000-000"
                    helperText={cepLookup.message || 'Digite o CEP para preencher o endereço'}
                    error={cepLookup.status === 'error'}
                    inputProps={{ inputMode: 'numeric', maxLength: 9 }}
                    InputProps={{
                      endAdornment: cepLookup.status === 'loading' ? (
                        <InputAdornment position="end">
                          <CircularProgress size={18} />
                        </InputAdornment>
                      ) : null,
                    }}
                    onChange={(e) => {
                      lastLookedUpCep.current = '';
                      const postalCode = formatCepInput(e.target.value);
                      setCheckout((prev) => {
                        const cepChanged = cepDigits(prev.postalCode) !== cepDigits(postalCode);
                        return {
                          ...prev,
                          postalCode,
                          addressId: '',
                          ...(cepChanged ? {
                            street: '',
                            neighborhood: '',
                            city: '',
                            state: '',
                            number: '',
                            complement: '',
                            reference: '',
                          } : {}),
                        };
                      });
                    }}
                  />
                  <TextField fullWidth label="Rua" sx={{ mb: 1.5 }} value={checkout.street} onChange={(e) => setCheckout((prev) => ({ ...prev, street: e.target.value, addressId: '' }))} />
                  <Box className="delivery-checkout-split">
                    <TextField label="Número" value={checkout.number} onChange={(e) => setCheckout((prev) => ({ ...prev, number: e.target.value, addressId: '' }))} />
                    <TextField label="Complemento" value={checkout.complement} onChange={(e) => setCheckout((prev) => ({ ...prev, complement: e.target.value, addressId: '' }))} />
                  </Box>
                  <TextField fullWidth label="Bairro" sx={{ mb: 1.5 }} value={checkout.neighborhood} onChange={(e) => setCheckout((prev) => ({ ...prev, neighborhood: e.target.value, addressId: '' }))} />
                  <Box className="delivery-checkout-split delivery-checkout-split--city">
                    <TextField label="Cidade" value={checkout.city} onChange={(e) => setCheckout((prev) => ({ ...prev, city: e.target.value, addressId: '' }))} />
                    <TextField
                      label="UF"
                      value={checkout.state}
                      inputProps={{ maxLength: 2 }}
                      onChange={(e) => setCheckout((prev) => ({
                        ...prev,
                        state: e.target.value.toUpperCase().slice(0, 2),
                        addressId: '',
                      }))}
                    />
                  </Box>
                  <TextField fullWidth label="Referência" sx={{ mb: 1.5 }} value={checkout.reference} onChange={(e) => setCheckout((prev) => ({ ...prev, reference: e.target.value, addressId: '' }))} />
                  <FormControlLabel
                    control={(
                      <Radio
                        checked={Boolean(checkout.saveAddress)}
                        onClick={() => setCheckout((prev) => ({ ...prev, saveAddress: !prev.saveAddress }))}
                      />
                    )}
                    label="Salvar este endereço na minha conta"
                    sx={{ mb: 1.5 }}
                  />
                </>
              ) : null}
            </>
            )
          ) : null}
          <div data-checkout-section="schedule" />
          {cartNeedsSchedule ? (
            <DeliverySchedulePicker
              slug={slug}
              fulfillment={checkout.fulfillment}
              items={cart.items}
              value={schedule}
              onChange={setSchedule}
              reloadKey={scheduleReloadKey}
            />
          ) : null}
          <div data-checkout-section="payment" />
          <DeliveryPaymentGroups
            checkout={checkout}
            onChange={setCheckout}
            onlinePixEnabled={Boolean(catalog?.onlinePixEnabled)}
            manualPixEnabled={Boolean(catalog?.manualPixEnabled)}
            onlineCardEnabled={Boolean(catalog?.onlineCardEnabled)}
            onlinePaymentProvider={catalog?.onlinePaymentProvider || 'MERCADOPAGO'}
            acceptPayOnFulfillment={channelPaymentOptions(catalog, checkout.fulfillment).showPayOnFulfillment}
            acceptPrepaid={channelPaymentOptions(catalog, checkout.fulfillment).prepaid}
            fulfillment={checkout.fulfillment}
            total={checkoutChargeTotal}
            onlineNudgeShown={onlineNudgeShown}
            onOnlineNudgeShown={() => setOnlineNudgeShown(true)}
          />
          <Box className="delivery-checkout-summary">
            {cartNeedsSchedule && schedule ? (
              <ScheduleSummary pickup={!deliverySelected} isoDate={schedule.date} time={schedule.time} />
            ) : null}
            <Box className="delivery-line"><span>Produtos</span><span>{formatCurrency(totals.subtotal)}</span></Box>
            {fpApplied && Number(fpPreview.discount) > 0 ? (
              <Box className="delivery-line"><span>Desconto primeira compra</span><span>− {formatCurrency(fpPreview.discount)}</span></Box>
            ) : null}
            {fpApplied && Number(fpPreview.deliveryDiscount) > 0 ? (
              <Box className="delivery-line"><span>Desconto na entrega (primeira compra)</span><span>− {formatCurrency(fpPreview.deliveryDiscount)}</span></Box>
            ) : null}
            {fpApplied && fpPreview.rewardProductName ? (
              <Box className="delivery-line"><span>Brinde primeira compra · {fpPreview.rewardProductName}</span><span>R$ 0,00</span></Box>
            ) : null}
            {selectedLoyaltyReward ? (
              <Box className="delivery-line">
                <span>Brinde fidelidade · {selectedLoyaltyReward.productName}</span>
                <span><s>{formatCurrency(selectedLoyaltyReward.originalPrice)}</s> R$ 0,00</span>
              </Box>
            ) : null}
            <FreeShippingHint progress={totals.freeShipping} />
            <Box className="delivery-line">
              <span>Entrega</span>
              <span>
                {freeShipping
                  ? 'Grátis'
                  : deliverySelected && quotedPricing && !freightReady
                    ? 'A calcular'
                    : formatCurrency(totals.deliveryFee)}
              </span>
            </Box>
            {platformFeeEligible ? (
              <ServiceFeeLine amount={platformFeeAmount} />
            ) : null}
            <Box className="delivery-checkout-total-main">
              <span>Total</span>
              <strong>{formatCurrency(checkoutChargeTotal)}</strong>
            </Box>
          </Box>
            </>
          ) : null}
        </DialogContent>
        <DialogActions className="delivery-checkout-actions">
          {offersNotice ? <p className="delivery-offers-notice">{offersNotice}</p> : null}
          <Button className="delivery-checkout-confirm" variant="contained" fullWidth disabled={submitting} aria-disabled={submitting || checkoutIncomplete} onClick={submitOrder}>
            {submitting ? 'Enviando...' : 'Confirmar pedido'}
          </Button>
        </DialogActions>
      </Dialog>
      <CheckoutNotice notice={checkoutNotice} onClose={() => setCheckoutNotice(null)} onClosed={showCheckoutSection} />
      <ManualPixCheckout
        open={manualPixOpen}
        orderCode={manualPixOrder?.displayCode || manualPixOrder?.id}
        payment={manualPixOrder?.manualPixPayment}
        slug={slug}
        orderId={manualPixOrder?.id}
        publicToken={manualPixOrder?.publicToken}
        storePhone={manualPixOrder?.storePhone}
        onClose={() => {
          const token = manualPixOrder?.publicToken;
          setManualPixOpen(false);
          if (token) navigate(`/delivery/pedido/${token}`, { state: { slug, order: manualPixOrder } });
        }}
        onReported={(next) => {
          const token = manualPixOrder?.publicToken;
          const order = {
            ...manualPixOrder,
            manualPixPayment: next,
            paymentStatus: next?.financialStatus,
          };
          setManualPixOrder(order);
          setManualPixOpen(false);
          if (token) navigate(`/delivery/pedido/${token}`, { state: { slug, order } });
        }}
      />
      <DeliveryPixCheckout
        open={pixOpen}
        payment={pixPayment}
        error={pixError}
        creating={pixCreating}
        provider={catalog?.onlinePaymentProvider || 'MERCADOPAGO'}
        onClose={() => setPixOpen(false)}
        onPaid={(paid) => {
          clearCart(slug);
          setCart({ items: [] });
          setPixOpen(false);
          const token = paid?.publicToken || pixPayment?.publicToken;
          if (token) {
            navigate(`/delivery/pedido/${token}`, { state: { slug } });
          }
        }}
        onRetry={async () => {
          if (!pixPayment?.orderId) return;
          await chargePix(pixPayment.orderId, pixPayment.publicToken);
        }}
      />
      {serviceFeeDialog}
      <DeliveryCardCheckout
        open={cardOpen}
        slug={slug}
        orderId={cardOrder?.orderId}
        orderCode={cardOrder?.orderCode}
        amount={cardOrder?.amount}
        serviceFee={cardOrder?.platformFeeAmount}
        publicKey={
          catalog?.onlinePaymentProvider === 'PAGBANK'
            ? catalog?.pagbankPublicKey
            : catalog?.onlinePaymentProvider === 'ASAAS'
              ? catalog?.asaasPublicKey
              : catalog?.mercadoPagoPublicKey
        }
        provider={catalog?.onlinePaymentProvider || 'MERCADOPAGO'}
        asaasEnvironment={catalog?.asaasEnvironment || 'prod'}
        payerEmail={customer?.email}
        onClose={() => setCardOpen(false)}
        onApproved={() => {
          clearCart(slug);
          setCart({ items: [] });
          setCardOpen(false);
          if (cardOrder?.publicToken) {
            navigate(`/delivery/pedido/${cardOrder.publicToken}`, { state: { slug } });
          }
        }}
        onChooseOther={() => {
          setCardOpen(false);
          setCheckoutOpen(true);
        }}
      />
      <DeliveryAuthDialog
        open={authOpen}
        purpose={pendingCheckout ? 'checkout' : undefined}
        onClose={() => {
          setAuthOpen(false);
          setPendingCheckout(false);
        }}
        onAuthenticated={(next) => {
          setCustomer(next);
          setAuthOpen(false);
          if (pendingCheckout) {
            setPendingCheckout(false);
            openAuthenticatedCheckout();
          }
        }}
      />
      <DeliveryAddressGate
        open={addressGateOpen}
        onClose={() => {
          checkoutAfterAddressRef.current = false;
          setAddressGateOpen(false);
        }}
        onConfirm={acceptServiceAddress}
        slug={slug}
        catalog={catalog}
        addresses={addresses}
        initial={serviceAddress}
      />
    </Box>
  );
}
