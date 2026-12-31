import axios from 'axios';
import '../../../services/apiConfig';

const root = '/api/admin/billing/addons/WEPER_CONNECT';
const post = async (path, body) => (await axios.post(`${root}${path}`, body)).data;

export const getAddonOverview = async () => (await axios.get(root)).data;
export const getAddonStoreDetail = async (storeId) => (await axios.get(`${root}/stores/${storeId}`)).data;
export const saveAddonSettings = async (body) => (await axios.put(`${root}/settings`, body)).data;
export const saveStoreRule = async (storeId, body) => (await axios.put(`${root}/stores/${storeId}/rule`, body)).data;
export const grantCourtesy = (storeId, body) => post(`/stores/${storeId}/courtesy`, body);
export const revokeCourtesy = (storeId) => post(`/stores/${storeId}/courtesy/revoke`);
export const suspendAddon = (storeId, reason) => post(`/stores/${storeId}/suspend`, { reason });
export const resumeAddon = (storeId) => post(`/stores/${storeId}/resume`);
export const reduceContractPrice = (storeId, monthlyPrice) => post(`/stores/${storeId}/contract-price`, { monthlyPrice });
export const retryAddonSync = (storeId) => post(`/stores/${storeId}/sync`);
export const resolveAddonReview = (invoiceId, activate) => post(`/reviews/${invoiceId}`, { activate });
export const resolveAddonAttention = (eventId) => post(`/attention/${eventId}/resolve`);
