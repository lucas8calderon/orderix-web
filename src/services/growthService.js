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

/** A loja participa do Meu Crescimento? Falha conta como não. */
export async function getGrowthStatus() {
  return Boolean((await axios.get(`${root}/status`))?.data?.enabled);
}

export async function getGrowthCenter() {
  return (await axios.get(`${root}/overview`)).data;
}

export async function getGrowthInsights() {
  const rows = (await axios.get(`${root}/insights`))?.data;
  return Array.isArray(rows) ? rows : [];
}

/** SEEN, ACTED ou DISMISSED. Como toda medição, falha em silêncio. */
export async function markInsight(id, action) {
  try {
    await axios.post(`${root}/insights/${id}/actions`, { action });
  } catch {
    // Sem registro, a sugestão só aparece de novo.
  }
}

export async function openRecap(id) {
  return (await axios.post(`${root}/recaps/${id}/open`, { platform: growthPlatform() })).data;
}

/** Nome, logo e cor da loja para a arte. */
export async function getGrowthBrand() {
  return (await axios.get(`${root}/brand`)).data;
}

/** EXPORTED ou SHARE_STARTED. O servidor não recebe a imagem nem os números escolhidos. */
export async function trackShare(id, action, format) {
  try {
    await axios.post(`${root}/recaps/${id}/shares`, { action, format, platform: growthPlatform() });
  } catch {
    // Sem registro, só a estatística perde.
  }
}

export async function saveRecapProgress(id, slide, finished) {
  try {
    await axios.put(`${root}/recaps/${id}/progress`, { slide, finished });
  } catch {
    // Sem registro, a próxima abertura começa do início.
  }
}
