import axios from 'axios';
import { API_BASE_URL } from '../../../../../services/apiConfig';

export function getAllCategories() {
  return axios.get(`${API_BASE_URL}/category/all`);
}

export function postNewCategory(category) {
  return axios.post(`${API_BASE_URL}/category/new`, category);
}

export function updateCategory(categoryId, category) {
  return axios.put(`${API_BASE_URL}/category/update?categoryId=${categoryId}`, category);
}

export function deleteCategories(categoryId) {
  return axios.delete(`${API_BASE_URL}/category/deleteById?categoryId=${categoryId}`);
}

export function reorderCategories(orderedIds, parentId = null) {
  return axios.put(`${API_BASE_URL}/category/reorder`, { parentId, orderedIds });
}

/** Cardápio Inteligente: END_OF_DAY, NEXT_OCCURRENCE ou MANUAL. Devolve a categoria atualizada. */
export function suspendCategory(categoryId, mode) {
  return axios.put(`${API_BASE_URL}/category/suspend?categoryId=${categoryId}`, { mode });
}

export function resumeCategory(categoryId) {
  return axios.put(`${API_BASE_URL}/category/resume?categoryId=${categoryId}`);
}
