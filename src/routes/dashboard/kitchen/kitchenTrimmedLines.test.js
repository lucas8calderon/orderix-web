import { productLineTotal, resolveMandatorySelections } from '../atendimento/utils/accountTotals';

// O GET /kitchen/orders passou a mandar, em cada linha, só os grupos com escolha e só as
// opções escolhidas (sem descrição). A impressão e a tela do KDS precisam dar o mesmo resultado.
const fullGroups = [
  {
    id: 7, name: 'Tamanho', description: 'Escolha o tamanho', priceMode: 'HIGHEST', minSelections: 1, maxSelections: 1,
    items: [
      { id: 21, name: 'P', price: 20, description: 'x' },
      { id: 22, name: 'G', price: 34, description: 'x' },
      { id: 23, name: 'GG', price: 45, description: 'x' },
    ],
  },
  {
    id: 8, name: 'Molhos', priceMode: 'SUM', minSelections: 0, maxSelections: 3,
    items: [
      { id: 31, name: 'Alho', price: 1.5 },
      { id: 32, name: 'Barbecue', price: 2 },
      { id: 33, name: 'Mostarda', price: 1 },
    ],
  },
  { id: 9, name: 'Borda', priceMode: 'SUM', items: [{ id: 41, name: 'Catupiry', price: 6 }] },
];

const trimmedGroups = [
  { id: 7, name: 'Tamanho', priceMode: 'HIGHEST', minSelections: 1, maxSelections: 1, items: [{ id: 22, name: 'G', price: 34 }] },
  { id: 8, name: 'Molhos', priceMode: 'SUM', minSelections: 0, maxSelections: 3, items: [{ id: 31, name: 'Alho', price: 1.5 }, { id: 32, name: 'Barbecue', price: 2 }] },
];

const line = (mandatoryGroups) => ({
  id: 1,
  name: 'Pizza',
  value: 30,
  quantity: 2,
  extras: [{ name: 'Bacon', price: 4, quantity: 1 }],
  mandatorySelections: [
    { productId: 1, mandatoryGroupId: 7, selectedItemId: 22 },
    { productId: 1, mandatoryGroupId: 8, selectedItemId: 31 },
    { productId: 1, mandatoryGroupId: 8, selectedItemId: 32 },
  ],
  mandatoryGroups,
});

describe('linhas enxutas do KDS', () => {
  it('mantêm o total da linha usado na impressão', () => {
    expect(productLineTotal(line(trimmedGroups))).toBeCloseTo(productLineTotal(line(fullGroups)), 10);
    // (34 maior preço no lugar de 30) + 1,5 + 2 + 4 de bacon = 41,5 por unidade
    expect(productLineTotal(line(trimmedGroups))).toBeCloseTo(83, 10);
  });

  it('mantêm os nomes das escolhas exibidos no quadro', () => {
    expect(resolveMandatorySelections(line(trimmedGroups))).toEqual(resolveMandatorySelections(line(fullGroups)));
  });

  it('linha sem escolha fica sem grupos e com o mesmo total', () => {
    const plain = { id: 2, name: 'Refri', value: 8, quantity: 3, mandatoryGroups: [] };
    expect(productLineTotal(plain)).toBe(productLineTotal({ ...plain, mandatoryGroups: fullGroups.slice(2, 3) }));
  });
});
