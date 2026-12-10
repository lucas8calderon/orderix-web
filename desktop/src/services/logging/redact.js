'use strict';

/** Tira do log o que não pode sair do computador: tokens, senhas, e-mails, telefones e documentos. */
const SENSITIVE_KEYS = /(token|authorization|password|senha|secret|cookie|cpf|cnpj|phone|telefone|email|address|endereco|street|customer)/i;

function redactString(value) {
  return String(value)
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [removido]')
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '[jwt removido]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[e-mail removido]')
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[documento removido]')
    .replace(/\(?\b\d{2}\)?\s?9?\d{4}-?\d{4}\b/g, '[telefone removido]');
}

function redact(value, depth = 0) {
  if (value == null) return value;
  if (typeof value === 'string') return redactString(value);
  if (typeof value !== 'object') return value;
  if (depth > 4) return '[...]';
  if (value instanceof Error) return { name: value.name, message: redactString(value.message) };
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => redact(item, depth + 1));
  const out = {};
  Object.entries(value).forEach(([key, item]) => {
    if (key === 'html') {
      out[key] = '[comanda omitida]';
    } else if (SENSITIVE_KEYS.test(key)) {
      out[key] = '[removido]';
    } else {
      out[key] = redact(item, depth + 1);
    }
  });
  return out;
}

module.exports = { redact, redactString };
