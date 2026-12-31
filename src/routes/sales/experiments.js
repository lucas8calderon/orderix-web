/**
 * Testes A/B da página de vendas.
 *
 * Só o primeiro teste ativo roda: com dois ao mesmo tempo, o resultado de um contamina o outro.
 * Para começar, mude `active` para true em UM deles. Com todos desligados, todo mundo vê a versão A.
 * Para conferir uma versão sem contar: /vendas?teste=titulo&variante=b
 */
import { hasAnalyticsConsent } from '../../analytics/analyticsConsent';

export const EXPERIMENTS = [
  { id: 'titulo', active: false, variants: ['a', 'b'] },
  { id: 'midia', active: false, variants: ['a', 'b'] },
  { id: 'preco', active: false, variants: ['a', 'b'] },
  { id: 'calculadora', active: false, variants: ['a', 'b'] },
  { id: 'botao', active: false, variants: ['a', 'b'] },
];

const KEY = 'weper.vendas.teste';

function read(storage, id) {
  try {
    return window[storage].getItem(`${KEY}.${id}`);
  } catch {
    return null;
  }
}

function write(storage, id, value) {
  try {
    window[storage].setItem(`${KEY}.${id}`, value);
  } catch {
    // Sem armazenamento, a versão vale só nesta visita.
  }
}

/**
 * @returns {{id: string, variant: string, counts: boolean}}
 * `counts` é falso na versão padrão e na conferência manual: nenhuma das duas entra no resultado.
 */
export function resolveExperiment(search = '', experiments = EXPERIMENTS, random = Math.random) {
  const params = new URLSearchParams(search);
  const preview = experiments.find((item) => item.id === params.get('teste'));
  if (preview && preview.variants.includes(params.get('variante'))) {
    return { id: preview.id, variant: params.get('variante'), counts: false };
  }
  const running = experiments.find((item) => item.active);
  if (!running) return { id: '', variant: 'a', counts: false };
  const saved = read('localStorage', running.id) || read('sessionStorage', running.id);
  const variant = running.variants.includes(saved)
    ? saved
    : running.variants[Math.min(Math.floor(random() * running.variants.length), running.variants.length - 1)];
  // Entre visitas a versão só fica guardada com o consentimento; sem ele, dura até fechar a aba.
  write(hasAnalyticsConsent() ? 'localStorage' : 'sessionStorage', running.id, variant);
  return { id: running.id, variant, counts: true };
}

export function variantOf(experiment, id) {
  return experiment.id === id ? experiment.variant : 'a';
}
