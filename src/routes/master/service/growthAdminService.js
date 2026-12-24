import axios from 'axios';
import '../../../services/apiConfig';

const root = '/api/admin/billing/growth';

export const getGrowthOverview = async (filters) => (await axios.get(root, {
  params: Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
})).data;
export const saveGrowthSettings = (body) => axios.put(`${root}/settings`, body);
export const saveGrowthStore = (storeId, enabled) => axios.put(`${root}/stores/${storeId}`, { enabled });
