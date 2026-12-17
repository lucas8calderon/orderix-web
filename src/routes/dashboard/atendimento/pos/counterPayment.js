/** Formas usadas quando a configuração de pagamento da loja não carrega. */
export const COUNTER_FALLBACK_METHODS = [
  { id: 'PIX', label: 'PIX' },
  { id: 'DEBIT', label: 'Cartão de Débito' },
  { id: 'CREDIT', label: 'Cartão de Crédito' },
  { id: 'CASH', label: 'Dinheiro' },
  { id: 'VOUCHER', label: 'Vale' },
];

/**
 * Se a venda balcão pode registrar o pagamento na hora (confirmação manual, ou maquininha
 * integrada com confirmação manual de contingência). Em "Somente lançar" ou maquininha sem
 * contingência o backend recusa o registro; a forma escolhida só aparece no aviso.
 */
export function canRecordCounterPayment(mode, fallbackMode) {
  if (mode === 'MANUAL_CONFIRMATION') return true;
  return mode === 'INTEGRATED_PAYMENT' && fallbackMode === 'MANUAL_CONFIRMATION';
}

/** UUID para o clientPaymentId (o backend só aceita UUID), mesmo sem crypto.randomUUID. */
export function newPaymentId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    // eslint-disable-next-line no-mixed-operators
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}
