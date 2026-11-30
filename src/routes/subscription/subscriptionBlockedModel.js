import { formatPlanSummary } from '../../services/accessControl';
import { WHATSAPP_NUMBER } from '../home/landingAssets';

export const SUPPORT_MESSAGE =
  'Olá! Preciso de ajuda para regularizar minha assinatura da Weper.';

/** Mesmo intervalo da conciliação do Pix na tela de mensalidades. */
export const ACCESS_POLL_MS = 10000;

export const REACTIVATION_REDIRECT_MS = 2800;

export const PAY_RETURN_KEY = 'weper.subscription.pay-return';

const METHOD_LABEL = {
  PIX: 'Pix',
  CREDIT_CARD: 'Cartão',
};

export function supportWhatsAppUrl() {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(SUPPORT_MESSAGE)}`;
}

export function readPayReturn() {
  try {
    return sessionStorage.getItem(PAY_RETURN_KEY) === '1';
  } catch {
    return false;
  }
}

export function rememberPayReturn() {
  try {
    sessionStorage.setItem(PAY_RETURN_KEY, '1');
  } catch {
    // Sem storage, a volta do pagamento ainda reconsulta o backend ao abrir a tela.
  }
}

export function clearPayReturn() {
  try {
    sessionStorage.removeItem(PAY_RETURN_KEY);
  } catch {
    // Nada a limpar.
  }
}

export function formatChargeDate(value) {
  const parts = Array.isArray(value) ? value : String(value || '').slice(0, 10).split('-');
  if (parts.length < 3 || parts[0] === '' || parts[1] == null || parts[2] == null) {
    return null;
  }
  const [year, month, day] = parts;
  if (!year || !month || !day) return null;
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

export function formatChargeAmount(value) {
  if (value == null || value === '') return null;
  const number = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
  if (!Number.isFinite(number)) return null;
  return number.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatPlanLabel(plan) {
  if (!plan) return null;
  return formatPlanSummary(plan);
}

function methodLabel(method) {
  if (!method) return null;
  return METHOD_LABEL[method] || null;
}

/**
 * Cobrança exibida na suspensão.
 * A tela de mensalidades paga a primeira fatura OPEN na ordem da API (vencimento decrescente).
 * O valor é o gravado no backend — sem juros, multa ou preço de catálogo no frontend.
 * Sem fatura Pix (cartão Asaas, por exemplo), usa o preço e o vencimento da assinatura,
 * que já incluem ajuste comercial do administrador.
 */
export function selectPendingCharge(subscription, invoiceView) {
  const invoices = Array.isArray(invoiceView?.invoices) ? invoiceView.invoices : [];
  const openInvoices = invoices.filter((invoice) => invoice?.status === 'OPEN');
  const reviewInvoices = invoices.filter((invoice) => invoice?.status === 'REVIEW');
  const chosen = openInvoices[0] || reviewInvoices[0] || null;
  const billingMethod = invoiceView?.billingMethod || subscription?.billingType || null;
  const gateway = invoiceView?.gateway || null;

  if (chosen) {
    return {
      plan: subscription?.plan || null,
      dueDate: chosen.dueDate || null,
      amount: chosen.amount,
      statusLabel: chosen.status === 'REVIEW' ? 'Pagamento em análise' : 'Pagamento pendente',
      openCount: openInvoices.length,
      pendingConfirmation: reviewInvoices.length > 0 || chosen.status === 'REVIEW',
      gateway,
      billingMethod,
    };
  }

  if (!subscription) return null;
  const hasFacts = subscription.plan || subscription.price != null || subscription.expiresAt;
  if (!hasFacts) return null;

  return {
    plan: subscription.plan || null,
    dueDate: subscription.expiresAt || null,
    amount: subscription.price,
    statusLabel: subscription.status === 'CANCELED' ? 'Renovação encerrada' : 'Pagamento pendente',
    openCount: 0,
    pendingConfirmation: false,
    gateway,
    billingMethod,
  };
}

export function chargeRows(charge) {
  if (!charge) return [];
  const rows = [];
  const plan = formatPlanLabel(charge.plan);
  if (plan) rows.push({ id: 'plan', label: 'Plano contratado', value: plan });
  const due = formatChargeDate(charge.dueDate);
  if (due) rows.push({ id: 'due', label: 'Vencimento', value: due });
  const amount = formatChargeAmount(charge.amount);
  if (amount) rows.push({ id: 'amount', label: 'Valor pendente', value: amount, emphasis: true });
  if (charge.statusLabel) {
    const method = methodLabel(charge.billingMethod);
    rows.push({
      id: 'status',
      label: 'Status',
      value: method ? `${charge.statusLabel} · ${method}` : charge.statusLabel,
    });
  }
  return rows;
}
