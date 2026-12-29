const STORAGE_KEY = 'weper.delivery.customer.session';
const DEVICE_KEY = 'weper.delivery.customer.device';

/** O que este aparelho lembra: último nome e WhatsApp usados e as chaves que liberam os dados salvos nele. */
function readDevice() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(DEVICE_KEY) || '{}') || {};
    return { last: parsed.last || null, keys: parsed.keys || {}, tokens: parsed.tokens || {} };
  } catch {
    return { last: null, keys: {}, tokens: {} };
  }
}

function writeDevice(device) {
  window.localStorage.setItem(DEVICE_KEY, JSON.stringify(device));
}

export function lastDeliveryCustomer() {
  if (typeof window === 'undefined') return null;
  return readDevice().last || readDeliveryCustomerSession();
}

/** Provas de que este aparelho já era deste número. Vão só para a API, nunca para a tela. */
export function deliveryDeviceProof(phone) {
  if (typeof window === 'undefined') return {};
  const device = readDevice();
  const session = readDeliveryCustomerSession();
  const legacyToken = session?.phone === phone && !session.deviceKey ? session.token : device.tokens[phone];
  return {
    ...(device.keys[phone] ? { deviceKey: device.keys[phone] } : {}),
    ...(legacyToken ? { previousToken: legacyToken } : {}),
  };
}

export function readDeliveryCustomerSession() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getDeliveryCustomerToken() {
  return readDeliveryCustomerSession()?.token || null;
}

export function saveDeliveryCustomerSession(session) {
  if (typeof window === 'undefined' || !session?.token) return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
    token: session.token,
    id: session.id,
    name: session.name,
    email: session.email,
    phone: session.phone,
    ...(session.deviceKey ? { deviceKey: session.deviceKey } : {}),
  }));
  if (session.deviceKey && session.phone) {
    const device = readDevice();
    device.last = { name: session.name, phone: session.phone };
    device.keys[session.phone] = session.deviceKey;
    delete device.tokens[session.phone];
    writeDevice(device);
  }
  window.dispatchEvent(new Event('weper-delivery-customer-changed'));
}

/** Sessão vencida deixa nome e WhatsApp prontos para voltar com um toque. Em "Sair", `forget` limpa o preenchimento. */
export function clearDeliveryCustomerSession({ forget = false } = {}) {
  if (typeof window === 'undefined') return;
  const session = readDeliveryCustomerSession();
  if (session?.phone) {
    const device = readDevice();
    device.last = forget ? null : { name: session.name, phone: session.phone };
    // Conta antiga, com senha: guarda a prova para os endereços continuarem aparecendo aqui.
    if (!session.deviceKey) device.tokens[session.phone] = session.token;
    writeDevice(device);
  }
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event('weper-delivery-customer-changed'));
}
