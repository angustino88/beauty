import { useMsal } from "@azure/msal-react";
import { Layout } from "antd";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import AppHeader from "./AppHeader";
import AppSideNav from "./AppSideNav";
import NavBreadcrumbBar from "./NavBreadcrumbBar";
import NavCommandPalette from "./NavCommandPalette";
import styleCss from "./layout.module.css";
import { OfflineNotification } from "./OfflineNotification";
import { findNavigationPage, getNavigationSections } from "./navigation";
import {
  PINNED_STORAGE_KEY,
  RECENT_STORAGE_KEY,
  readStoredCollapsed,
  readStoredPaths,
  recordRecentPath,
  resolveVisiblePaths,
  togglePinnedPath,
  writeStoredCollapsed,
  writeStoredPaths,
} from "./navigationPrefs";
import { useGetMeQuery } from "@/features/auth/api";
import { useCan } from "@/features/auth/hooks/useCan";
import { meActions, meFromUser } from "@/features/auth/meSlice";
import { useAuthState } from "@/features/auth/hooks/useAuthState";
import { resolveUserDisplayName } from "@/features/auth/utils/displayName";
import { ChatWidget } from "@/features/chat-widget";
import { useNotificationsWebSocket } from "@/features/notifications/hooks/useNotificationsWebSocket";
import { useAppDispatch } from "@/app/store";
import { NotificationBanner } from "@/features/notifications/components/NotificationBanner";
import { FullscreenLoading } from "./FullscreenLoading";
import { useLabsAnalyticsLabVisitsCreateMutation } from "@/shared/api/generated/api";
import { baseApi } from "@/shared/lib/api";

const { Content } = Layout;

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
    if (window.matchMedia("(max-width: 1000px)").matches) return true;
    return readStoredCollapsed() ?? false;
  });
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
    if (!window.matchMedia("(max-width: 1000px)").matches) {
      writeStoredCollapsed(value);
    }
  }, []);

  const handleToggleCollapsed = useCallback(() => {
    setCollapsedState((current) => {
      const next = !current;
      if (!window.matchMedia("(max-width: 1000px)").matches) {
        writeStoredCollapsed(next);
      }
      return next;
    });
  }, []);

  const handleTogglePin = useCallback((path: string) => {
    setPinnedPaths((current) => {
      const next = togglePinnedPath(current, path);
      writeStoredPaths(PINNED_STORAGE_KEY, next);
      return next;
    });
  }, []);

  // Global navigation shortcuts: Ctrl/Cmd+K for Command Palette, Ctrl/Cmd+B for Sidebar toggle.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const modifier = event.metaKey || event.ctrlKey;
      if (!modifier || event.altKey || event.shiftKey) return;
      const key = event.key.toLowerCase();
      if (key === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      } else if (key === "b" && !isEditableElement(event.target)) {
        event.preventDefault();
        handleToggleCollapsed();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleToggleCollapsed]);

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

  return (
    <Layout className={collapsed ? styleCss.layoutCollapsed : styleCss.layout}>
      <OfflineNotification />
      <div className="header__headliner" />
      <AppHeader />
      <AppSideNav
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        sections={sections}
        pinnedItems={pinnedItems}
        pinnedPaths={pinnedPaths}
        onTogglePin={handleTogglePin}
        onOpenPalette={() => setPaletteOpen(true)}
        shortcutLabel={shortcutLabel}
        collapseShortcutLabel={collapseShortcutLabel}
      />
      <Content className={styleCss.content}>
        <NotificationBanner />
        <NavBreadcrumbBar
          active={activeNav}
          isPinned={activePath ? pinnedPaths.includes(activePath) : false}
          onTogglePin={handleTogglePin}
          onOpenPalette={() => setPaletteOpen(true)}
          shortcutLabel={shortcutLabel}
        />
        <Suspense fallback={<FullscreenLoading />}>
          {" "}
          {/* ← fix blank screen */}
          <Outlet />
        </Suspense>
      </Content>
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
    </Layout>
  );
}

