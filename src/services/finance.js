import axios from 'axios';
import { API_BASE_URL } from './apiConfig';
import { newIdempotencyKey } from './deliveryRouteApi';

const root = `${API_BASE_URL}/stores/me/finance`;
const read = (path, params) => axios.get(`${root}${path}`, { params }).then((response) => response.data);
const put = (path, body) => axios.put(`${root}${path}`, body).then((response) => response.data);
const post = (path, body) => axios.post(`${root}${path}`, body).then((response) => response.data);
/** Dinheiro: o mesmo envio repetido (clique duplo, internet instável) vale uma vez. */
const postOnce = (path, body, key) => axios.post(`${root}${path}`, body, { headers: { 'Idempotency-Key': key } })
  .then((response) => response.data);

export const newKey = newIdempotencyKey;

export const getFinanceStatus = () => read('/status').then((data) => Boolean(data?.enabled));
export const getSettings = () => read('/settings');
export const saveSettings = (body) => put('/settings', body);
export const setPeriodClosed = (month, closed) => put('/periods', { month, closed });
export const getAudit = () => read('/audit');

export const getCategories = () => read('/categories');
export const createCategory = (body) => post('/categories', body);
export const getSuppliers = () => read('/suppliers');
export const saveSupplier = (id, body) => (id ? put(`/suppliers/${id}`, body) : post('/suppliers', body));
export const getAccounts = () => read('/accounts');
export const createAccount = (body) => post('/accounts', body);

export const getEntries = (params) => read('/entries', params);
export const createEntry = (body, key) => postOnce('/entries', body, key);
export const updateEntry = (id, body) => put(`/entries/${id}`, body);
export const cancelEntry = (id, body) => post(`/entries/${id}/cancel`, body);
export const getSettlements = (id) => read(`/entries/${id}/settlements`);
export const settleEntry = (id, body, key) => postOnce(`/entries/${id}/settlements`, body, key);
export const reverseSettlement = (id) => axios.delete(`${root}/settlements/${id}`);

export const createMovement = (body, key) => postOnce('/movements', body, key);
export const getReceivables = (params) => read('/receivables', params);
export const confirmReceipt = (body, key) => postOnce('/receipts', body, key);
export const confirmReceipts = (body, key) => postOnce('/receipts/batch', body, key);
export const reverseReceipts = (params) => axios.delete(`${root}/receipts`, { params });
export const getCashFlow = (params) => read('/cash-flow', params);

export const getRates = () => read('/rates');
export const saveRate = (body) => put('/rates', body);
export const getCosts = () => read('/costs');
export const saveCosts = (body) => put('/costs', body);
export const getIngredients = () => read('/ingredients');
export const saveIngredient = (id, body) => (id ? put(`/ingredients/${id}`, body) : post('/ingredients', body));
export const deleteIngredient = (id) => axios.delete(`${root}/ingredients/${id}`).then((response) => response.data);
const recipeOf = (productId, variationId) => (variationId ? { productId, variationId } : { productId });
export const getRecipe = (productId, variationId) => read('/recipes', recipeOf(productId, variationId));
export const saveRecipe = (body) => put('/recipes', body);
export const deleteRecipe = (productId, variationId) => axios.delete(`${root}/recipes`, { params: recipeOf(productId, variationId) })
  .then((response) => response.data);

/** `params` é o mesmo do dashboard: { period } ou { period, from, to }. */
export const getDre = (params) => read('/dre', params);
export const getEvolution = () => read('/evolution', { months: 6 });
export const getChannels = (params) => read('/channels', params);
export const getProducts = (params) => read('/products', params);
export const getBreakEven = (profit) => read('/break-even', profit ? { profit } : undefined);
export const getInsights = () => read('/insights');
export const getGoals = () => read('/goals');
export const saveGoal = (body) => put('/goals', body);
export const getRecap = (month) => read('/recap', { month });

export async function downloadReport(report, params) {
  const { data } = await axios.get(`${root}/export/${report}`, { params, responseType: 'blob' });
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = `weper-${report}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
