import { useState } from 'react';
import { addNewProduct, updateProduct } from '../service/productService';
import { imageForSave } from '../../utils/defaultMenuImage';
import { writableAvailability } from '../../utils/availability';

export const usePostProducts = () => {
  const [successSavingProduct, setSuccessSavingProduct] = useState(false);
  const [errorSavingProduct, setErrorSavingProduct] = useState(false);
  const [newProductLoading, setNewProductLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const saveProduct = (product) => {
    const payload = {
      name: product?.name?.trim(),
      observation: product?.observation || product?.description || null,
      portion: product?.portion || null,
      image: imageForSave(product?.image),
      categoryId: product?.categoryId != null ? Number(product.categoryId) : null,
      isAvailable: product?.isAvailable !== false,
      value: Number(product?.value),
      quantity: product?.quantity ?? 0,
      trackInventory: product?.trackInventory === true,
      variations: Array.isArray(product?.variations) ? product.variations : [],
    };

    // Cardápio Inteligente: sem o campo o backend mantém a programação atual.
    const availability = writableAvailability(product?.availability);
    if (availability) {
      payload.availability = availability;
    }

    // Encomendas: sem o campo o backend mantém prazo e limite atuais.
    if (typeof product?.madeToOrder === 'boolean') {
      payload.madeToOrder = product.madeToOrder;
      payload.madeToOrderLeadMinutes = product.madeToOrderLeadMinutes ?? null;
      payload.madeToOrderDailyLimit = product.madeToOrderDailyLimit ?? null;
    }

    // Mais procurado: sem o campo o backend mantém a escolha atual.
    if (typeof product?.featured === 'boolean') {
      payload.featured = product.featured;
    }

    // Venda adicional: sem o campo o backend mantém a recomendação atual.
    if (product?.recommendation) {
      payload.recommendation = product.recommendation;
    }

    // Lista vazia remove todas as escolhas no backend; sem o campo, ele mantém as atuais.
    if (Array.isArray(product?.mandatoryGroups)) {
      payload.mandatoryGroups = product.mandatoryGroups;
    }

    if (payload.trackInventory && product?.stockQuantity != null && product.stockQuantity !== '') {
      const stockQuantity = Number(product.stockQuantity);
      if (Number.isInteger(stockQuantity) && stockQuantity >= 0) {
        payload.stockQuantity = stockQuantity;
      }
    }

    if (!payload.categoryId) {
      setErrorSavingProduct(true);
      setErrorMessage('Selecione uma categoria para o produto');
      return Promise.reject(new Error('Categoria obrigatória'));
    }

    setNewProductLoading(true);
    setErrorSavingProduct(false);
    setErrorMessage('');

    const request = product?.id
      ? updateProduct(product.id, payload)
      : addNewProduct(payload);

    return request
      .then((response) => {
        setSuccessSavingProduct(true);
        return response.data;
      })
      .catch((err) => {
        setErrorSavingProduct(true);
        setSuccessSavingProduct(false);
        setErrorMessage(
          err?.response?.data?.message || 'Erro ao salvar produto'
        );
        throw err;
      })
      .finally(() => setNewProductLoading(false));
  };

  const resetPostState = () => {
    setSuccessSavingProduct(false);
    setErrorSavingProduct(false);
    setErrorMessage('');
  };

  return {
    successSavingProduct,
    setSuccessSavingProduct,
    errorSavingProduct,
    postProduct: saveProduct,
    saveProduct,
    newProductLoading,
    errorMessage,
    resetPostState,
  };
};
