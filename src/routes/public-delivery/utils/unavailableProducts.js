/** Código que o backend devolve quando o carrinho tem produto que saiu do ar (horário, suspensão ou categoria). */
export const PRODUCTS_UNAVAILABLE = 'PRODUCTS_UNAVAILABLE';

/**
 * Mensagem do checkout para o erro PRODUCTS_UNAVAILABLE, com os produtos afetados.
 * Devolve null para qualquer outro erro (a tela mostra a mensagem de sempre).
 */
export function unavailableProductsMessage(errorBody) {
  if (errorBody?.code !== PRODUCTS_UNAVAILABLE) return null;
  const base = errorBody.message
    || 'Um ou mais produtos do seu carrinho não estão mais disponíveis. Atualize seu pedido para continuar.';
  const names = (Array.isArray(errorBody.unavailableProducts) ? errorBody.unavailableProducts : [])
    .map((product) => product?.name)
    .filter(Boolean);
  return names.length ? `${base} Indisponível agora: ${names.join(', ')}.` : base;
}
