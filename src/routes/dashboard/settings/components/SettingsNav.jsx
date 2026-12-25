import React from 'react';
import {
  HomeOutlined as HomeIcon,
  ScheduleOutlined as ScheduleIcon,
  CreditCardOutlined as CreditCardIcon,
  DeliveryDiningOutlined as DeliveryIcon,
  QrCode2Outlined as QrCodeIcon,
  PercentOutlined as PercentIcon,
  PeopleOutline as PeopleIcon,
  BusinessOutlined as BusinessIcon,
  BoltOutlined as BoltIcon,
  AddShoppingCartOutlined as RecommendIcon,
  InfoOutlined as InfoIcon,
  EventAvailableOutlined as CalendarIcon,
} from '@mui/icons-material';
import { settingsGroups, sectionGroup } from '../settingsSections';

const SECTION_ICONS = {
  geral: HomeIcon,
  operacao: ScheduleIcon,
  vendas: CreditCardIcon,
  canais: DeliveryIcon,
  cardapio: QrCodeIcon,
  equipe: PeopleIcon,
  empresa: BusinessIcon,
  horarios: ScheduleIcon,
  encomendas: CalendarIcon,
  pagamentos: CreditCardIcon,
  delivery: DeliveryIcon,
  automacao: BoltIcon,
  'venda-adicional': RecommendIcon,
  'cardapio-digital': QrCodeIcon,
  taxas: PercentIcon,
  cozinha: ScheduleIcon,
  permissoes: PeopleIcon,
  sobre: InfoIcon,
};

export function SettingsNav({ activeSection, onNavigate }) {
  const groups = settingsGroups();
  return (
    <nav className="settings-nav" aria-label="Seções de configurações">
      <div className="settings-nav__track" role="tablist" aria-label="Categorias de configurações">
        {groups.map((section) => {
          const Icon = SECTION_ICONS[section.id] || HomeIcon;
          const active = section.id === sectionGroup(activeSection);
          return (
            <button
              key={section.id}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onKeyDown={event => {
                const index = groups.findIndex(item => item.id === section.id);
                const next = (event.key === 'ArrowRight' || event.key === 'ArrowDown') ? (index + 1) % groups.length : (event.key === 'ArrowLeft' || event.key === 'ArrowUp') ? (index + groups.length - 1) % groups.length : event.key === 'Home' ? 0 : event.key === 'End' ? groups.length - 1 : null;
                if (next == null) return;
                event.preventDefault();
                event.currentTarget.parentElement.querySelectorAll('[role="tab"]')[next].focus();
                onNavigate(groups[next].id);
              }}
              className={`settings-nav__tab${active ? ' is-active' : ''}`}
              onClick={() => onNavigate(section.id)}
            >
              <Icon className="settings-nav__icon" fontSize="small" />
              <span className="settings-nav__label">{section.label}</span>
              <span className="settings-nav__label-short">{section.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
