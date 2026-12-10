/**
 * Instalador publicado da Weper Desktop. Vem do build (variáveis REACT_APP_DESKTOP_*), vazio por
 * padrão: sem versão e sem URL https de um .exe, a página /download mostra o botão desligado.
 * Nunca colocar aqui um link que ainda não existe.
 */
export const DESKTOP_RELEASE = Object.freeze({
  version: process.env.REACT_APP_DESKTOP_VERSION || '',
  downloadUrl: process.env.REACT_APP_DESKTOP_DOWNLOAD_URL || '',
  sha256: process.env.REACT_APP_DESKTOP_SHA256 || '',
  sizeMb: Number(process.env.REACT_APP_DESKTOP_SIZE_MB) || null,
});

export function isDesktopReleaseAvailable(release = DESKTOP_RELEASE) {
  if (!release?.version || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(release.version)) return false;
  try {
    const url = new URL(release.downloadUrl);
    return url.protocol === 'https:' && !url.username && !url.password && /\.exe$/i.test(url.pathname);
  } catch {
    return false;
  }
}
