import * as React from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { dashboardItems } from './listItems';
import { DASHBOARD_SCREENS, preloadScreens } from './dashboardScreens';
import FirstPurchaseSuggestion from './marketing/FirstPurchaseSuggestion';
import { getCurrentUser, logout } from '../../services/authService';
import { canAccessRoute, getPostLoginPath, getRoleLabel, getVisibleDashboardItems, isStoreAdmin, PATHS } from '../../services/accessControl';
import { AppShell } from '../../commons/components/AppShell';
import { ErrorBoundary } from '../../commons/errors/ErrorBoundary';
import { RenewalReminder } from './renewal/RenewalReminder';
import { useRenewalReminder } from './renewal/useRenewalReminder';
import { NewOrderAlert } from './newOrderAlert/NewOrderAlert';
import { DesktopRuntime } from '../../desktop/DesktopRuntime';
import WelcomeOnboarding from './onboarding/WelcomeOnboarding';
import SetupChecklist from './onboarding/SetupChecklist';
import HelpMenu from './onboarding/HelpMenu';
import { useOnboarding } from './onboarding/useOnboarding';
import { useSchedulingMode } from './encomendas/useSchedulingMode';
import { useGrowthStatus } from './growth/useGrowthStatus';
import { useFinanceStatus } from './financeiro/useFinanceStatus';
import { SCHEDULING_MODES } from '../../services/orderSchedule';
import { useWeperConnect } from '../../services/addonService';
import { trackGrowth } from '../../services/growthService';
import { ConnectOfferSkeleton } from '../billing/addons/ConnectOfferSkeleton';
import weperLogo from '../../assets/images/weper-logo.png';
import weperMark from '../../assets/images/weper-mark-w.png';
import './Workspace.css';
import './WorkspaceRebrand.css';

/** Só baixa para quem vê a oferta. */
const WeperConnectOffer = React.lazy(() => import('../billing/addons/WeperConnectOffer')
  .then((module) => ({ default: module.WeperConnectOffer })));

const GROUPS = [
  { label: 'Visão geral', slugs: ['dashboard', 'crescimento'] },
  { label: 'Operação', slugs: ['atendimento', 'encomendas', 'cozinha', 'garcom'] },
  { label: 'Gestão', slugs: ['financeiro', 'produtos', 'estoque', 'colaboradores'] },
  { label: 'Marketing e Vendas', slugs: ['marketing', 'fidelizacao', 'primeira-compra', 'whatsapp'] },
  { label: 'Sistema', slugs: ['integracoes', 'configuracoes'] },
];

/** Telas do Weper Connect. Sem o módulo, o item fica no menu com cadeado e abre a oferta. */
const CONNECT_SLUGS = ['whatsapp', 'integracoes'];

function ScreenLoading() {
  return (
    <Box role="status" aria-label="Carregando a tela" sx={{ display: 'flex', justifyContent: 'center', py: 12 }}>
      <CircularProgress size={32} />
    </Box>
  );
}

export default function Dashboard() {
  const user = getCurrentUser();
  const { section } = useParams();
  const allowedItems = getVisibleDashboardItems(user, dashboardItems)
    .filter((item) => canAccessRoute(user, item.path));
  const schedulingMode = useSchedulingMode(allowedItems.some((item) => item.slug === 'encomendas'));
  // Enquanto o modelo da loja carrega, o item só existe para quem já abriu o endereço da agenda.
  const showScheduling = schedulingMode ? schedulingMode !== SCHEDULING_MODES.READY_ONLY : section === 'encomendas';
  const growthOn = useGrowthStatus(allowedItems.some((item) => item.slug === 'crescimento'));
  const showGrowth = growthOn ?? section === 'crescimento';
  const financeOn = useFinanceStatus(allowedItems.some((item) => item.slug === 'financeiro'));
  const showFinance = financeOn ?? section === 'financeiro';
  const visibleItems = allowedItems.filter((item) => (item.slug !== 'encomendas' || showScheduling)
    && (item.slug !== 'crescimento' || showGrowth)
    && (item.slug !== 'financeiro' || showFinance));
  const connect = useWeperConnect(allowedItems.some((item) => CONNECT_SLUGS.includes(item.slug)));
  // Consulta do que ficou salvo. As alterações continuam bloqueadas no servidor.
  const [browseConnect, setBrowseConnect] = React.useState('');
  const navigate = useNavigate();
  const { growthPromptId, growthTrigger } = useLocation().state || {};
  const [navIntent, setNavIntent] = React.useState(null);
  const selectedItem = visibleItems.find((item) => item.slug === section);
  const onboarding = useOnboarding(user);
  const renewal = useRenewalReminder({ enabled: isStoreAdmin(user), section, hold: onboarding.welcomeOpen });
  const storeName = user?.storeName || 'Weper';
  const screenTitle = selectedItem?.title;

  // Quem trabalha com várias abas (caixa, cozinha, cardápio) precisa saber qual é qual.
  React.useEffect(() => {
    if (!screenTitle) return undefined;
    const previous = document.title;
    document.title = `${screenTitle} | ${storeName}`;
    return () => { document.title = previous; };
  }, [screenTitle, storeName]);

  const visibleSlugs = visibleItems.map((item) => item.slug).join(',');
  React.useEffect(() => preloadScreens(visibleSlugs.split(',')), [visibleSlugs]);

  const goToScreen = (title, intent) => {
    const item = visibleItems.find((entry) => entry.title === title);
    if (!item) return;
    setNavIntent(intent || null);
    navigate(item.path);
  };

  const handleLogout = () => {
    logout();
    navigate(PATHS.LOGIN);
  };

  const screenProps = {
    // Quem está nas boas-vindas, ou vê o lembrete de renovação, não recebe outro aviso por cima.
    dashboard: { onNavigate: goToScreen, growthEnabled: !onboarding.welcomeOpen && renewal.settled && !renewal.popupBusy, growthCenter: Boolean(growthOn) },
    cozinha: { initialFilter: navIntent?.kitchenFilter },
    garcom: { user },
  };

  const offerVisible = Boolean(selectedItem) && connect.locked && CONNECT_SLUGS.includes(selectedItem.slug);
  React.useEffect(() => {
    if (offerVisible && (growthPromptId || growthTrigger)) {
      trackGrowth('CONNECT_VIEWED', { promptId: growthPromptId, trigger: growthTrigger });
    }
  }, [offerVisible, growthPromptId, growthTrigger]);

  if (!selectedItem) return <Navigate to={getPostLoginPath(user)} replace />;
  const Screen = DASHBOARD_SCREENS[selectedItem.slug];
  const connectScreen = CONNECT_SLUGS.includes(selectedItem.slug);
  const isLocked = (slug) => connect.locked && CONNECT_SLUGS.includes(slug);
  const showOffer = isLocked(selectedItem.slug) && browseConnect !== selectedItem.slug;

  const groupedSlugs = new Set(GROUPS.flatMap((group) => group.slugs));
  const groups = GROUPS.map((group) => ({
    label: group.label,
    items: visibleItems
      .filter((item) => group.slugs.includes(item.slug))
      .map((item) => ({
        key: item.slug,
        title: item.title,
        badge: item.badge,
        badgeWhenLocked: item.badgeWhenLocked,
        locked: isLocked(item.slug),
        icon: item.icon,
        to: item.path,
        selected: item.slug === section,
      })),
  }));

  const ungrouped = visibleItems.filter((item) => !groupedSlugs.has(item.slug));
  if (ungrouped.length) {
    groups.push({
      label: 'Outros',
      items: ungrouped.map((item) => ({
        key: item.slug,
        title: item.title,
        badge: item.badge,
        badgeWhenLocked: item.badgeWhenLocked,
        locked: isLocked(item.slug),
        icon: item.icon,
        to: item.path,
        selected: item.slug === section,
      })),
    });
  }

  return (
    <AppShell
      className="weper-establishment"
      logo={weperLogo}
      brandMark={weperMark}
      contextLabel={user?.storeName || 'Weper'}
      contextHint={selectedItem.title}
      groups={groups}
      accountName={user?.name || 'Minha conta'}
      accountRole={getRoleLabel(user?.role)}
      accountHint="Gestão do estabelecimento"
      onLogout={handleLogout}
      onNavigate={() => setNavIntent(null)}
      flush={selectedItem.slug === 'atendimento'}
      dense={selectedItem.slug === 'atendimento'}
      renderFooter={onboarding.eligible
        ? ({ collapsed }) => (
          <HelpMenu compact={collapsed} onWelcome={onboarding.openWelcome} onChecklist={onboarding.showChecklist} />
        )
        : undefined}
    >
      {/* Primeiro filho: o aviso de atualização entra no fluxo, acima da tela, sem cobrir a operação. */}
      <DesktopRuntime />
      <RenewalReminder reminder={renewal} section={section} addon={connect.addon} />
      {selectedItem.slug === 'dashboard' && <section className="workspace-launchpad" aria-label="Acessos rápidos">
        <div className="workspace-launchpad__links">{visibleItems.filter(item => ['atendimento', 'cozinha', 'produtos', 'configuracoes'].includes(item.slug)).map(item => <Link key={item.slug} to={item.path}>{item.icon}<span>{item.title}</span></Link>)}</div>
      </section>}
      {selectedItem.slug === 'dashboard' ? <FirstPurchaseSuggestion /> : null}
      {selectedItem.slug === 'dashboard' && onboarding.eligible ? (
        <SetupChecklist
          checklist={onboarding.checklist}
          onDismiss={onboarding.dismissChecklist}
          onAcknowledge={onboarding.acknowledgeChecklist}
        />
      ) : null}
      <ErrorBoundary resetKey={selectedItem.slug}>
        <React.Suspense fallback={<ScreenLoading />}>
          {connectScreen && connect.loading ? <ScreenLoading /> : null}
          {showOffer ? (
            <React.Suspense fallback={<ConnectOfferSkeleton />}>
              <WeperConnectOffer
                addon={connect.addon}
                onChange={connect.setAddon}
                onBrowse={() => setBrowseConnect(selectedItem.slug)}
              />
            </React.Suspense>
          ) : null}
          {Screen && !showOffer && !(connectScreen && connect.loading) ? <Screen {...screenProps[selectedItem.slug]} /> : null}
        </React.Suspense>
      </ErrorBoundary>
      <NewOrderAlert />
      {onboarding.eligible ? (
        <WelcomeOnboarding
          open={onboarding.welcomeOpen}
          storeName={onboarding.storeName}
          initialStep={onboarding.initialStep}
          onStep={onboarding.onStep}
          onFinish={(reason) => {
            onboarding.onFinish(reason);
            if (reason === 'complete') navigate(PATHS.APP_DASHBOARD);
          }}
        />
      ) : null}
    </AppShell>
  );
}
