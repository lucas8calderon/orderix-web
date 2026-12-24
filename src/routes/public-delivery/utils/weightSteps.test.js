import { weightSteps } from './weightSteps';

const v = (name, price) => ({ id: name, name, price });

it('reconhece pesos com degraus iguais, em qualquer ordem', () => {
  const steps = weightSteps([v('1 kg', 90), v('500 g', 45), v('1,5 kg', 135)]);
  expect(steps.options.map((option) => option.name)).toEqual(['500 g', '1 kg', '1,5 kg']);
  expect(steps.stepLabel).toBe('500 g');
  expect(steps.stepPrice).toBe(45);
});

it.each([
  ['tamanhos', [v('Pequeno', 10), v('Médio', 20), v('Grande', 30)]],
  ['preço fora do degrau', [v('500 g', 45), v('1 kg', 80), v('1,5 kg', 135)]],
  ['peso faltando', [v('500 g', 45), v('1 kg', 90), v('2 kg', 180)]],
  ['só duas opções', [v('500 g', 45), v('1 kg', 90)]],
  ['pesos repetidos', [v('1000 g', 45), v('1 kg', 45), v('2 kg', 90)]],
  ['vazio', []],
])('mantém a lista: %s', (_, variations) => {
  expect(weightSteps(variations)).toBeNull();
});
