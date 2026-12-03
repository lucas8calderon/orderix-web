import { useState, useEffect, useCallback, useRef } from 'react';
import { getAllProducts } from '../service/productService';

/**
 * Lista de produtos do painel. Depois de criar, editar ou excluir, a tela atualiza só o item
 * afetado (upsertProduct / removeProduct) com a resposta da API, sem baixar a lista inteira de
 * novo nem trocar a tabela pelo carregando: rolagem, filtros, página e categoria ficam como estão.
 */
export const useGetProducts = (refreshKey = 0) => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [emptyResult, setEmptyResult] = useState(false);
  const loadedRef = useRef(false);

  const fetchProducts = useCallback(() => {
    // Só o primeiro carregamento (ou nova tentativa após erro) mostra o carregando.
    if (!loadedRef.current) setLoading(true);
    getAllProducts()
      .then((response) => {
        const data = Array.isArray(response.data) ? response.data : [];
        loadedRef.current = true;
        setProducts(data);
        setEmptyResult(data.length === 0);
        setError(false);
      })
      .catch(() => {
        loadedRef.current = false;
        setProducts([]);
        setEmptyResult(false);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts, refreshKey]);

  const upsertProduct = useCallback((saved) => {
    if (saved?.id == null) return false;
    setProducts((current) => {
      const index = current.findIndex((p) => String(p.id) === String(saved.id));
      if (index === -1) return [...current, saved];
      const next = current.slice();
      next[index] = { ...current[index], ...saved };
      return next;
    });
    setEmptyResult(false);
    return true;
  }, []);

  const removeProduct = useCallback((productId) => {
    if (productId == null) return;
    setProducts((current) => {
      const next = current.filter((p) => String(p.id) !== String(productId));
      setEmptyResult(next.length === 0);
      return next;
    });
  }, []);

  return { products, loading, error, emptyResult, refetch: fetchProducts, upsertProduct, removeProduct };
};
