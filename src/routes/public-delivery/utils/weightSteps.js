const WEIGHT = /^(\d+(?:[.,]\d+)?)\s*(kg|g)$/i;

function toGrams(name) {
  const match = WEIGHT.exec(String(name || '').trim());
  if (!match) return null;
  const amount = Number(match[1].replace(',', '.'));
  return Math.round(match[2].toLowerCase() === 'kg' ? amount * 1000 : amount);
}

/**
 * Pesos em degraus iguais, com preço sempre crescente (500 g R$ 45, 1 kg R$ 80, 1,5 kg R$ 125...).
 * Só nesse caso o cliente ajusta com − e +; qualquer outra variação continua em lista.
 * stepPrice só existe quando todo degrau soma o mesmo valor.
 */
export function weightSteps(variations) {
  const options = (variations || []).map((variation) => ({
    variation,
    grams: toGrams(variation.name),
    cents: Math.round(Number(variation.price) * 100),
  }));
  if (options.length < 3 || options.some((option) => !option.grams)) return null;
  options.sort((a, b) => a.grams - b.grams);
  const stepGrams = options[1].grams - options[0].grams;
  const stepCents = options[1].cents - options[0].cents;
  if (stepGrams <= 0) return null;
  const regular = options.every((option, index) => index === 0
    || (option.grams - options[index - 1].grams === stepGrams
      && option.cents > options[index - 1].cents));
  if (!regular) return null;
  const samePrice = options.every((option, index) => index === 0
    || option.cents - options[index - 1].cents === stepCents);
  return {
    options: options.map((option) => option.variation),
    stepLabel: stepGrams < 1000 ? `${stepGrams} g` : `${String(stepGrams / 1000).replace('.', ',')} kg`,
    stepPrice: samePrice ? stepCents / 100 : null,
  };
}
