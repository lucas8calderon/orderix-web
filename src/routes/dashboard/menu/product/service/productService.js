import axios from 'axios';
import { API_BASE_URL } from '../../../../../services/apiConfig';

export function getAllProducts() {
  return axios.get(`${API_BASE_URL}/product/all`);
}

export function getProductsFromCategory(categoryId) {
  if (categoryId == null) {
    return axios.get(`${API_BASE_URL}/product/getByCategoryId`);
  }
  return axios.get(`${API_BASE_URL}/product/getByCategoryId?categoryId=${categoryId}`);
}

export function addNewProduct(product) {
  return axios.post(`${API_BASE_URL}/product/new`, product);
}

export function updateProduct(productId, product) {
  return axios.put(`${API_BASE_URL}/product/update?productId=${productId}`, product);
}

export function deleteProduct(productId) {
  return axios.delete(`${API_BASE_URL}/product/delete?productId=${productId}`);
}

/** Cardápio Inteligente: END_OF_DAY, NEXT_OCCURRENCE ou MANUAL. Devolve o produto atualizado. */
export function suspendProduct(productId, mode) {
  return axios.put(`${API_BASE_URL}/product/suspend?productId=${productId}`, { mode });
}

export function resumeProduct(productId) {
  return axios.put(`${API_BASE_URL}/product/resume?productId=${productId}`);
}
