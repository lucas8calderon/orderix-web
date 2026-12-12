import axios from 'axios';
import { API_BASE_URL } from '../../../../services/apiConfig';

export function getStoreGoal() {
  return axios.get(`${API_BASE_URL}/dashboard/goal`);
}

/** null remove a meta. */
export function saveStoreGoal(month) {
  return axios.put(`${API_BASE_URL}/dashboard/goal`, { month });
}

export function getStoreOverview({ period = 'DAYS_7', from, to } = {}) {
  return axios.get(`${API_BASE_URL}/dashboard/overview`, { params: { period, from, to } });
}
