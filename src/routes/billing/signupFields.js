/** Máscaras e validações do formulário de contratação. O backend valida tudo de novo. */
import { validateName, validateWhatsApp } from '../../services/subscriptionLead';

export function onlyDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

/** Mesma regra do backend (dígitos verificadores). */
export function isValidCpfOrCnpj(raw) {
  const digits = onlyDigits(raw);
  if (digits.length !== 11 && digits.length !== 14) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  const weightsFirst = digits.length === 11
    ? [10, 9, 8, 7, 6, 5, 4, 3, 2]
    : [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const check = (weights, length) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(digits[i]) * weights[i];
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };
  const first = check(weightsFirst, digits.length - 2);
  const secondWeights = [weightsFirst[0] + 1, ...weightsFirst];
  const second = check(secondWeights, digits.length - 1);
  return first === Number(digits[digits.length - 2]) && second === Number(digits[digits.length - 1]);
}

/** Um campo só para os dois documentos: até 11 dígitos é CPF, acima disso é CNPJ. */
export function maskDocument(value) {
  const digits = onlyDigits(value).slice(0, 14);
  if (digits.length <= 11) {
    return digits
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return digits
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}

export function maskCep(value) {
  const digits = onlyDigits(value).slice(0, 8);
  return digits.replace(/(\d{5})(\d{1,3})$/, '$1-$2');
}

export function maskCardNumber(value) {
  const digits = onlyDigits(value).slice(0, 19);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

/** Aceita MM/AA digitado e MM/AAAA vindo do preenchimento automático do navegador. */
export function maskExpiry(value) {
  let digits = onlyDigits(value);
  if (/^[2-9]/.test(digits)) digits = `0${digits}`;
  digits = digits.length >= 6 && digits.slice(2, 4) === '20'
    ? `${digits.slice(0, 2)}${digits.slice(4, 6)}`
    : digits.slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function splitExpiry(value) {
  const digits = onlyDigits(value);
  return { expiryMonth: digits.slice(0, 2), expiryYear: digits.length === 4 ? `20${digits.slice(2)}` : '' };
}

function expiryError(value, now = new Date()) {
  const { expiryMonth, expiryYear } = splitExpiry(value);
  const month = Number(expiryMonth);
  if (!expiryYear || month < 1 || month > 12) return 'Informe a validade no formato MM/AA.';
  if (new Date(Number(expiryYear), month, 1) <= now) return 'Este cartão está vencido. Confira a validade.';
  return '';
}

/** Ordem em que os campos aparecem na tela; o foco vai para o primeiro com erro. */
export const FIELD_LABELS = {
  plan: 'Plano',
  storeName: 'Nome do estabelecimento',
  name: 'Nome completo',
  phone: 'WhatsApp',
  document: 'CPF ou CNPJ',
  email: 'E-mail',
  number: 'Número do cartão',
  expiry: 'Validade',
  ccv: 'CVV',
  postalCode: 'CEP',
  addressNumber: 'Número do endereço',
};

export function validateSignup(form, { planSelected, card }) {
  const errors = {};
  const storeName = form.storeName.trim().replace(/\s+/g, ' ');
  if (!planSelected) errors.plan = 'Selecione a faixa de faturamento para continuar.';
  if (storeName.length < 2) errors.storeName = 'Informe o nome do estabelecimento. É ele que aparece na sua loja e no delivery.';
  else if (storeName.length > 120) errors.storeName = 'O nome do estabelecimento pode ter até 120 caracteres.';
  errors.name = validateName(form.name);
  errors.phone = validateWhatsApp(form.phone);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Informe um e-mail válido. O acesso à loja chega nele.';
  if (!isValidCpfOrCnpj(form.document)) {
    errors.document = onlyDigits(form.document).length > 11
      ? 'CNPJ inválido. Confira os números.'
      : 'CPF ou CNPJ inválido. Confira os números.';
  }
  if (card) {
    if (onlyDigits(form.number).length < 13) errors.number = 'Confira o número do cartão.';
    errors.expiry = expiryError(form.expiry);
    if (form.ccv.trim().length < 3) errors.ccv = 'Informe o CVV do cartão.';
    if (onlyDigits(form.postalCode).length !== 8) errors.postalCode = 'Informe o CEP com 8 números.';
    if (!form.addressNumber.trim()) errors.addressNumber = 'Informe o número do endereço.';
  }
  return Object.fromEntries(
    Object.keys(FIELD_LABELS).filter((key) => errors[key]).map((key) => [key, errors[key]]),
  );
}
