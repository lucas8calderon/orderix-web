import axios from 'axios';
import './apiConfig';

const root = '/api/billing/growth';

export function growthPlatform() {
  if (window.weperDesktop) return 'DESKTOP';
  return window.innerWidth < 768 ? 'MOBILE' : 'WEB';
}

/** Aviso que cabe agora. O servidor decide; sem conteúdo quando não há nada a mostrar. */
export async function nextGrowthPrompt() {
  return (await axios.post(`${root}/prompts/next`))?.data?.id || null;
}

/** Reserva o aviso para este aparelho e devolve o conteúdo. Nulo se outro já mostrou. */
export async function claimGrowthPrompt(id) {
  return (await axios.post(`${root}/prompts/${id}/shown`, { platform: growthPlatform() }))?.data || null;
}

/** Medição nunca atrapalha a tela: falha em silêncio. */
export async function trackGrowth(action, { promptId = null, trigger = null } = {}) {
  try {
    await axios.post(`${root}/interactions`, { promptId, trigger, action, platform: growthPlatform() });
  } catch {
    // Sem registro, só a estatística perde.
  }
}

export async function getGrowthSimulation() {
  return (await axios.get(`${root}/simulation`)).data;
}

export async function getGrowthPreferences() {
  return (await axios.get(`${root}/preferences`)).data;
}

export async function saveGrowthPreferences(commercialMessages) {
  return (await axios.put(`${root}/preferences`, { commercialMessages })).data;
}
