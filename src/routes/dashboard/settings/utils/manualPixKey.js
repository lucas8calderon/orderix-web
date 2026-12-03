const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,24}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const MANUAL_PIX_KEY_TYPES = [
  { id: 'RANDOM', label: 'Chave aleatória' },
  { id: 'CPF', label: 'CPF' },
  { id: 'CNPJ', label: 'CNPJ' },
  { id: 'EMAIL', label: 'E-mail' },
  { id: 'PHONE', label: 'Telefone' },
];

export function maskPixKey(type, value) {
  const raw = String(value || '');
  if (type === 'CPF') return maskCpf(raw);
  if (type === 'CNPJ') return maskCnpj(raw);
  if (type === 'PHONE') return maskPhone(raw);
  if (type === 'EMAIL') return raw.trim().slice(0, 77);
  return maskRandom(raw);
}

export function pixKeyPlaceholder(type) {
  if (type === 'CPF') return '000.000.000-00';
  if (type === 'CNPJ') return '00.000.000/0000-00';
  if (type === 'EMAIL') return 'financeiro@sualoja.com.br';
  if (type === 'PHONE') return '(11) 98888-7777';
  return '00000000-0000-0000-0000-000000000000';
}

export function pixKeyError(type, value) {
  const text = String(value || '').trim();
  if (!text) return 'Informe a chave Pix.';
  if (type === 'CPF' && !validCpf(text)) return 'CPF inválido.';
  if (type === 'CNPJ' && !validCnpj(text)) return 'CNPJ inválido.';
  if (type === 'EMAIL' && !EMAIL.test(text.toLowerCase())) return 'E-mail inválido.';
  if (type === 'PHONE' && !validPhone(text)) return 'Telefone inválido. Use DDD e número.';
  if (type === 'RANDOM' && !isRandomKey(text)) return 'A chave aleatória precisa ser um UUID.';
  return '';
}

function maskRandom(value) {
  const raw = String(value || '').trim().slice(0, 36);
  const compact = raw.toLowerCase().replace(/[^0-9a-f]/g, '');
  if (compact.length === 32 && !raw.includes('-')) {
    return `${compact.slice(0, 8)}-${compact.slice(8, 12)}-${compact.slice(12, 16)}-${compact.slice(16, 20)}-${compact.slice(20)}`;
  }
  return raw;
}

function isRandomKey(value) {
  const text = String(value || '').trim().toLowerCase();
  return UUID.test(text) || /^[0-9a-f]{32}$/.test(text);
}

export function resolveDeliveryCheckoutMode(value) {
  if (value === 'MANUAL_PIX' || value === 'DISABLED' || value === 'ONLINE') return value;
  return 'ONLINE';
}

export function manualPixSaveError(settings) {
  if (settings?.deliveryCheckoutMode !== 'MANUAL_PIX') return '';
  const keyError = pixKeyError(settings.manualPixKeyType || 'RANDOM', settings.manualPixKey);
  if (keyError) return keyError;
  const name = String(settings.manualPixBeneficiaryName || '').trim();
  if (name.length < 2) return 'Informe o nome do beneficiário.';
  if (!settings.manualPixTermsAccepted) {
    return 'Marque a caixa "Estou ciente de que os pagamentos realizados por Pix manual precisam ser conferidos e confirmados pelo meu estabelecimento."';
  }
  return '';
}

function maskCpf(value) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  return digits
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

function maskCnpj(value) {
  const compact = value.replace(/[.\-/\s]/g, '').toUpperCase().slice(0, 14);
  if (/[A-Z]/.test(compact)) return compact;
  const digits = compact.replace(/\D/g, '').slice(0, 14);
  return digits
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}

function maskPhone(value) {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('55') && digits.length > 11) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);
  digits = digits.slice(0, 11);
  if (digits.length <= 10) {
    return digits.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d{1,4})$/, '$1-$2');
  }
  return digits.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d{1,4})$/, '$1-$2');
}

function validCpf(value) {
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 11 || /^(\d)\1+$/.test(digits)) return false;
  const digit = (length) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(digits[i]) * (length + 1 - i);
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };
  return digit(9) === Number(digits[9]) && digit(10) === Number(digits[10]);
}

function validCnpj(value) {
  const compact = value.replace(/[.\-/\s]/g, '').toUpperCase();
  if (compact.length !== 14 || /^([0-9A-Z])\1+$/.test(compact)) return false;
  if (!/^[0-9A-Z]{12}\d{2}$/.test(compact)) return false;
  const weightsFirst = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const weightsSecond = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const calc = (base, weights) => {
    const sum = weights.reduce((acc, weight, index) => acc + (base.charCodeAt(index) - 48) * weight, 0);
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };
  const first = calc(compact.slice(0, 12), weightsFirst);
  const second = calc(compact.slice(0, 12) + String(first), weightsSecond);
  return Number(compact[12]) === first && Number(compact[13]) === second;
}

function validPhone(value) {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length !== 10 && digits.length !== 11) return false;
  if (digits[0] === '0' || digits[1] === '0') return false;
  if (digits.length === 11 && digits[2] !== '9') return false;
  return true;
}
