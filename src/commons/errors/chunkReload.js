const STORAGE_KEY = 'weper.chunk-reload-at';
const COOLDOWN_MS = 60 * 1000;

/**
 * Depois de um deploy, a aba que ficou aberta pede um pedaço do app que não existe mais. O servidor
 * devolve o index.html no lugar (rewrite da SPA), e o navegador acusa erro de chunk ou de CSS.
 */
export function isChunkLoadError(error) {
  if (!error) return false;
  return error.name === 'ChunkLoadError'
    || /Loading (CSS )?chunk [\w-]+ failed/i.test(String(error.message || ''));
}

/**
 * Recarrega a página uma vez para buscar a versão nova. Devolve false quando já recarregou há pouco
 * (ou não há como registrar isso): aí quem chama mostra o aviso, em vez de recarregar sem parar.
 */
export function reloadOnceForNewVersion({
  storage = () => window.sessionStorage,
  now = Date.now(),
  reload = () => window.location.reload(),
} = {}) {
  try {
    const store = storage();
    const last = Number(store.getItem(STORAGE_KEY)) || 0;
    if (now - last < COOLDOWN_MS) return false;
    store.setItem(STORAGE_KEY, String(now));
  } catch {
    return false;
  }
  reload();
  return true;
}
