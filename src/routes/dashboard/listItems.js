import * as React from 'react';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import TableRestaurantOutlinedIcon from '@mui/icons-material/TableRestaurantOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import SoupKitchenOutlinedIcon from '@mui/icons-material/SoupKitchenOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import RoomServiceOutlinedIcon from '@mui/icons-material/RoomServiceOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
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
    title: 'Atendimento',
    slug: 'atendimento',
    path: PATHS.APP_ATENDIMENTO,
    icon: <TableRestaurantOutlinedIcon />,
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
    path: PATHS.APP_WHATSAPP,
    icon: <WhatsAppIcon />,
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
