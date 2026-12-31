import * as React from 'react';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import TableRestaurantOutlinedIcon from '@mui/icons-material/TableRestaurantOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import SoupKitchenOutlinedIcon from '@mui/icons-material/SoupKitchenOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import RoomServiceOutlinedIcon from '@mui/icons-material/RoomServiceOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import PowerOutlinedIcon from '@mui/icons-material/PowerOutlined';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import LoyaltyOutlinedIcon from '@mui/icons-material/LoyaltyOutlined';
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import TrendingUpOutlinedIcon from '@mui/icons-material/TrendingUpOutlined';
import { PATHS, ROLES } from '../../services/accessControl';

export const dashboardItems = [
  {
    title: 'Dashboard',
    slug: 'dashboard',
    path: PATHS.APP_DASHBOARD,
    icon: <DashboardOutlinedIcon />,
    roles: [ROLES.ADMIN, ROLES.STORE_ADMIN],
  },
  {
    title: 'Meu Crescimento',
    slug: 'crescimento',
    path: PATHS.APP_CRESCIMENTO,
    icon: <TrendingUpOutlinedIcon />,
    roles: [ROLES.ADMIN, ROLES.STORE_ADMIN],
  },
  {
    title: 'Financeiro',
    slug: 'financeiro',
    path: PATHS.APP_FINANCEIRO,
    icon: <AccountBalanceWalletOutlinedIcon />,
    roles: [ROLES.ADMIN, ROLES.STORE_ADMIN],
  },
  {
    title: 'Atendimento',
    slug: 'atendimento',
    path: PATHS.APP_ATENDIMENTO,
    icon: <TableRestaurantOutlinedIcon />,
    roles: [ROLES.ADMIN, ROLES.STORE_ADMIN, ROLES.CASHIER],
  },
  {
    title: 'Encomendas',
    slug: 'encomendas',
    path: PATHS.APP_ENCOMENDAS,
    icon: <EventAvailableOutlinedIcon />,
    roles: [ROLES.ADMIN, ROLES.STORE_ADMIN, ROLES.CASHIER],
  },
  {
    title: 'Cozinha',
    slug: 'cozinha',
    path: PATHS.APP_COZINHA,
    icon: <SoupKitchenOutlinedIcon />,
    roles: [ROLES.ADMIN, ROLES.STORE_ADMIN, ROLES.KITCHEN],
  },
  {
    title: 'Estoque',
    slug: 'estoque',
    path: PATHS.APP_ESTOQUE,
    icon: <Inventory2OutlinedIcon />,
    roles: [ROLES.ADMIN, ROLES.STORE_ADMIN],
  },
  {
    title: 'Visão geral de marketing',
    slug: 'marketing',
    path: PATHS.APP_MARKETING,
    icon: <CampaignOutlinedIcon />,
    roles: [ROLES.ADMIN, ROLES.STORE_ADMIN],
  },
  {
    title: 'Primeira compra',
    slug: 'primeira-compra',
    path: PATHS.APP_PRIMEIRA_COMPRA,
    icon: <ConfirmationNumberOutlinedIcon />,
    roles: [ROLES.ADMIN, ROLES.STORE_ADMIN],
  },
  {
    title: 'Programa de fidelidade',
    slug: 'fidelizacao',
    path: PATHS.APP_FIDELIZACAO,
    icon: <LoyaltyOutlinedIcon />,
    roles: [ROLES.ADMIN, ROLES.STORE_ADMIN],
  },
  {
    title: 'Catálogo',
    slug: 'produtos',
    path: PATHS.APP_PRODUTOS,
    icon: <MenuBookOutlinedIcon />,
    roles: [ROLES.ADMIN, ROLES.STORE_ADMIN],
  },
  {
    title: 'Colaboradores',
    slug: 'colaboradores',
    path: PATHS.APP_COLABORADORES,
    icon: <BadgeOutlinedIcon />,
    roles: [ROLES.ADMIN, ROLES.STORE_ADMIN],
  },
  {
    title: 'Garçom',
    slug: 'garcom',
    path: PATHS.APP_GARCOM,
    icon: <RoomServiceOutlinedIcon />,
    roles: [ROLES.WAITER],
  },
  {
    title: 'WhatsApp',
    slug: 'whatsapp',
    badge: 'Novo',
    badgeWhenLocked: true,
    path: PATHS.APP_WHATSAPP,
    icon: <WhatsAppIcon />,
    roles: [ROLES.ADMIN, ROLES.STORE_ADMIN],
  },
  {
    title: 'Integrações',
    slug: 'integracoes',
    badge: 'Novo',
    path: PATHS.APP_INTEGRACOES,
    icon: <PowerOutlinedIcon />,
    roles: [ROLES.ADMIN, ROLES.STORE_ADMIN],
  },
  {
    title: 'Configurações',
    slug: 'configuracoes',
    path: PATHS.APP_CONFIGURACOES,
    icon: <SettingsOutlinedIcon />,
    roles: [ROLES.ADMIN, ROLES.STORE_ADMIN],
  },
];
