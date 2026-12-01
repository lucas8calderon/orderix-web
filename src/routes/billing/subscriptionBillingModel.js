export function formatDay(value) {
  const parts = Array.isArray(value) ? value : String(value || '').slice(0, 10).split('-');
  if (parts.length < 3 || !parts[0] || !parts[1] || !parts[2]) return '—';
  const [year, month, day] = parts;
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

export function formatDateTime(value) {
  const text = String(value || '');
  const day = formatDay(text);
  const time = text.length >= 16 ? text.slice(11, 16) : '';
  if (day === '—') return '—';
  return time ? `${day} às ${time}` : day;
}

export function formatMoney(value) {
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

function dueKey(item) {
  return String(item?.dueDate || item?.competence || '');
}

/** Três competências mais úteis: a que pede ação, a próxima pendente e a última paga. */
export function previewInstallments(items) {
  const list = Array.isArray(items) ? items : [];
  const byAsc = (left, right) => dueKey(left).localeCompare(dueKey(right));
  const byDesc = (left, right) => dueKey(right).localeCompare(dueKey(left));
  const picked = [];
  const add = (row) => {
    if (!row || picked.some((item) => item.id === row.id)) return;
    picked.push(row);
  };
  list.filter((item) => item.needsAttention).sort(byAsc).forEach(add);
  add(list.filter((item) => item.status === 'PENDING').sort(byAsc)[0]);
  add(list.filter((item) => item.status === 'PAID').sort(byDesc)[0]);
  [...list].sort(byDesc).forEach((row) => {
    if (picked.length < 3) add(row);
  });
  return picked.slice(0, 3).sort(byAsc);
}

export function attentionCopy(center) {
  if (!center || center.attention === 'NONE') return null;
  if (center.attention === 'OVERDUE') {
    return {
      tone: 'danger',
      title: 'Assinatura em atraso',
      description: 'Regularize sua mensalidade para continuar utilizando todos os recursos da Weper.',
      action: 'Pagar agora',
    };
  }
  if (center.attention === 'SUSPENDED') {
    return {
      tone: 'danger',
      title: 'Sua assinatura está suspensa',
      description: 'Regularize sua mensalidade para recuperar o acesso completo à plataforma.',
      action: 'Regularizar assinatura',
    };
  }
  if (center.attention === 'RENEWAL_CANCELED') {
    const payable = Boolean(center.payableInvoiceId) && !center.cardNotice;
    return {
      tone: payable ? 'danger' : 'neutral',
      title: 'Renovação automática desativada',
      description: payable
        ? 'Há uma mensalidade em aberto. O Pix quita essa cobrança e libera o acesso.'
        : `Você poderá continuar utilizando a Weper até ${formatDay(center.nextChargeDate)}.`,
      action: payable ? 'Pagar agora' : null,
    };
  }
  return null;
}

export function canPay(center) {
  return Boolean(center?.payableInvoiceId) && !center?.cardNotice;
}

export function payableInstallment(center) {
  if (!center?.payableInvoiceId) return null;
  return (center.installments || []).find((item) => item.invoiceId === center.payableInvoiceId) || null;
}
