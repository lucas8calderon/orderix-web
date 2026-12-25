import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { ThermalPrintPanel } from '../../../printing/ThermalPrintPanel';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Portal,
  Snackbar,
} from '@mui/material';
import {
  Inventory2Outlined as InventoryIcon,
  SettingsOutlined as SettingsIcon,
} from '@mui/icons-material';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { PATHS } from '../../../services/accessControl';
import { useSettingsState, useSliderStyles, useSwitchStyles } from './hooks/useSettingsState';
import {
  DEFAULT_SETTINGS_SECTION,
  isValidSettingsSection,
  resolveSettingsSection,
  settingsSectionPath,
} from './settingsSections';
import { SettingsNav } from './components/SettingsNav';
import { SettingsSkeleton } from './components/SettingsSkeleton';
import { SettingsOverview, SettingsModuleIntro } from './components/SettingsOverview';
import { HoursCard } from './components/HoursCard';
import { DeliverySettingsCard } from './components/DeliverySettingsCard';
import { DigitalMenuCard } from './components/DigitalMenuCard';
import { PaymentsSection } from './components/PaymentsSection';
import { OnlineDeliveryPayments } from './components/OnlineDeliveryPayments';
import { FeesSection } from './components/FeesSection';
import { PermissionsSection } from './components/PermissionsSection';
import { CompanySection } from './components/CompanySection';
import { SubscriptionBillingCenter } from './components/SubscriptionBillingCenter';
import { SettingsSectionCard } from './components/SettingsSectionCard';
import { KitchenDisplaySettingsCard } from './components/KitchenDisplaySettingsCard';
import { OrderAutomationSection } from './components/OrderAutomationSection';
import { CrossSellingSection } from './components/CrossSellingSection';
import { OrderSchedulingSection } from './components/OrderSchedulingSection';
import './Settings.css';
import { isDesktop } from '../../../desktop/desktopBridge';
import { DESKTOP_RELEASE, isDesktopReleaseAvailable } from '../../../config/desktopRelease';
import { useOperationGuard } from '../../../desktop/operationGuard';
import { SettingsFinder } from './components/SettingsFinder';
import IntegrationsHub from '../connect/IntegrationsHub';

const DesktopSettingsSection = lazy(() => import('../../../desktop/DesktopSettingsSection'));
const AboutDesktopSection = lazy(() => import('../../../desktop/updates/AboutDesktopSection'));

// Seções com um único botão Salvar: a barra de alterações pendentes pode salvar por ele.
const SECTION_SAVE_TARGET = {
  horarios: 'hours',
  vendas: 'paymentMethods',
  pagamentos: 'paymentMethods',
  taxas: 'serviceFee',
  'cardapio-digital': 'publicMenu',
};

export function Settings() {
  const navigate = useNavigate();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const activeSection = resolveSettingsSection({
    splat: params['*'],
    searchParams,
  });

  const {
    settings,
    loading,
    saving,
    toast,
    setToast,
    showToast,
    updateSetting,
    updatePermission,
    saveSettings,
    isDirty,
    discardChanges,
    getPaymentMethodLabel,
    getProfileLabel,
    getPermissionLabel,
  } = useSettingsState();
  const [pendingSection, setPendingSection] = useState(null);

  const sliderStyles = useSliderStyles();
  const switchStyles = useSwitchStyles();

  const goToSection = useCallback((sectionId) => {
    if (isDirty && sectionId !== activeSection) {
      setPendingSection(sectionId);
      return;
    }
    navigate(settingsSectionPath(sectionId));
  }, [navigate, isDirty, activeSection]);

  const savePendingSection = async () => {
    const target = SECTION_SAVE_TARGET[activeSection];
    if (target) {
      await saveSettings(target);
      return;
    }
    if (activeSection === 'delivery' || activeSection === 'canais') {
      const paymentsOk = await saveSettings('onlinePayments');
      if (paymentsOk) await saveSettings('delivery');
    }
  };

  const leaveWithoutSaving = () => {
    const target = pendingSection;
    setPendingSection(null);
    discardChanges();
    if (target) navigate(settingsSectionPath(target));
  };

  useOperationGuard('form', isDirty);

  useEffect(() => {
    if (!isDirty) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  const imageSaveQueued = useRef(false);
  const handleSettingChange = useCallback((section, key, value) => {
    updateSetting(section, key, value);
    if (section === 'deliveryLogoUrl' || section === 'deliveryCoverUrl') {
      imageSaveQueued.current = true;
    }
  }, [updateSetting]);

  useEffect(() => {
    if (!imageSaveQueued.current || loading) return;
    imageSaveQueued.current = false;
    saveSettings('delivery', { imageOnly: true });
  }, [settings.deliveryLogoUrl, settings.deliveryCoverUrl, loading, saveSettings]);

  // Canonicaliza /app/configuracoes e ?section= legado para /app/configuracoes/:section
  useEffect(() => {
    const pathParts = String(params['*'] || '').split('/').filter(Boolean);
    const pathSection = pathParts[0];
    const querySection = searchParams.get('section');
    const needsCanonical =
      !isValidSettingsSection(pathSection)
      || Boolean(querySection)
      || pathParts.length > 1;
    if (needsCanonical) {
      navigate(settingsSectionPath(activeSection), { replace: true });
    }
  }, [params, searchParams, activeSection, navigate]);

  const toastSnackbar = (
    <Portal>
      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setToast((prev) => ({ ...prev, open: false }))}
          severity={toast.severity || 'info'}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Portal>
  );

  if (loading) {
    return (
      <>
        <SettingsSkeleton />
        {toastSnackbar}
      </>
    );
  }

  const hoursCard = (
    <HoursCard
      settings={settings}
      onSettingChange={updateSetting}
      onSave={saveSettings}
      switchStyles={switchStyles}
      saving={saving}
    />
  );

  const paymentsSection = (
    <PaymentsSection
      settings={settings}
      onSettingChange={updateSetting}
      onSave={saveSettings}
      getPaymentMethodLabel={getPaymentMethodLabel}
      switchStyles={switchStyles}
      saving={saving}
    />
  );

  const deliveryCard = (
    <DeliverySettingsCard
      settings={settings}
      onSettingChange={handleSettingChange}
      onSave={saveSettings}
      onToast={showToast}
      switchStyles={switchStyles}
      saving={saving}
    />
  );

  const onlineDeliveryPayments = (
    <OnlineDeliveryPayments
      settings={settings}
      onSettingChange={updateSetting}
      onSave={saveSettings}
      onToast={showToast}
      switchStyles={switchStyles}
      saving={saving}
    />
  );

  const digitalMenuCard = (
    <DigitalMenuCard
      settings={settings}
      onSettingChange={updateSetting}
      onSave={saveSettings}
      onToast={showToast}
      switchStyles={switchStyles}
      saving={saving}
    />
  );

  const feesSection = (
    <FeesSection
      settings={settings}
      onSettingChange={updateSetting}
      onSave={saveSettings}
      onNavigate={goToSection}
      sliderStyles={sliderStyles}
      saving={saving}
    />
  );

  const permissionsSection = (
    <PermissionsSection
      settings={settings}
      onPermissionChange={updatePermission}
      onSave={saveSettings}
      getProfileLabel={getProfileLabel}
      getPermissionLabel={getPermissionLabel}
      switchStyles={switchStyles}
    />
  );

  const companySection = (
    <CompanySection
      settings={settings}
      onSettingChange={handleSettingChange}
      onSave={saveSettings}
      saving={saving}
    />
  );

  const stockShortcut = (
    <SettingsSectionCard
      icon={InventoryIcon}
      title="Disponibilidade dos produtos"
      description="Ative ou desative produtos no catálogo para definir o que pode ser vendido."
      actionLabel="Abrir catálogo"
      actionVariant="link"
      onAction={() => navigate(PATHS.APP_PRODUTOS)}
      compact
      className="settings-card--nav"
    />
  );

  const settingsNav = (
    <SettingsNav activeSection={activeSection || DEFAULT_SETTINGS_SECTION} onNavigate={goToSection} />
  );

  const isOverview = activeSection === 'geral' || !activeSection;

  let sectionContent = null;
  switch (activeSection) {
    case 'geral':
      sectionContent = null;
      break;
    case 'operacao':
      sectionContent = (
        <div className="settings-section-stack">
          {hoursCard}
          <OrderSchedulingSection />
          <FeesSection
            settings={settings}
            onSettingChange={updateSetting}
            onSave={saveSettings}
            onNavigate={goToSection}
            sliderStyles={sliderStyles}
            saving={saving}
            variant="fee"
          />
          <KitchenDisplaySettingsCard onToast={showToast} />
          {isDesktop() ? (
            <SettingsSectionCard
              title="Weper Desktop"
              description="Impressoras por setor, impressão automática, bandeja e janelas deste computador."
              actionLabel="Abrir"
              actionVariant="link"
              onAction={() => goToSection('desktop')}
              compact
              className="settings-card--nav"
            />
          ) : isDesktopReleaseAvailable() ? (
            <SettingsSectionCard
              title="Weper Desktop para Windows"
              description="Impressão direto na térmica de cada setor e alarme de pedido novo mesmo minimizada. O botão baixa sempre a versão mais recente."
              actionLabel="Baixar instalador"
              actionVariant="link"
              onAction={() => window.open(DESKTOP_RELEASE.downloadUrl, '_blank', 'noopener')}
              compact
              className="settings-card--nav"
            />
          ) : null}
        </div>
      );
      break;
    case 'desktop':
      sectionContent = isDesktop() ? (
        <Suspense fallback={null}>
          <DesktopSettingsSection onToast={showToast} />
        </Suspense>
      ) : null;
      break;
    case 'sobre':
      sectionContent = isDesktop() ? (
        <Suspense fallback={null}>
          <AboutDesktopSection onToast={showToast} />
        </Suspense>
      ) : null;
      break;
    case 'cozinha':
      sectionContent = <KitchenDisplaySettingsCard onToast={showToast} />;
      break;
    case 'horarios':
      sectionContent = hoursCard;
      break;
    case 'encomendas':
      sectionContent = <OrderSchedulingSection />;
      break;
    case 'vendas':
    case 'pagamentos':
      sectionContent = paymentsSection;
      break;
    case 'integracoes':
      sectionContent = (
        <div className="settings-section-stack">
          <IntegrationsHub />
        </div>
      );
      break;
    case 'canais':
    case 'delivery':
      sectionContent = (
        <div className="settings-section-stack">
          {deliveryCard}
          {onlineDeliveryPayments}
          <OrderAutomationSection />
          <CrossSellingSection />
        </div>
      );
      break;
    case 'automacao':
      sectionContent = <OrderAutomationSection />;
      break;
    case 'venda-adicional':
      sectionContent = <CrossSellingSection />;
      break;
    case 'cardapio':
      sectionContent = (
        <div className="settings-section-stack">
          {digitalMenuCard}
          {stockShortcut}
        </div>
      );
      break;
    case 'cardapio-digital':
      sectionContent = digitalMenuCard;
      break;
    case 'taxas':
      sectionContent = feesSection;
      break;
    case 'equipe':
    case 'permissoes':
      sectionContent = permissionsSection;
      break;
    case 'empresa':
      sectionContent = (
        <div className="settings-section-stack">
          <SubscriptionBillingCenter />
          {companySection}
        </div>
      );
      break;
    case 'aparencia':
      sectionContent = (
        <div className="settings-section-stack">
          <SettingsModuleIntro
            title="Aparência"
            text="Logo e banner são editados na Visão Geral, na personalização visual."
          />
          <SettingsSectionCard
            title="Personalização visual"
            description="Altere o logo e o banner da loja na Visão Geral, sem sair das Configurações."
            actionLabel="Ir para Visão Geral"
            actionVariant="edit"
            onAction={() => goToSection('geral')}
            compact
            className="settings-card--nav"
          />
        </div>
      );
      break;
    default:
      sectionContent = null;
      break;
  }

  return (
    <div className="settings-container">
      <header className="settings-header settings-header--page">
        <div className="settings-header__icon" aria-hidden>
          <SettingsIcon />
        </div>
        <div className="settings-header__text">
          <h1 className="settings-title">Configurações da Loja</h1>
          <p className="settings-subtitle">
            Gerencie todas as informações e preferências do seu estabelecimento.
          </p>
        </div>
      </header>

      <SettingsFinder onNavigate={goToSection} />
      {settingsNav}
      {isOverview ? (
        <div className="settings-section-panel" role="tabpanel">
          <ThermalPrintPanel />
          <SettingsOverview
            settings={settings}
            onNavigate={goToSection}
            onSettingChange={handleSettingChange}
            saving={saving}

          />
        </div>
      ) : (
        <>
          <div className="settings-section-panel" role="tabpanel">
            {sectionContent}
          </div>
        </>
      )}

      {isDirty ? (
        <div className="settings-unsaved-bar" role="region" aria-label="Alterações não salvas">
          <span className="settings-unsaved-bar__text">Você tem alterações não salvas.</span>
          <div className="settings-unsaved-bar__actions">
            <Button onClick={discardChanges} disabled={saving} sx={{ textTransform: 'none', fontWeight: 700 }}>
              Descartar
            </Button>
            {SECTION_SAVE_TARGET[activeSection] || activeSection === 'delivery' || activeSection === 'canais' ? (
              <Button
                variant="contained"
                disableElevation
                onClick={() => savePendingSection()}
                disabled={saving}
                sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '10px' }}
              >
                {saving ? 'Salvando...' : 'Salvar alterações'}
              </Button>
            ) : (
              <span className="settings-unsaved-bar__hint">Use o botão Salvar do card alterado.</span>
            )}
          </div>
        </div>
      ) : null}

      <Dialog open={Boolean(pendingSection)} onClose={() => setPendingSection(null)} aria-labelledby="settings-leave-title">
        <DialogTitle id="settings-leave-title">Sair sem salvar?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Você alterou configurações nesta tela e ainda não salvou. Se sair agora, as alterações serão descartadas.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingSection(null)} sx={{ textTransform: 'none' }}>Continuar editando</Button>
          <Button color="error" onClick={leaveWithoutSaving} sx={{ textTransform: 'none' }}>Descartar e sair</Button>
        </DialogActions>
      </Dialog>

      {toastSnackbar}
    </div>
  );
}

export default Settings;
