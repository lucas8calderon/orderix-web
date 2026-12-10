import {
  PATHS,
  PLANS,
  ROLES,
  formatPlanSummary,
  canAccessRoute,
  isLimitedSubscription,
  limitedSubscriptionPaths,
  formatDate,
  getDefaultRouteByRole,
  getPostLoginPath,
  getRestaurantId,
  hasPermission,
  hasStoreContext,
  isPartnerAreaPath,
  isPlatformAdmin,
  partnerCanOpenCrm,
  isPublicPath,
  isStoreAdmin,
  toDateInputValue,
} from './accessControl';

function user(overrides) {
  return {
    id: 1,
    name: 'Teste',
    role: ROLES.ADMIN,
    storeId: 10,
    storeName: 'Loja Teste',
    subscriptionActive: true,
    subscriptionStatus: 'ACTIVE',
    ...overrides,
  };
}

describe('getRestaurantId', () => {
  it('retorna storeId (restaurantId conceitual)', () => {
    expect(getRestaurantId(user({ storeId: 42 }))).toBe(42);
  });

  it('não lê query string — só a sessão', () => {
    expect(getRestaurantId(user({ storeId: 7 }))).toBe(7);
  });
});

describe('getPostLoginPath / getDefaultRouteByRole', () => {
  it('MASTER e SUPER_ADMIN vão para o admin', () => {
    expect(getPostLoginPath(user({ role: ROLES.MASTER, storeId: null }))).toBe(PATHS.ADMIN_DASHBOARD);
    expect(getDefaultRouteByRole(user({ role: ROLES.SUPER_ADMIN, storeId: null }))).toBe(PATHS.ADMIN_DASHBOARD);
  });

  it('ADMIN e STORE_ADMIN vão para o dashboard da loja', () => {
    expect(getPostLoginPath(user({ role: ROLES.ADMIN }))).toBe(PATHS.APP_DASHBOARD);
    expect(getPostLoginPath(user({ role: ROLES.STORE_ADMIN }))).toBe(PATHS.APP_DASHBOARD);
  });

  it('operadores vão para a tela da função', () => {
    expect(getPostLoginPath(user({ role: ROLES.CASHIER }))).toBe(PATHS.APP_ATENDIMENTO);
    expect(getPostLoginPath(user({ role: ROLES.KITCHEN }))).toBe(PATHS.APP_COZINHA);
    expect(getPostLoginPath(user({ role: ROLES.WAITER }))).toBe(PATHS.APP_GARCOM);
  });

  it('assinatura inativa bloqueia a loja', () => {
    expect(getPostLoginPath(user({ subscriptionActive: false, subscriptionStatus: 'BLOCKED' })))
      .toBe(PATHS.SUBSCRIPTION_BLOCKED);
    expect(getPostLoginPath(user({ subscriptionActive: false, subscriptionStatus: 'PENDING' })))
      .toBe(PATHS.SUBSCRIPTION_BLOCKED);
  });
});

describe('isPublicPath', () => {
  it('trata /cardapio/:slug como rota pública', () => {
    expect(isPublicPath('/cardapio/mcdonalds')).toBe(true);
    expect(isPublicPath('/cardapio')).toBe(true);
    expect(isPublicPath('/app/dashboard')).toBe(false);
  });

  it('trata /delivery/:slug e acompanhamento como rotas públicas', () => {
    expect(isPublicPath('/delivery/padaria')).toBe(true);
    expect(isPublicPath('/delivery/pedido/abc')).toBe(true);
    expect(isPublicPath('/delivery/padaria/conta/pedidos')).toBe(true);
    expect(isPublicPath('/delivery')).toBe(true);
  });

  it('trata a página do motoboy como rota pública', () => {
    expect(isPublicPath('/rotas')).toBe(true);
    expect(isPublicPath('/rotas/abc')).toBe(true);
    expect(isPublicPath('/rotas/')).toBe(true);
    expect(isPublicPath('/entrega/abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNO12')).toBe(true);
    expect(isPublicPath('/app/atendimento')).toBe(false);
  });

  it('trata /parceiros como rota pública', () => {
    expect(isPublicPath(PATHS.PARTNERS)).toBe(true);
    expect(isPublicPath('/parceiros')).toBe(true);
    expect(isPublicPath('/parceiros/')).toBe(true);
  });

  it('trata /demo e /demo/:slug como rotas públicas', () => {
    expect(isPublicPath(PATHS.DEMO)).toBe(true);
    expect(isPublicPath('/demo')).toBe(true);
    expect(isPublicPath('/demo/weper-burger')).toBe(true);
    expect(isPublicPath('/demo/weper-pizza')).toBe(true);
    expect(isPublicPath('/app/dashboard')).toBe(false);
  });

  it('trata contratação e convite como rotas públicas', () => {
    expect(isPublicPath('/contratar')).toBe(true);
    expect(isPublicPath('/contratar/retorno')).toBe(true);
    expect(isPublicPath('/convite')).toBe(true);
    expect(isPublicPath(PATHS.SIGNUP)).toBe(true);
    expect(isPublicPath(PATHS.SIGNUP_RETURN)).toBe(true);
    expect(isPublicPath(PATHS.INVITE)).toBe(true);
  });
});

describe('canAccessRoute', () => {
  it('CASHIER acessa atendimento e é recusado em produtos', () => {
    const cashier = user({ role: ROLES.CASHIER });
    expect(canAccessRoute(cashier, PATHS.APP_ATENDIMENTO)).toBe(true);
    expect(canAccessRoute(cashier, PATHS.APP_PRODUTOS)).toBe(false);
    expect(canAccessRoute(cashier, PATHS.APP_DASHBOARD)).toBe(false);
  });

  it('KITCHEN acessa cozinha e é recusado no dashboard', () => {
    const kitchen = user({ role: ROLES.KITCHEN });
    expect(canAccessRoute(kitchen, PATHS.APP_COZINHA)).toBe(true);
    expect(canAccessRoute(kitchen, PATHS.APP_DASHBOARD)).toBe(false);
  });

  it('WAITER acessa só a área do garçom', () => {
    const waiter = user({ role: ROLES.WAITER });
    expect(canAccessRoute(waiter, PATHS.APP_GARCOM)).toBe(true);
    expect(canAccessRoute(waiter, PATHS.APP_ATENDIMENTO)).toBe(false);
  });

  it('CRM_OPERATOR entra só no CRM e volta para /admin/crm depois do login', () => {
    const operator = user({ role: ROLES.CRM_OPERATOR, storeId: null, subscriptionActive: false });
    expect(getPostLoginPath(operator)).toBe(PATHS.ADMIN_CRM);
    expect(canAccessRoute(operator, PATHS.ADMIN_CRM)).toBe(true);
    expect(canAccessRoute(operator, PATHS.ADMIN_DASHBOARD)).toBe(false);
    expect(canAccessRoute(operator, PATHS.ADMIN_ASSINATURAS)).toBe(false);
    expect(canAccessRoute(operator, PATHS.ADMIN_ESTABELECIMENTOS)).toBe(false);
    expect(canAccessRoute(operator, PATHS.ADMIN_PARTNERS)).toBe(false);
    expect(canAccessRoute(operator, PATHS.ADMIN_INTEGRACOES)).toBe(false);
    expect(canAccessRoute(operator, PATHS.APP_DASHBOARD)).toBe(false);
    expect(hasPermission(operator, 'crm.operate')).toBe(true);
    expect(hasPermission(operator, 'crm.manage')).toBe(false);
  });

  it('MASTER não entra em /app e entra em /admin', () => {
    const master = user({ role: ROLES.MASTER, storeId: null });
    expect(canAccessRoute(master, PATHS.APP_DASHBOARD)).toBe(false);
    expect(canAccessRoute(master, PATHS.ADMIN_DASHBOARD)).toBe(true);
    expect(canAccessRoute(master, PATHS.ADMIN_ESTABELECIMENTOS)).toBe(true);
    expect(canAccessRoute(master, PATHS.ADMIN_RESTAURANTES)).toBe(true);
    expect(canAccessRoute(master, PATHS.ADMIN_ASSINATURAS)).toBe(true);
    expect(canAccessRoute(master, PATHS.ADMIN_CRM)).toBe(true);
    expect(canAccessRoute(master, PATHS.ADMIN_CONTRATACOES)).toBe(true);
    expect(canAccessRoute(master, PATHS.ADMIN_INTEGRACOES)).toBe(true);
    expect(canAccessRoute(user({ role: ROLES.SUPER_ADMIN, storeId: null }), PATHS.ADMIN_INTEGRACOES)).toBe(true);
    expect(canAccessRoute(user({ role: ROLES.ADMIN }), PATHS.ADMIN_INTEGRACOES)).toBe(false);
    expect(canAccessRoute(user({ role: ROLES.ADMIN }), PATHS.ADMIN_CONTRATACOES)).toBe(false);
    expect(canAccessRoute(user({ role: ROLES.ADMIN }), PATHS.ADMIN_CRM)).toBe(false);
  });

  it('ADMIN acessa configurações da loja', () => {
    expect(canAccessRoute(user({ role: ROLES.ADMIN }), PATHS.APP_CONFIGURACOES)).toBe(true);
    expect(canAccessRoute(user({ role: ROLES.CASHIER }), PATHS.APP_CONFIGURACOES)).toBe(false);
  });

  it('ADMIN acessa WhatsApp e o caixa não', () => {
    expect(canAccessRoute(user({ role: ROLES.ADMIN }), PATHS.APP_WHATSAPP)).toBe(true);
    expect(canAccessRoute(user({ role: ROLES.CASHIER }), PATHS.APP_WHATSAPP)).toBe(false);
  });

  it('ADMIN acessa sub-rotas de configurações', () => {
    expect(canAccessRoute(user({ role: ROLES.ADMIN }), `${PATHS.APP_CONFIGURACOES}/geral`)).toBe(true);
    expect(canAccessRoute(user({ role: ROLES.ADMIN }), `${PATHS.APP_CONFIGURACOES}/delivery`)).toBe(true);
    expect(canAccessRoute(user({ role: ROLES.CASHIER }), `${PATHS.APP_CONFIGURACOES}/geral`)).toBe(false);
  });

  it('rotas incompletas /app e /admin não são acessíveis (redirect para o default)', () => {
    expect(canAccessRoute(user({ role: ROLES.ADMIN }), PATHS.APP)).toBe(false);
    expect(canAccessRoute(user({ role: ROLES.MASTER, storeId: null }), PATHS.ADMIN)).toBe(false);
  });

  it('no 8º dia a loja consulta, regulariza e conclui pedido já aberto', () => {
    const admin = user({ subscriptionActive: false, subscriptionStatus: 'BLOCKED' });
    expect(isLimitedSubscription(admin)).toBe(true);
    expect(limitedSubscriptionPaths(admin)).toEqual([
      PATHS.APP_DASHBOARD,
      PATHS.APP_CONFIGURACOES,
      PATHS.APP_WHATSAPP,
      PATHS.APP_ATENDIMENTO,
      PATHS.APP_COZINHA,
    ]);
    expect(canAccessRoute(admin, PATHS.APP_WHATSAPP)).toBe(true);
    expect(canAccessRoute(admin, PATHS.APP_DASHBOARD)).toBe(true);
    expect(canAccessRoute(admin, `${PATHS.APP_CONFIGURACOES}/empresa`)).toBe(true);
    expect(canAccessRoute(admin, PATHS.APP_ATENDIMENTO)).toBe(true);
    expect(canAccessRoute(admin, PATHS.APP_PRODUTOS)).toBe(false);
    expect(canAccessRoute(admin, PATHS.SUBSCRIPTION_BLOCKED)).toBe(true);

    const pending = user({ subscriptionActive: false, subscriptionStatus: 'PENDING' });
    expect(isLimitedSubscription(pending)).toBe(true);
    expect(canAccessRoute(pending, PATHS.APP_DASHBOARD)).toBe(true);
    expect(canAccessRoute(pending, `${PATHS.APP_CONFIGURACOES}/empresa`)).toBe(true);
    expect(canAccessRoute(pending, PATHS.APP_PRODUTOS)).toBe(false);

    const kitchen = user({ role: ROLES.KITCHEN, subscriptionActive: false, subscriptionStatus: 'BLOCKED' });
    expect(canAccessRoute(kitchen, PATHS.APP_COZINHA)).toBe(true);
    expect(canAccessRoute(kitchen, PATHS.APP_CONFIGURACOES)).toBe(false);
    expect(canAccessRoute(kitchen, PATHS.APP_DASHBOARD)).toBe(false);
  });

  it('loja sem storeId não acessa rotas de restaurante', () => {
    const orphan = user({ storeId: null });
    expect(hasStoreContext(orphan)).toBe(false);
    expect(canAccessRoute(orphan, PATHS.APP_DASHBOARD)).toBe(false);
  });
});

describe('roles auxiliares', () => {
  it('trata ADMIN e STORE_ADMIN como admin da loja', () => {
    expect(isStoreAdmin(user({ role: ROLES.ADMIN }))).toBe(true);
    expect(isStoreAdmin(user({ role: ROLES.STORE_ADMIN }))).toBe(true);
    expect(isPlatformAdmin(user({ role: ROLES.SUPER_ADMIN, storeId: null }))).toBe(true);
  });

  it('hasPermission é um stub por role', () => {
    expect(hasPermission(user({ role: ROLES.CASHIER }), 'store.floor')).toBe(true);
    expect(hasPermission(user({ role: ROLES.CASHIER }), 'store.catalog')).toBe(false);
    expect(hasPermission(user({ role: ROLES.MASTER, storeId: null }), 'crm.manage')).toBe(true);
    expect(hasPermission(user({ role: ROLES.ADMIN }), 'crm.manage')).toBe(false);
  });
});

describe('faixas comerciais', () => {
  it('expõe os quatro planos da oferta e mantém o rótulo de quem já contratou outro', () => {
    expect(Object.keys(PLANS)).toEqual(['PLAN_01', 'PLAN_02', 'PLAN_04', 'PLAN_06']);
    expect(Object.values(PLANS).map((plan) => plan.price)).toEqual([39.9, 69.9, 99.9, 199.9]);
    const summary = (code) => formatPlanSummary(code).replaceAll('\u00a0', ' ');
    expect(summary('PLAN_01')).toBe('Inicial · Até R$ 3 mil');
    expect(summary('PLAN_02')).toBe('Essencial · De R$ 3 mil a R$ 10 mil');
    expect(summary('PLAN_04')).toBe('Profissional · De R$ 10 mil a R$ 30 mil');
    expect(summary('PLAN_06')).toBe('Premium · Acima de R$ 30 mil');
    expect(summary('PLAN_05')).toBe('Avançado · De R$ 20.000,01 até R$ 50.000');
    expect(summary('PLAN_03')).toBe('Crescimento · De R$ 5.000,01 até R$ 10.000');
    expect(summary('PLAN_07')).toBe('Enterprise · Acima de R$ 100.000');
    expect(formatPlanSummary('PLAN_TEST')).toBe('Plano teste · Homologação R$ 5,00');
    expect(formatPlanSummary('BASIC')).toBe('BASIC');
  });
});

describe('formatDate / toDateInputValue', () => {
  it('formata ISO, yyyyMMdd e array Jackson como dd/MM/yyyy', () => {
    expect(formatDate('2026-10-21')).toBe('21/10/2026');
    expect(formatDate('20261021')).toBe('21/10/2026');
    expect(formatDate([2026, 10, 21])).toBe('21/10/2026');
    expect(formatDate(null)).toBe('—');
  });

  it('normaliza para input type=date (yyyy-MM-dd)', () => {
    expect(toDateInputValue('20261021')).toBe('2026-10-21');
    expect(toDateInputValue([2026, 10, 21])).toBe('2026-10-21');
    expect(toDateInputValue('2026-10-21T00:00:00')).toBe('2026-10-21');
  });
});

describe('parceiros', () => {
  const partner = { id: 5, role: ROLES.PARTNER, partnerId: 9, name: 'Ana Silva' };

  it('só o parceiro ativo abre os leads na interface', () => {
    expect(partnerCanOpenCrm({ role: ROLES.PARTNER, status: 'ACTIVE' })).toBe(true);
    expect(partnerCanOpenCrm({ role: ROLES.PARTNER, status: 'PENDING_VERIFICATION' })).toBe(false);
    expect(partnerCanOpenCrm({ role: ROLES.PARTNER })).toBe(false);
    expect(partnerCanOpenCrm({ role: ROLES.CRM_OPERATOR, status: 'ACTIVE' })).toBe(false);
  });

  it('PARTNER vai para o dashboard de parceiros após o login', () => {
    expect(getPostLoginPath(partner)).toBe(PATHS.PARTNERS_DASHBOARD);
    expect(getDefaultRouteByRole(partner)).toBe('/parceiros/dashboard');
  });

  it('PARTNER acessa só a própria área, nunca /app, /admin ou bloqueio de assinatura', () => {
    expect(canAccessRoute(partner, PATHS.PARTNERS_DASHBOARD)).toBe(true);
    expect(canAccessRoute(partner, PATHS.PARTNERS_LEADS)).toBe(true);
    expect(canAccessRoute(partner, PATHS.PARTNERS_PROFILE)).toBe(true);
    expect(canAccessRoute(partner, PATHS.PARTNERS_PAYOUTS)).toBe(true);
    expect(canAccessRoute(partner, PATHS.APP_DASHBOARD)).toBe(false);
    expect(canAccessRoute(partner, PATHS.ADMIN_DASHBOARD)).toBe(false);
    expect(canAccessRoute(partner, PATHS.ADMIN_CRM)).toBe(false);
    expect(canAccessRoute(partner, PATHS.ADMIN_PARTNERS)).toBe(false);
    expect(canAccessRoute(partner, PATHS.SUBSCRIPTION_BLOCKED)).toBe(false);
  });

  it('outras roles não entram na área de parceiros', () => {
    expect(canAccessRoute(user({ role: ROLES.ADMIN }), PATHS.PARTNERS_DASHBOARD)).toBe(false);
    expect(canAccessRoute(user({ role: ROLES.MASTER, storeId: null }), PATHS.PARTNERS_PAYOUTS)).toBe(false);
  });

  it('só MASTER e SUPER_ADMIN acessam /admin/parceiros', () => {
    expect(canAccessRoute(user({ role: ROLES.MASTER, storeId: null }), PATHS.ADMIN_PARTNERS)).toBe(true);
    expect(canAccessRoute(user({ role: ROLES.SUPER_ADMIN, storeId: null }), PATHS.ADMIN_PARTNERS)).toBe(true);
    expect(canAccessRoute(user({ role: ROLES.ADMIN }), PATHS.ADMIN_PARTNERS)).toBe(false);
  });

  it('login, recuperação e redefinição são públicos; a área autenticada não', () => {
    expect(isPublicPath(PATHS.PARTNERS_LOGIN)).toBe(true);
    expect(isPublicPath(PATHS.PARTNERS_RECOVERY)).toBe(true);
    expect(isPublicPath(PATHS.PARTNERS_RESET)).toBe(true);
    expect(isPublicPath(PATHS.PARTNERS_DASHBOARD)).toBe(false);
    expect(isPartnerAreaPath('/parceiros/perfil')).toBe(true);
    expect(isPartnerAreaPath('/parceiros/login')).toBe(false);
    expect(isPartnerAreaPath('/parceiros')).toBe(false);
  });
});
