import { lazy } from 'react';

const named = (loader, name) => () => loader().then((module) => ({ default: module[name] }));

/** Uma entrada por tela do painel. Cada uma é um arquivo próprio: abrir o caixa não baixa o marketing. */
const LOADERS = {
  dashboard: named(() => import('./dashboard-gerencial/DashboardGerencial'), 'DashboardGerencial'),
  crescimento: () => import('./growth/GrowthCenter'),
  financeiro: () => import('./financeiro/Financeiro'),
  colaboradores: named(() => import('./employees/Employees'), 'Employees'),
  produtos: named(() => import('./menu/Menu'), 'Menu'),
  estoque: () => import('./inventory/Inventory'),
  fidelizacao: () => import('./loyalty/LoyaltyAdmin'),
  marketing: () => import('./marketing/MarketingHub'),
  'primeira-compra': () => import('./marketing/FirstPurchaseAdmin'),
  atendimento: named(() => import('./atendimento/Atendimento'), 'Atendimento'),
  encomendas: () => import('./encomendas/ScheduledOrders'),
  cozinha: named(() => import('./kitchen/Kitchen'), 'Kitchen'),
  garcom: () => import('./WaiterHome'),
  configuracoes: named(() => import('./settings/Settings'), 'Settings'),
  whatsapp: () => import('./whatsapp/WhatsAppPanel'),
  integracoes: () => import('./connect/IntegrationsHub'),
};

export const DASHBOARD_SCREENS = Object.fromEntries(
  Object.entries(LOADERS).map(([slug, loader]) => [slug, lazy(loader)]),
);

/**
 * Baixa as outras telas do usuário quando o navegador está ocioso. A troca de tela fica imediata e
 * continua funcionando se a internet cair ou se sair uma versão nova com a aba aberta.
 */
export function preloadScreens(slugs, { delayMs = 2500 } = {}) {
  let cancelled = false;
  const queue = slugs.filter((slug) => LOADERS[slug]);
  const next = () => {
    const slug = queue.shift();
    if (cancelled || !slug) return;
    LOADERS[slug]().catch(() => {}).then(next);
  };
  const timer = window.setTimeout(() => {
    if (window.requestIdleCallback) window.requestIdleCallback(next, { timeout: 5000 });
    else next();
  }, delayMs);
  return () => {
    cancelled = true;
    window.clearTimeout(timer);
  };
}
