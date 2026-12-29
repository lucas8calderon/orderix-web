import axios from 'axios';
import { API_BASE_URL } from './apiConfig';
import { deliveryDeviceProof, getDeliveryCustomerToken } from './deliveryCustomerSession';

function customerHeaders() {
  const token = getDeliveryCustomerToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Entra só com WhatsApp e nome. */
export function identifyDeliveryCustomer({ name, phone }) {
  return axios.post(`${API_BASE_URL}/api/public/delivery/auth/identify`, {
    name,
    phone,
    ...deliveryDeviceProof(phone),
  });
}

export function getDeliveryCustomerMe() {
  return axios.get(`${API_BASE_URL}/api/public/delivery/account/me`, {
    headers: customerHeaders(),
  });
}

export function listDeliveryCustomerAddresses() {
  return axios.get(`${API_BASE_URL}/api/public/delivery/account/addresses`, {
    headers: customerHeaders(),
  });
}

export function createDeliveryCustomerAddress(payload) {
  return axios.post(`${API_BASE_URL}/api/public/delivery/account/addresses`, payload, {
    headers: customerHeaders(),
  });
}

export function listDeliveryCustomerOrders() {
  return axios.get(`${API_BASE_URL}/api/public/delivery/account/orders`, {
    headers: customerHeaders(),
  });
}
