import { useMsal } from "@azure/msal-react";
import { upTo } from "@/shared/styles/breakpoints";
import { Layout } from "@/components/ui/controls";
import { type CSSProperties, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import AppHeader from "./AppHeader";
import AppSideNav from "./AppSideNav";
import MobileNavDock from "./MobileNavDock";
import NavBreadcrumbBar from "./NavBreadcrumbBar";
import NavCommandPalette from "./NavCommandPalette";
import styleCss from "./layout.module.css";
import { OfflineNotification } from "./OfflineNotification";
import { findNavigationPage, getNavigationSections } from "./navigation";
import {
  DEFAULT_SIDEBAR_WIDTH,
  PINNED_STORAGE_KEY,
  RECENT_STORAGE_KEY,
  SIDEBAR_SNAP_COLLAPSE_WIDTH,
  clampSidebarWidth,
  readStoredCollapsed,
  readStoredPaths,
  readStoredSidebarWidth,
  recordRecentPath,
  resolveVisiblePaths,
  togglePinnedPath,
  writeStoredCollapsed,
  writeStoredPaths,
  writeStoredSidebarWidth,
} from "./navigationPrefs";
import { useGetMeQuery } from "@/features/auth/api";
import { useCan } from "@/features/auth/hooks/useCan";
import { meActions, meFromUser } from "@/features/auth/meSlice";
import { useAuthState } from "@/features/auth/hooks/useAuthState";
import { resolveUserDisplayName } from "@/features/auth/utils/displayName";
import { ChatWidget } from "@/features/chat-widget";
import { lazy } from "react";
import { useNotificationsWebSocket } from "@/features/notifications/hooks/useNotificationsWebSocket";
import { useAppDispatch } from "@/app/store";
import { NotificationBanner } from "@/features/notifications/components/NotificationBanner";
import { ErrorBoundary } from "@/components/errors/ErrorBoundary";
import { PageLoadingFallback } from "./PageLoadingFallback";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useLabsAnalyticsLabVisitsCreateMutation } from "@/shared/api/generated/api";
import { baseApi } from "@/shared/lib/api";

const { Content } = Layout;
// The welcome for new accounts loads after the shell, so it adds nothing to the first paint.
const OnboardingWelcome = lazy(() => import("@/features/onboarding/components/OnboardingWelcome"));

const isApplePlatform = () =>
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

const isEditableElement = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
};

export function AppLayout() {
  const [collapsed, setCollapsedState] = useState(() => {
    if (window.matchMedia(upTo("laptop")).matches) return true;
    return readStoredCollapsed() ?? false;
  });
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => readStoredSidebarWidth());
  const [resizing, setResizing] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [pinnedPaths, setPinnedPaths] = useState<string[]>(() =>
    readStoredPaths(PINNED_STORAGE_KEY),
  );
  const [recentState, setRecentState] = useState<{ lastPath: string | null; paths: string[] }>(() => ({
    lastPath: null,
    paths: readStoredPaths(RECENT_STORAGE_KEY),
  }));

  const { pathname } = useLocation();
  const can = useCan();
  const dispatch = useAppDispatch();
  const { instance, accounts } = useMsal();
  const { isLoggedIn } = useAuthState();
  const [createLabVisit] = useLabsAnalyticsLabVisitsCreateMutation();
  useNotificationsWebSocket();

  const sections = useMemo(() => getNavigationSections(can), [can]);
  const activeNav = useMemo(
    () => findNavigationPage(pathname, sections),
    [pathname, sections],
  );
  useDocumentTitle(activeNav?.page.label);
  const activePath = activeNav?.page.path ?? null;

  if (activePath && recentState.lastPath !== activePath) {
    setRecentState({
      lastPath: activePath,
      paths: recordRecentPath(recentState.paths, activePath),
    });
  }

  useEffect(() => {
    if (recentState.lastPath) {
      writeStoredPaths(RECENT_STORAGE_KEY, recentState.paths);
    }
  }, [recentState]);

  const pinnedItems = useMemo(
    () => resolveVisiblePaths(pinnedPaths, sections),
    [pinnedPaths, sections],
  );
  const recentItems = useMemo(
    () => resolveVisiblePaths(recentState.paths, sections),
    [recentState.paths, sections],
  );

  const shortcutLabel = useMemo(() => (isApplePlatform() ? "⌘K" : "Ctrl K"), []);
  const collapseShortcutLabel = useMemo(() => (isApplePlatform() ? "⌘B" : "Ctrl B"), []);

  const setCollapsed = useCallback((value: boolean) => {
    setCollapsedState(value);
    if (!window.matchMedia(upTo("laptop")).matches) {
      writeStoredCollapsed(value);
    }
  }, []);

  const handleToggleCollapsed = useCallback(() => {
    setCollapsedState((current) => {
      const next = !current;
      if (!window.matchMedia(upTo("laptop")).matches) {
        writeStoredCollapsed(next);
      }
      return next;
    });
  }, []);

  const handleResetWidth = useCallback(() => {
    setSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
    writeStoredSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
  }, []);

  const handleStartResize = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    setResizing(true);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    let latestWidth = sidebarWidth;
    let snappedCollapsed = false;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (moveEvent.clientX < SIDEBAR_SNAP_COLLAPSE_WIDTH) {
        snappedCollapsed = true;
        setCollapsed(true);
        return;
      }
      if (snappedCollapsed) {
        snappedCollapsed = false;
        setCollapsed(false);
      }
      latestWidth = clampSidebarWidth(moveEvent.clientX);
      setSidebarWidth(latestWidth);
    };

    const handleMouseUp = () => {
      setResizing(false);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      if (!snappedCollapsed) {
        writeStoredSidebarWidth(latestWidth);
      }
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  }, [setCollapsed, sidebarWidth]);

  const handleTogglePin = useCallback((path: string) => {
    setPinnedPaths((current) => {
      const next = togglePinnedPath(current, path);
      writeStoredPaths(PINNED_STORAGE_KEY, next);
      return next;
    });
  }, []);

  // Global navigation shortcuts: Ctrl/Cmd+K for Command Palette, '[' or Ctrl/Cmd+B for Sidebar toggle.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const modifier = event.metaKey || event.ctrlKey;
      if (modifier && !event.altKey && !event.shiftKey) {
        const key = event.key.toLowerCase();
        if (key === "k") {
          event.preventDefault();
          setPaletteOpen((open) => !open);
        } else if (key === "b" && !isEditableElement(event.target)) {
          event.preventDefault();
          handleToggleCollapsed();
        }
        return;
      }
      if (
        !modifier &&
        !event.altKey &&
        event.key === "[" &&
        !paletteOpen &&
        !isEditableElement(event.target)
      ) {
        event.preventDefault();
        handleToggleCollapsed();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleToggleCollapsed, paletteOpen]);

  // React StrictMode runs effects twice in development; the ref keeps it to one visit per login.
  const visitLoggedRef = useRef(false);

  useEffect(() => {
    if (!isLoggedIn) {
      visitLoggedRef.current = false;
      return;
    }
    if (visitLoggedRef.current) return;
    visitLoggedRef.current = true;
    void createLabVisit({ labVisitLogCreate: {} }).unwrap()
      .then(() => dispatch(baseApi.util.invalidateTags(["Analytics"])))
      .catch(() => { /* Visit tracking is best-effort; leave analytics cache unchanged on failure. */ });
  }, [isLoggedIn, createLabVisit, dispatch]);

  const { data: meData } = useGetMeQuery(undefined, { skip: !isLoggedIn });
  useEffect(() => {
    if (meData) {
      const user = meData.data;
      const msalAccount = instance.getActiveAccount() ?? accounts[0];
      dispatch(
        meActions.setMe({
          ...meFromUser(user),
          displayName: resolveUserDisplayName(user.display_name, user.username, msalAccount?.name),
        }),
      );
    }
  }, [meData, dispatch, instance, accounts]);

  const layoutStyle = useMemo(
    () => ({ "--lm-sidebar-width": `${sidebarWidth}px` }) as CSSProperties,
    [sidebarWidth],
  );

  return (
    <Layout
      style={layoutStyle}
      className={`${collapsed ? styleCss.layoutCollapsed : styleCss.layout} ${
        resizing ? styleCss.layoutResizing : ""
      }`}
    >
      <a href="#main-content" className={styleCss.skipLink}>
        Skip to main content
      </a>
      <OfflineNotification />
      <div className="header__headliner" />
      <AppHeader />
      <AppSideNav
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        sidebarWidth={sidebarWidth}
        resizing={resizing}
        onStartResize={handleStartResize}
        onResetWidth={handleResetWidth}
        sections={sections}
        pinnedItems={pinnedItems}
        pinnedPaths={pinnedPaths}
        onTogglePin={handleTogglePin}
        onOpenPalette={() => setPaletteOpen(true)}
        shortcutLabel={shortcutLabel}
        collapseShortcutLabel={collapseShortcutLabel}
      />
      <Content id="main-content" tabIndex={-1} className={styleCss.content}>
        <NotificationBanner />
        <NavBreadcrumbBar
          active={activeNav}
          collapsed={collapsed}
          isPinned={activePath ? pinnedPaths.includes(activePath) : false}
          onTogglePin={handleTogglePin}
        />
        <ErrorBoundary variant="inline" source="AppLayout" resetKey={pathname}>
          <Suspense fallback={<PageLoadingFallback />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </Content>
      <MobileNavDock
        menuOpen={!collapsed}
        onToggleMenu={handleToggleCollapsed}
        onOpenPalette={() => setPaletteOpen(true)}
      />
      <NavCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        sections={sections}
        activePath={activePath}
        pinnedItems={pinnedItems}
        recentItems={recentItems}
        pinnedPaths={pinnedPaths}
        onTogglePin={handleTogglePin}
        collapsed={collapsed}
        onToggleCollapsed={handleToggleCollapsed}
      />
      <ChatWidget />
      <Suspense fallback={null}>
        <OnboardingWelcome />
      </Suspense>
    </Layout>
  );
}


