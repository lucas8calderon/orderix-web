import axios from 'axios';
import { API_BASE_URL } from '../../../services/apiConfig';

const BASE = `${API_BASE_URL}/api/admin/platform-service-fee`;

export async function getPlatformServiceFeeSettings() {
  const response = await axios.get(BASE);
  return response.data;
}

export async function updatePlatformServiceFeeGlobal(payload) {
  const response = await axios.put(BASE, payload);
  return response.data;
}

export async function updateStorePlatformServiceFee(storeId, payload) {
  const response = await axios.put(`${BASE}/stores/${storeId}`, payload);
  return response.data;
}

export async function getPlatformServiceFeeDashboard(params = {}) {
  const response = await axios.get(`${BASE}/dashboard`, { params });
  return response.data;
}
