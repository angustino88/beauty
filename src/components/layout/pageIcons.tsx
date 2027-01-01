import React from 'react';
import {
  KeyOutlined, ApartmentOutlined, ApiOutlined, AppstoreOutlined, CodeSandboxOutlined, BankOutlined, BarChartOutlined, BuildOutlined,
  BugOutlined, CalendarOutlined, ContainerOutlined, CustomerServiceOutlined, DashboardOutlined, DatabaseOutlined, PackageOutlined, ReloadOutlined, RocketOutlined,
  DesktopOutlined, DownloadOutlined, ExperimentOutlined, FileProtectOutlined, FileTextOutlined, HeatMapOutlined,
  HistoryOutlined, HomeOutlined, InboxOutlined, LaptopOutlined, LayoutOutlined,
  PieChartOutlined, SafetyOutlined, SettingOutlined, ShoppingCartOutlined, SkinOutlined,
  ThunderboltOutlined, ToolOutlined, TrophyOutlined, WalletOutlined, WifiOutlined, ProfileOutlined, AlertOutlined,
} from '@/shared/icons';
import { navigationSections } from './navigation';

/** The symbol of each section and page: the sidebar and any default image shown for a resource use these. */
export const sectionIcons: Record<string, React.ReactNode> = {
  spaces: <BankOutlined />,
  equipment: <DesktopOutlined />, procurement: <ShoppingCartOutlined />, finance: <WalletOutlined />,
  insights: <BarChartOutlined />,
  software: <DownloadOutlined />,
  telemetry: <WifiOutlined />,
};

export const pageIcons: Record<string, React.ReactNode> = {
  keys: <KeyOutlined />,
  dashboard: <HomeOutlined />, '3d-dashboard': <HeatMapOutlined />, leaderboard: <TrophyOutlined />,
  'booking-calendar': <CalendarOutlined />, 'my-bookings': <HistoryOutlined />,
  mapping: <LayoutOutlined />, rooms: <BankOutlined />, stations: <DatabaseOutlined />,
  benches: <ExperimentOutlined />, 'bench-setups': <ApartmentOutlined />, '3d-models': <CodeSandboxOutlined />, computing: <LaptopOutlined />, display: <DesktopOutlined />,
  debugging: <BugOutlined />, networking: <ApiOutlined />, power: <ThunderboltOutlined />,
  accessories: <AppstoreOutlined />, samples: <ExperimentOutlined />, furniture: <SkinOutlined />,
  instruments: <ToolOutlined />, laboratory: <BuildOutlined />, mechanical: <SettingOutlined />,
  other: <InboxOutlined />, licenses: <FileProtectOutlined />, 'software-overview': <DashboardOutlined />, 'software-catalog': <PackageOutlined />,
  'software-computers': <DesktopOutlined />, 'software-deployments': <RocketOutlined />, 'software-updates': <ReloadOutlined />,
  requisitions: <FileTextOutlined />, receiving: <ContainerOutlined />, expenses: <WalletOutlined />, 'finance-report': <PieChartOutlined />,
  analytics: <BarChartOutlined />, monitoring: <SafetyOutlined />,
  'service-desk': <CustomerServiceOutlined />, 'get-started': <ProfileOutlined />, 'assistant-documents': <FileTextOutlined />, 'assistant-usage': <BarChartOutlined />,
  'telemetry-devices': <WifiOutlined />, 'device-profiles': <ProfileOutlined />, 'telemetry-thresholds': <AlertOutlined />,
};

/** The symbol of the page a resource lives on: `room`, `station`, `bench`, `license`, or an equipment category key. */
export function resourcePageIcon(type: string): React.ReactNode {
  switch (type) {
    case 'room': return pageIcons.rooms;
    case 'station': return pageIcons.stations;
    case 'bench': return pageIcons.benches;
    case 'license': return pageIcons.licenses;
    default: return equipmentPageIcon(type);
  }
}

/** The page symbol of an equipment category (its `/lab-equipment/<key>` page), or the Other symbol. */
export function equipmentPageIcon(categoryKey: string): React.ReactNode {
  const path = `/lab-equipment/${categoryKey}`;
  const page = navigationSections
    .flatMap((section) => section.pages)
    .find((item) => item.path === path);
  return pageIcons[page?.icon ?? 'other'] ?? pageIcons.other;
}
