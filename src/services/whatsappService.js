import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const root = `${API_BASE_URL}/api/whatsapp`;

export function getWhatsAppOverview(params) {
  return axios.get(`${root}/overview`, { params });
}

export function getWhatsAppConnection() {
  return axios.get(`${root}/connection`);
}

export function connectWhatsApp() {
  return axios.post(`${root}/connection`);
}

export function refreshWhatsApp() {
  return axios.post(`${root}/connection/refresh`);
}

export function testWhatsAppConnection() {
  return axios.post(`${root}/connection/test`);
}

export function disconnectWhatsApp() {
  return axios.post(`${root}/connection/disconnect`);
}

export function getWhatsAppNotifications() {
  return axios.get(`${root}/notifications`);
}

export function updateWhatsAppNotification(eventCode, enabled) {
  return axios.put(`${root}/notifications/${eventCode}`, { enabled });
}

export function getWhatsAppAutomations() {
  return axios.get(`${root}/automations`);
}

export function updateWhatsAppPolicy(body) {
  return axios.put(`${root}/automations/policy`, body);
}

export function updateWhatsAppAutomation(code, body) {
  return axios.put(`${root}/automations/${code}`, body);
}

export function getWhatsAppContacts(params) {
  return axios.get(`${root}/contacts`, { params });
}

export function getWhatsAppTemplates() {
  return axios.get(`${root}/templates`);
}

export function saveWhatsAppTemplate(code, body) {
  return axios.put(`${root}/templates/${code}`, { body });
}

export function restoreWhatsAppTemplate(code) {
  return axios.post(`${root}/templates/${code}/restore`);
}

export function testWhatsAppTemplate(code, phone) {
  return axios.post(`${root}/templates/${code}/test`, { phone });
}

export function getWhatsAppMessages(params) {
  return axios.get(`${root}/messages`, { params });
}

export function cancelWhatsAppMessage(id) {
  return axios.post(`${root}/messages/${id}/cancel`);
}

export function getStoreWhatsAppChannel(slug) {
  return axios.get(`${API_BASE_URL}/api/public/delivery/${encodeURIComponent(slug)}/whatsapp`);
}

export function getOrderWhatsApp(publicToken) {
  return axios.get(`${API_BASE_URL}/api/public/delivery/orders/${encodeURIComponent(publicToken)}/whatsapp`);
}

export function registerOrderWhatsAppClick(publicToken) {
  return axios.post(`${API_BASE_URL}/api/public/delivery/orders/${encodeURIComponent(publicToken)}/whatsapp-click`);
}
