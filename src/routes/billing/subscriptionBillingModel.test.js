import { previewInstallments, attentionCopy, canPay, formatMoney } from './subscriptionBillingModel';

test('escolhe a mensalidade atrasada, a próxima pendente e a última paga', () => {
  const rows = previewInstallments([
    { id: 'a', competence: '2026-08', dueDate: '2026-08-10', status: 'PAID' },
    { id: 'b', competence: '2026-10', dueDate: '2026-10-10', status: 'PAID' },
    { id: 'c', competence: '2026-11', dueDate: '2026-11-10', status: 'OVERDUE', needsAttention: true },
    { id: 'd', competence: '2026-12', dueDate: '2026-12-10', status: 'PENDING' },
  ]);

  expect(rows.map((row) => row.id)).toEqual(['b', 'c', 'd']);
});

test('assinatura ativa não tem aviso e cartão em atraso não libera o Pix', () => {
  expect(attentionCopy({ attention: 'NONE' })).toBeNull();
  expect(attentionCopy({ attention: 'OVERDUE', nextChargeDate: '2026-11-10' }).title).toBe('Assinatura em atraso');
  expect(attentionCopy({ attention: 'RENEWAL_CANCELED', nextChargeDate: '2026-12-10' }).description)
    .toContain('10/12/2026');
  expect(attentionCopy({ attention: 'RENEWAL_CANCELED', nextChargeDate: '2026-12-10' }).action).toBeNull();
  expect(attentionCopy({
    attention: 'RENEWAL_CANCELED',
    nextChargeDate: '2026-11-29',
    payableInvoiceId: 9,
  }).action).toBe('Pagar agora');
  expect(canPay({ payableInvoiceId: 9 })).toBe(true);
  expect(canPay({ payableInvoiceId: 9, cardNotice: 'Aguarde o cartão.' })).toBe(false);
  expect(formatMoney(149.9)).toMatch(/149,90/);
});
