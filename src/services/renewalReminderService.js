import axios from 'axios';
import './apiConfig';
import { growthPlatform } from './growthService';

const root = '/api/billing/subscription/reminder';
const SIMULATION_KEY = 'weper.renewalReminder.simulatedAt';
const SIMULATION_PARAM = 'renovacao-em';

/**
 * Homologação: `?renovacao-em=2027-01-02T10:00` mostra o lembrete como naquele momento, até fechar a aba.
 * `?renovacao-em=limpar` volta ao normal e libera os pop-ups de novo. O servidor de produção recusa.
 */
export async function readSimulation() {
  try {
    const value = new URLSearchParams(window.location.search).get(SIMULATION_PARAM);
    if (value === 'limpar') {
      window.sessionStorage.removeItem(SIMULATION_KEY);
      await axios.delete(`${root}/simulation`);
    } else if (value) {
      window.sessionStorage.setItem(SIMULATION_KEY, value);
    }
  } catch {
    // Sem simulação, vale a data de hoje.
  }
}

function params() {
  try {
    const simulatedAt = window.sessionStorage.getItem(SIMULATION_KEY);
    return simulatedAt ? { params: { simulatedAt } } : {};
  } catch {
    return {};
  }
}

export async function getRenewalReminder() {
  return (await axios.get(root, params()))?.data || null;
}

/** Reserva o pop-up. Falso quando outra aba ou aparelho já mostrou. */
export async function claimRenewalPopup() {
  return Boolean((await axios.post(`${root}/shown`, { platform: growthPlatform() }, params()))?.data?.shown);
}

/** CLOSED, LATER, RENEW_POPUP ou RENEW_BANNER. Falha em silêncio: a exibição já foi reservada. */
export async function trackRenewal(action) {
  try {
    await axios.post(`${root}/actions`, { action, platform: growthPlatform() }, params());
  } catch {
    // Sem registro, só a estatística perde.
  }
}

/** Mensalidade a pagar. O servidor reaproveita a que existe e nunca cria duas do mesmo mês. */
export async function prepareRenewal() {
  return (await axios.post(`${root}/renewal`, null, params()))?.data?.invoiceId || null;
}
