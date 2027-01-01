import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { FullscreenLayout } from "@/components/layout/FullscreenLayout";
import PrivateRoute from "@/components/routing/PrivateRoute";
import PermissionRoute from "@/components/routing/PermissionRoute";
import { PROCUREMENT_PERMISSIONS } from "@/features/auth/permissions";

// Auth
const SsoLoginPage = lazy(() => import("@/features/auth/pages/SsoLoginPage"));
const AuthRedirectPage = lazy(
  () => import("@/features/auth/pages/AuthRedirectPage"),
);

// Error pages
const NotFound = lazy(() => import("@/pages/errors/NotFound"));
const ServerError = lazy(() => import("@/pages/errors/ServerError"));
const AccessDenied = lazy(() => import("@/pages/errors/AccessDenied"));

// Keep the private navigation and its controls out of the sign-in and fullscreen paths.
const AppLayout = lazy(() =>
  import("@/components/layout/AppLayout").then(({ AppLayout }) => ({ default: AppLayout })),
);

// Protected pages
const Dashboard = lazy(() => import("@/features/dashboard/pages/Dashboard"));
const SiteMapPage = lazy(() => import("@/features/interactive-dashboard/sites/pages/SiteMapPage"));
const BuildingPage = lazy(() => import("@/features/interactive-dashboard/sites/pages/BuildingPage"));
const InteractiveDashboard = lazy(
  () => import("@/features/interactive-dashboard/pages/InteractiveDashboard"),
);
const Keys = lazy(() => import("@/features/keys/Keys"));
const BookingCalendar = lazy(
  () => import("@/features/booking/pages/BookingCalendar"),
);
const MyBookings = lazy(() => import("@/features/booking/pages/MyBookings"));

// Spaces: Room, Station, Bench, Mapping
const Room = lazy(() => import("@/features/spaces/room/pages/Room"));
const VisualModels = lazy(
  () => import("@/features/spaces/visual-models/pages/VisualModels"),
);
const Station = lazy(() => import("@/features/spaces/station/pages/Station"));
const Bench = lazy(() => import("@/features/spaces/bench/pages/Bench"));
const Mapping = lazy(() => import("@/features/spaces/mapping/pages/Mapping"));
const BenchSetups = lazy(() => import("@/features/spaces/setup-templates/BenchSetupsPage"));
const License = lazy(
  () => import("@/features/lab-equipment/license/pages/License"),
);

// Equipment Categories (Unified direct OpenAPI architecture)
const ComputingPage = lazy(() => import("@/features/lab-equipment/pages/ComputingPage"));
const DisplayPage = lazy(() => import("@/features/lab-equipment/pages/DisplayPage"));
const DebuggingPage = lazy(() => import("@/features/lab-equipment/pages/DebuggingPage"));
const NetworkingPage = lazy(() => import("@/features/lab-equipment/pages/NetworkingPage"));
const PowerPage = lazy(() => import("@/features/lab-equipment/pages/PowerPage"));
const AccessoryPage = lazy(() => import("@/features/lab-equipment/pages/AccessoryPage"));
const SamplePage = lazy(() => import("@/features/lab-equipment/pages/SamplePage"));
const FurniturePage = lazy(() => import("@/features/lab-equipment/pages/FurniturePage"));
const InstrumentPage = lazy(() => import("@/features/lab-equipment/pages/InstrumentPage"));
const LaboratoryPage = lazy(() => import("@/features/lab-equipment/pages/LaboratoryPage"));
const MechanicalPage = lazy(() => import("@/features/lab-equipment/pages/MechanicalPage"));
const OtherPage = lazy(() => import("@/features/lab-equipment/pages/OtherPage"));

// Analytics & Monitoring
const LabAnalytics = lazy(
  () => import("@/features/lab-analytics/pages/LabAnalytics"),
);
const LabMonitoring = lazy(
  () => import("@/features/lab-monitoring/pages/LabMonitoring"),
);
const ServiceDeskTickets = lazy(
  () => import("@/features/service-desk/pages/ServiceDeskTickets"),
);
const ServiceDeskWorkLogs = lazy(
  () => import("@/features/service-desk/pages/ServiceDeskWorkLogs"),
);
const ServiceDeskReports = lazy(
  () => import("@/features/service-desk/pages/ServiceDeskReports"),
);
const ServiceDeskTicketDetail = lazy(
  () => import("@/features/service-desk/pages/ServiceDeskTicketDetail"),
);
const AssistantDocumentsPage = lazy(
  () => import("@/features/assistant-documents/pages/AssistantDocumentsPage"),
);
const AssistantUsagePage = lazy(
  () => import("@/features/assistant-usage/pages/AssistantUsagePage"),
);
const GetStarted = lazy(() => import("@/features/onboarding/pages/GetStarted"));
const Leaderboard = lazy(
  () => import("@/features/leaderboard/pages/Leaderboard"),
);

// Telemetry (sensors, gateways, device profiles)
const TelemetryDevicesPage = lazy(
  () => import("@/features/telemetry/pages/TelemetryDevicesPage"),
);
const SoftwareOverviewPage = lazy(
  () => import("@/features/lab-equipment/agents/SoftwareOverviewPage"),
);
const SoftwareCatalogPage = lazy(
  () => import("@/features/lab-equipment/agents/SoftwareCatalogPage"),
);
const SoftwareComputersPage = lazy(
  () => import("@/features/lab-equipment/agents/SoftwareComputersPage"),
);
const DeploymentsPage = lazy(
  () => import("@/features/lab-equipment/agents/DeploymentsPage"),
);
const NewDeploymentPage = lazy(
  () => import("@/features/lab-equipment/agents/NewDeploymentPage"),
);
const DeploymentPage = lazy(
  () => import("@/features/lab-equipment/agents/DeploymentPage"),
);
const SoftwareRulesPage = lazy(
  () => import("@/features/lab-equipment/agents/SoftwareRulesPage"),
);
const DeviceProfilesPage = lazy(
  () => import("@/features/telemetry/pages/DeviceProfilesPage"),
);
const TelemetryThresholdsPage = lazy(
  () => import("@/features/telemetry/pages/TelemetryThresholdsPage"),
);

// Maintenance: service records due, overdue and calibration needed
const MaintenancePage = lazy(
  () => import("@/features/maintenance/pages/MaintenancePage"),
);

// Resource Auditing (QR / USB barcode scanner & audit log)
const ResourceAuditPage = lazy(
  () => import("@/features/resource-audit/pages/ResourceAuditPage"),
);

// 5S workplace audit
const FiveSOverviewPage = lazy(
  () => import("@/features/five-s-audit/pages/FiveSOverviewPage"),
);
const FiveSRunnerPage = lazy(
  () => import("@/features/five-s-audit/pages/FiveSRunnerPage"),
);
const FiveSEntryPage = lazy(
  () => import("@/features/five-s-audit/pages/FiveSEntryPage"),
);
const FiveSReportPage = lazy(
  () => import("@/features/five-s-audit/pages/FiveSReportPage"),
);
const FiveSFixesPage = lazy(
  () => import("@/features/five-s-audit/pages/FiveSFixesPage"),
);
const FiveSSchedulesPage = lazy(
  () => import("@/features/five-s-audit/pages/FiveSSchedulesPage"),
);
const FiveSChecklistsPage = lazy(
  () => import("@/features/five-s-audit/pages/FiveSChecklistsPage"),
);
const FiveSChecklistEditorPage = lazy(
  () => import("@/features/five-s-audit/pages/FiveSChecklistEditorPage"),
);
const FiveSSheetPage = lazy(
  () => import("@/features/five-s-audit/pages/FiveSSheetPage"),
);

// Finance & Procurement
const RequisitionsPage = lazy(
  () => import("@/features/requisition/pages/RequisitionsPage"),
);
const ReceivingPage = lazy(
  () => import("@/features/requisition/pages/ReceivingPage"),
);
const ExpensesPage = lazy(
  () => import("@/features/expense/pages/ExpensesPage"),
);
const FinanceReportPage = lazy(
  () => import("@/features/finance/pages/FinanceReportPage"),
);


export default function AppRoutes() {
  return (
    <Routes>
      {/* Auth */}
      <Route path="/login" element={<SsoLoginPage />} />
      <Route path="/auth/redirect" element={<AuthRedirectPage />} />
      <Route path="/about" element={<AuthRedirectPage />} />

      {/* Error pages */}
      <Route path="/404" element={<main><NotFound /></main>} />
      <Route path="/500" element={<main><ServerError /></main>} />
      <Route path="/403" element={<main><AccessDenied /></main>} />

      {/* All private pages share the AppLayout shell */}
      <Route
        element={
          <PrivateRoute>
            <AppLayout />
          </PrivateRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        {/* Dashboard */}
        <Route path="/dashboard" element={<Dashboard />} />

        {/* Booking */}
        <Route path="/booking-calendar" element={<BookingCalendar />} />
        <Route
          path="/keys"
          element={
            <PermissionRoute permission="key_booking.manage_own">
              <Keys />
            </PermissionRoute>
          }
        />
        <Route path="/my-bookings" element={<MyBookings />} />

        {/* Spaces: Room, Station, Bench, Mapping (coordinator + admin only) */}
        <Route
          path="/spaces"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <Mapping />
            </PermissionRoute>
          }
        />
        <Route
          path="/spaces/mapping"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <Mapping />
            </PermissionRoute>
          }
        />
        <Route
          path="/spaces/room"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <Room />
            </PermissionRoute>
          }
        />
        <Route
          path="/spaces/bench-setups"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <BenchSetups />
            </PermissionRoute>
          }
        />
        <Route
          path="/spaces/station"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <Station />
            </PermissionRoute>
          }
        />
        <Route
          path="/spaces/bench"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <Bench />
            </PermissionRoute>
          }
        />
        <Route
          path="/spaces/3d-models"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <VisualModels />
            </PermissionRoute>
          }
        />

        {/* Software on the lab computers (what one computer has is also in its agent dialog) */}
        <Route
          path="/software"
          element={
            <PermissionRoute permission="agent.manage">
              <SoftwareOverviewPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/software/catalog"
          element={
            <PermissionRoute permission="agent.manage">
              <SoftwareCatalogPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/software/computers"
          element={
            <PermissionRoute permission="agent.manage">
              <SoftwareComputersPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/software/deployments"
          element={
            <PermissionRoute permission="agent.manage">
              <DeploymentsPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/software/deployments/new"
          element={
            <PermissionRoute permission="agent.manage">
              <NewDeploymentPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/software/deployments/:batchId"
          element={
            <PermissionRoute permission="agent.manage">
              <DeploymentPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/software/updates"
          element={
            <PermissionRoute permission="agent.manage">
              <SoftwareRulesPage />
            </PermissionRoute>
          }
        />
        <Route path="/software-jobs" element={<Navigate to="/software/deployments" replace />} />

        {/* Telemetry (coordinator + admin; approving profiles is admin-only on the server) */}
        <Route path="/telemetry" element={<Navigate to="/telemetry/devices" replace />} />
        <Route
          path="/telemetry/devices"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <TelemetryDevicesPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/telemetry/profiles"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <DeviceProfilesPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/telemetry/thresholds"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <TelemetryThresholdsPage />
            </PermissionRoute>
          }
        />

        {/* Inventory Audit (USB barcode & QR scanner + audit log) */}
        <Route
          path="/audit"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <ResourceAuditPage />
            </PermissionRoute>
          }
        />

        {/* 5S workplace audit (who may start or review is checked per audit) */}
        <Route path="/five-s" element={<FiveSOverviewPage />} />
        <Route path="/five-s/fixes" element={<FiveSFixesPage />} />
        <Route
          path="/five-s/schedules"
          element={
            <PermissionRoute permission="five_s_audit.manage">
              <FiveSSchedulesPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/five-s/checklists"
          element={
            <PermissionRoute permission="five_s_audit.manage">
              <FiveSChecklistsPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/five-s/checklists/:templateId"
          element={
            <PermissionRoute permission="five_s_audit.manage">
              <FiveSChecklistEditorPage />
            </PermissionRoute>
          }
        />
        <Route path="/five-s/audits/:auditId" element={<FiveSRunnerPage />} />
        <Route path="/five-s/audits/:auditId/enter" element={<FiveSEntryPage />} />
        <Route path="/five-s/audits/:auditId/report" element={<FiveSReportPage />} />

        {/* Maintenance (calibration, inspection and maintenance due lists) */}
        <Route
          path="/maintenance"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <MaintenancePage />
            </PermissionRoute>
          }
        />

        {/* Licenses */}
        <Route
          path="/lab-equipment/license"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <License />
            </PermissionRoute>
          }
        />

        {/* 12 Direct Equipment Categories */}
        <Route
          path="/lab-equipment/computing"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <ComputingPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/lab-equipment/display"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <DisplayPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/lab-equipment/debugging"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <DebuggingPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/lab-equipment/networking"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <NetworkingPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/lab-equipment/power"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <PowerPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/lab-equipment/accessory"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <AccessoryPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/lab-equipment/sample"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <SamplePage />
            </PermissionRoute>
          }
        />
        <Route
          path="/lab-equipment/furniture"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <FurniturePage />
            </PermissionRoute>
          }
        />
        <Route
          path="/lab-equipment/instrument"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <InstrumentPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/lab-equipment/laboratory"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <LaboratoryPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/lab-equipment/mechanical"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <MechanicalPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/lab-equipment/other"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <OtherPage />
            </PermissionRoute>
          }
        />

        {/* Analytics + Monitoring */}
        <Route
          path="/lab-analytics"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <LabAnalytics />
            </PermissionRoute>
          }
        />
        <Route
          path="/lab-monitoring"
          element={
            <PermissionRoute permission="lab_operations.manage">
              <LabMonitoring />
            </PermissionRoute>
          }
        />

        {/* Procurement (requesters, storekeepers, auditors) and Finance (the Lab Finance extra role) */}
        <Route
          path="/requisitions"
          element={
            <PermissionRoute permission={PROCUREMENT_PERMISSIONS}>
              <RequisitionsPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/receiving"
          element={
            <PermissionRoute permission={PROCUREMENT_PERMISSIONS}>
              <ReceivingPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/expenses"
          element={
            <PermissionRoute permission="finance.manage">
              <ExpensesPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/finance-report"
          element={
            <PermissionRoute permission="finance.manage">
              <FinanceReportPage />
            </PermissionRoute>
          }
        />

        {/* Service Desk + Leaderboard */}
        <Route path="/service-desk" element={<ServiceDeskTickets />} />
        <Route path="/service-desk/work-logs" element={<ServiceDeskWorkLogs />} />
        <Route path="/service-desk/reports" element={<ServiceDeskReports />} />
        <Route path="/service-desk/:key" element={<ServiceDeskTicketDetail />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/get-started" element={<GetStarted />} />
        <Route
          path="/assistant-documents"
          element={
            <PermissionRoute permission="workbook.import">
              <AssistantDocumentsPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/assistant-usage"
          element={
            <PermissionRoute permission="workbook.import">
              <AssistantUsagePage />
            </PermissionRoute>
          }
        />
      </Route>

      {/* Fullscreen layout */}
      <Route
        element={
          <PrivateRoute>
            <FullscreenLayout />
          </PrivateRoute>
        }
      >
        <Route path="/dashboard/map" element={<SiteMapPage />} />
        <Route path="/dashboard/map/buildings/:buildingId" element={<BuildingPage />} />
        <Route path="/dashboard/3d" element={<InteractiveDashboard />} />
        <Route path="/five-s/audits/:auditId/sheet" element={<FiveSSheetPage />} />
        <Route
          path="/dashboard/3d/:roomSlug"
          element={<InteractiveDashboard />}
        />
      </Route>

      {/* Default redirects */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<main><NotFound /></main>} />
    </Routes>
  );
}
