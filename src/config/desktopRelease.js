/**
 * Endereço fixo que a publicação da Desktop (desktop/scripts/publish-r2.js) regrava a cada versão
 * aprovada: o botão "Baixar" entrega sempre a última, sem novo deploy do site.
 */
export const DESKTOP_STABLE_DOWNLOAD_URL = 'https://updates.weper.com.br/windows/stable/Weper-Desktop-Setup-x64.exe';

/**
 * Instalador da Weper Desktop. REACT_APP_DESKTOP_DOWNLOAD_URL troca o endereço (vazio desliga o
 * botão); a versão é opcional, porque o link fixo acompanha sozinho a última publicada.
 */
export const DESKTOP_RELEASE = Object.freeze({
  version: process.env.REACT_APP_DESKTOP_VERSION || '',
  downloadUrl: process.env.REACT_APP_DESKTOP_DOWNLOAD_URL ?? DESKTOP_STABLE_DOWNLOAD_URL,
  sha256: process.env.REACT_APP_DESKTOP_SHA256 || '',
  sizeMb: Number(process.env.REACT_APP_DESKTOP_SIZE_MB) || null,
});

export function isDesktopReleaseAvailable(release = DESKTOP_RELEASE) {
  if (release?.version && !/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(release.version)) return false;
  try {
    const url = new URL(release.downloadUrl);
    return url.protocol === 'https:' && !url.username && !url.password && /\.exe$/i.test(url.pathname);
  } catch {
    return false;
  }
}
