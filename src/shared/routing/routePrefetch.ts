export interface NetworkInfoLike {
  saveData?: boolean;
  effectiveType?: string;
}

/** Pure policy helper: avoid speculative chunk prefetch on metered or 2G connections. */
export function shouldPrefetchOnConnection(connection?: NetworkInfoLike | null): boolean {
  if (!connection) return true;
  if (connection.saveData) return false;
  const eff = (connection.effectiveType ?? '').toLowerCase();
  return eff !== 'slow-2g' && eff !== '2g';
}

export function normalizePrefetchPath(rawPath: string): string {
  const withoutQuery = rawPath.split(/[?#]/)[0] ?? '';
  const trimmed = withoutQuery.replace(/\/+$/, '');
  return trimmed || '/';
}

type RouteLoader = () => Promise<unknown>;

/**
 * Maps primary navigation routes to their dynamic route module loaders so hovering or
 * focusing a sidebar link or Command Palette item warms the JS chunk ahead of click.
 */
const ROUTE_LOADERS: Record<string, RouteLoader> = {
  '/dashboard': () => import('@/features/dashboard/pages/Dashboard'),
  '/dashboard/map': () => import('@/features/interactive-dashboard/sites/pages/SiteMapPage'),
  '/dashboard/3d': () => import('@/features/interactive-dashboard/pages/InteractiveDashboard'),
  '/leaderboard': () => import('@/features/leaderboard/pages/Leaderboard'),
  '/booking-calendar': () => import('@/features/booking/pages/BookingCalendar'),
  '/my-bookings': () => import('@/features/booking/pages/MyBookings'),
  '/spaces/mapping': () => import('@/features/spaces/mapping/pages/Mapping'),
  '/spaces/room': () => import('@/features/spaces/room/pages/Room'),
  '/spaces/station': () => import('@/features/spaces/station/pages/Station'),
  '/spaces/bench': () => import('@/features/spaces/bench/pages/Bench'),
  '/spaces/3d-models': () => import('@/features/spaces/visual-models/pages/VisualModels'),
  '/lab-equipment/license': () => import('@/features/lab-equipment/license/pages/License'),
  '/lab-equipment/computing': () => import('@/features/lab-equipment/pages/ComputingPage'),
  '/lab-equipment/display': () => import('@/features/lab-equipment/pages/DisplayPage'),
  '/lab-equipment/debugging': () => import('@/features/lab-equipment/pages/DebuggingPage'),
  '/lab-equipment/networking': () => import('@/features/lab-equipment/pages/NetworkingPage'),
  '/lab-equipment/power': () => import('@/features/lab-equipment/pages/PowerPage'),
  '/lab-equipment/accessory': () => import('@/features/lab-equipment/pages/AccessoryPage'),
  '/lab-equipment/sample': () => import('@/features/lab-equipment/pages/SamplePage'),
  '/lab-equipment/furniture': () => import('@/features/lab-equipment/pages/FurniturePage'),
  '/lab-equipment/instrument': () => import('@/features/lab-equipment/pages/InstrumentPage'),
  '/lab-equipment/laboratory': () => import('@/features/lab-equipment/pages/LaboratoryPage'),
  '/lab-equipment/mechanical': () => import('@/features/lab-equipment/pages/MechanicalPage'),
  '/lab-equipment/other': () => import('@/features/lab-equipment/pages/OtherPage'),
  '/telemetry/devices': () => import('@/features/telemetry/pages/TelemetryDevicesPage'),
  '/telemetry/profiles': () => import('@/features/telemetry/pages/DeviceProfilesPage'),
  '/telemetry/thresholds': () => import('@/features/telemetry/pages/TelemetryThresholdsPage'),
  '/lab-analytics': () => import('@/features/lab-analytics/pages/LabAnalytics'),
  '/lab-monitoring': () => import('@/features/lab-monitoring/pages/LabMonitoring'),
  '/requisitions': () => import('@/features/requisition/pages/RequisitionsPage'),
  '/receiving': () => import('@/features/requisition/pages/ReceivingPage'),
  '/expenses': () => import('@/features/expense/pages/ExpensesPage'),
  '/finance-report': () => import('@/features/finance/pages/FinanceReportPage'),
  '/service-desk': () => import('@/features/service-desk/pages/ServiceDeskTickets'),
};

const prefetchedPaths = new Set<string>();

/**
 * Triggers a deduplicated, network-aware speculative chunk prefetch for a destination route.
 * Safe no-op for unknown paths, already-prefetched paths, or Save-Data / 2G connections.
 */
export function prefetchRoute(path: string): boolean {
  const normalized = normalizePrefetchPath(path);
  if (prefetchedPaths.has(normalized)) return false;

  const loader = ROUTE_LOADERS[normalized];
  if (!loader) return false;

  const connection =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { connection?: NetworkInfoLike }).connection
      : undefined;
  if (!shouldPrefetchOnConnection(connection)) return false;

  prefetchedPaths.add(normalized);
  void loader().catch(() => {
    // Allow retry if a transient network glitch aborted the speculative fetch.
    prefetchedPaths.delete(normalized);
  });
  return true;
}

export function getPrefetchedRouteCount(): number {
  return prefetchedPaths.size;
}
