function copyWithTextarea(text) {
  if (typeof document === 'undefined' || typeof document.execCommand !== 'function') {
    return false;
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '0';
  area.style.left = '-9999px';
  document.body.appendChild(area);
  try {
    area.focus();
    area.select();
    return document.execCommand('copy') === true;
  } catch {
    return false;
  } finally {
    document.body.removeChild(area);
  }
}

/**
 * Copia texto para a área de transferência. Tenta a Clipboard API e, se o navegador
 * negar (navegador embutido em app, permissão bloqueada), copia por um campo temporário.
 * Devolve true quando copiou.
 */
export async function copyText(value) {
  const text = String(value ?? '');
  if (!text) return false;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* segue para o campo temporário */
    }
  }
  return copyWithTextarea(text);
}
