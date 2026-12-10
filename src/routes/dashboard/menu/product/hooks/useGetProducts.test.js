import { act, renderHook, waitFor } from '@testing-library/react';
import { useGetProducts } from './useGetProducts';
import { getAllProducts } from '../service/productService';

jest.mock('../service/productService', () => ({
  getAllProducts: jest.fn(),
}));

const list = [
  { id: 1, name: 'Dogão', categoryId: 3, image: '/images/sem-imagem.jpg' },
  { id: 2, name: 'Batata', categoryId: 4, image: '/images/sem-imagem.jpg' },
];

describe('useGetProducts', () => {
  beforeEach(() => {
    getAllProducts.mockReset();
    getAllProducts.mockResolvedValue({ data: list });
  });

  async function loaded() {
    const hook = renderHook(() => useGetProducts(0));
    await waitFor(() => expect(hook.result.current.products).toHaveLength(2));
    return hook;
  }

  it('troca só o produto salvo, sem baixar a lista de novo', async () => {
    const { result } = await loaded();

    act(() => {
      result.current.upsertProduct({ id: 2, name: 'Batata grande', categoryId: 4, image: 'https://x/2.webp' });
    });

    expect(getAllProducts).toHaveBeenCalledTimes(1);
    expect(result.current.loading).toBe(false);
    expect(result.current.products.map((p) => p.name)).toEqual(['Dogão', 'Batata grande']);
    expect(result.current.products[1].image).toBe('https://x/2.webp');
    // A outra linha continua sendo o mesmo objeto: a tabela não re-renderiza o resto à toa.
    expect(result.current.products[0]).toBe(list[0]);
  });

  it('acrescenta o produto criado e tira o excluído', async () => {
    const { result } = await loaded();

    act(() => {
      result.current.upsertProduct({ id: 9, name: 'Suco', categoryId: 3 });
    });
    act(() => {
      result.current.removeProduct(1);
    });

    expect(getAllProducts).toHaveBeenCalledTimes(1);
    expect(result.current.products.map((p) => p.id)).toEqual([2, 9]);
  });

  it('resposta sem id não altera a lista', async () => {
    const { result } = await loaded();
    let applied;
    act(() => {
      applied = result.current.upsertProduct({ name: 'sem id' });
    });
    expect(applied).toBe(false);
    expect(result.current.products).toHaveLength(2);
  });

  it('recarregar depois do primeiro carregamento não mostra o carregando', async () => {
    const { result } = await loaded();
    let resolve;
    getAllProducts.mockReturnValue(new Promise((r) => { resolve = r; }));

    act(() => {
      result.current.refetch();
    });
    expect(result.current.loading).toBe(false);
    expect(result.current.products).toHaveLength(2);

    await act(async () => {
      resolve({ data: [list[0]] });
    });
    expect(result.current.products).toHaveLength(1);
  });
});
