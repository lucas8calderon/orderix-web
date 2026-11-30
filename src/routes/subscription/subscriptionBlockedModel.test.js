import { WHATSAPP_NUMBER } from '../home/landingAssets';
import {
  SUPPORT_MESSAGE,
  chargeRows,
  formatChargeAmount,
  formatChargeDate,
  selectPendingCharge,
  supportWhatsAppUrl,
} from './subscriptionBlockedModel';

const subscription = {
  plan: 'PLAN_02',
  price: 50,
  status: 'BLOCKED',
  billingType: 'PIX',
  expiresAt: '2026-11-22',
};

test('usa o valor da cobrança em aberto e ignora o preço de catálogo', () => {
  const charge = selectPendingCharge(subscription, {
    billingMethod: 'PIX',
    gateway: 'MERCADO_PAGO',
    invoices: [
      { id: 2, status: 'OPEN', amount: 80, dueDate: '2026-12-22' },
      { id: 1, status: 'OPEN', amount: 29.9, dueDate: [2026, 11, 22] },
    ],
  });

  expect(charge.amount).toBe(80);
  expect(charge.openCount).toBe(2);
  expect(charge.pendingConfirmation).toBe(false);
  const rows = chargeRows(charge);
  expect(rows.find((row) => row.id === 'amount').value).toBe(formatChargeAmount(80));
  expect(rows.find((row) => row.id === 'amount').value).not.toBe(formatChargeAmount(69.9));
  expect(rows.find((row) => row.id === 'due').value).toBe('22/12/2026');
  expect(formatChargeDate([2026, 11, 22])).toBe('22/11/2026');
  expect(rows.find((row) => row.id === 'plan').value).toMatch(/Essencial/);
  expect(rows.find((row) => row.id === 'status').value).toBe('Pagamento pendente · Pix');
});

test('mensalidade em análise pede confirmação e não soma outras cobranças', () => {
  const charge = selectPendingCharge(subscription, {
    billingMethod: 'PIX',
    gateway: 'MERCADO_PAGO',
    invoices: [
      { id: 4, status: 'REVIEW', amount: '41.50', dueDate: '2026-11-22' },
      { id: 3, status: 'PAID', amount: 39.9, dueDate: '2026-10-22' },
    ],
  });

  expect(charge.amount).toBe('41.50');
  expect(charge.statusLabel).toBe('Pagamento em análise');
  expect(charge.pendingConfirmation).toBe(true);
  expect(chargeRows(charge).find((row) => row.id === 'amount').value).toBe(
    formatChargeAmount('41.50'),
  );
});

test('sem fatura Pix usa o preço e o vencimento da assinatura, inclusive ajuste comercial', () => {
  const charge = selectPendingCharge(
    { ...subscription, billingType: 'CREDIT_CARD', price: 45.5, status: 'BLOCKED' },
    { billingMethod: null, gateway: 'ASAAS', invoices: [] },
  );

  expect(charge.amount).toBe(45.5);
  expect(charge.gateway).toBe('ASAAS');
  const rows = chargeRows(charge);
  expect(rows.find((row) => row.id === 'amount').value).toBe(formatChargeAmount(45.5));
  expect(rows.find((row) => row.id === 'due').value).toBe('22/11/2026');
  expect(rows.find((row) => row.id === 'status').value).toBe('Pagamento pendente · Cartão');
});

test('renovação encerrada não vira pagamento pendente', () => {
  const charge = selectPendingCharge(
    { plan: 'PLAN_01', price: 39.9, status: 'CANCELED', expiresAt: '2026-11-01' },
    null,
  );
  expect(charge.statusLabel).toBe('Renovação encerrada');
});

test('sem assinatura e sem faturas não inventa cobrança', () => {
  expect(selectPendingCharge(null, { invoices: [] })).toBeNull();
  expect(chargeRows(null)).toEqual([]);
  expect(formatChargeAmount(null)).toBeNull();
  expect(formatChargeAmount('abc')).toBeNull();
});

test('WhatsApp usa o número oficial e a mensagem de regularização', () => {
  const url = new URL(supportWhatsAppUrl());
  expect(url.origin + url.pathname).toBe(`https://wa.me/${WHATSAPP_NUMBER}`);
  expect(url.searchParams.get('text')).toBe(SUPPORT_MESSAGE);
  expect(SUPPORT_MESSAGE).toBe('Olá! Preciso de ajuda para regularizar minha assinatura da Weper.');
});
