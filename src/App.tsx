import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useAppDispatch, useAppSelector } from "@/app/store";
import { useLocation } from "react-router-dom";
import AppRoutes from "@/app/routes";
import { authActions } from "@/features/auth/authSlice";
import { meActions } from "@/features/auth/meSlice";
import { bootstrapAuth } from "@/features/auth/session/bootstrapAuth";
import { FullscreenLoading } from "@/components/layout/FullscreenLoading";
import { baseApi } from "@/shared/lib/api";
import { publishCrossTabEvent, subscribeCrossTabEvents } from "@/shared/lib/crossTabSync";
import { runViewTransition } from "@/shared/routing/viewTransition";
import { ThemeContext } from "@/shared/theme/ThemeContext";
import { ToastViewport } from "@/shared/notifications";
import { OnboardingTourProvider } from "@/features/onboarding/TourContext";
import "./App.css";

const THEME_STORAGE_KEY = "labmango:theme";
export default function App() {
  const dispatch = useAppDispatch();
  const bootstrapStatus = useAppSelector((state) => state.auth.bootstrapStatus);
  const location = useLocation();
  const [isDark, setIsDark] = useState(() => {
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "dark" || stored === "light") return stored === "dark";
    } catch {
      // Storage can be blocked; fall through to the OS preference.
    }
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  });
  const isRedirectRoute =
    location.pathname === "/auth/redirect" || location.pathname === "/about";

  useEffect(() => {
    if (bootstrapStatus !== "loading" || isRedirectRoute) return;
    void bootstrapAuth(dispatch);
  }, [dispatch, bootstrapStatus, isRedirectRoute]);

  useEffect(() => {
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
    document.documentElement.style.colorScheme = isDark ? "dark" : "light";
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
    } catch {
      // Theme still works for this session when storage is unavailable.
    }
  }, [isDark]);

  // Synchronize Dark/Light theme and session logout instantaneously across all open tabs.
  useEffect(() => {
    return subscribeCrossTabEvents((event) => {
      if (event.type === "theme") {
        setIsDark(event.theme === "dark");
      } else if (event.type === "logout") {
        dispatch(authActions.logout());
        dispatch(meActions.clearMe());
        dispatch(baseApi.util.resetApiState());
      }
    });
  }, [dispatch]);

  const toggleTheme = useCallback(() => {
    const nextDark = !isDark;
    publishCrossTabEvent({ type: "theme", theme: nextDark ? "dark" : "light" });
    runViewTransition(() => {
      setIsDark(nextDark);
    });
  }, [isDark]);

  const themeContextValue = useMemo(
    () => ({ isDark, toggleTheme }),
    [isDark, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={themeContextValue}>
      <OnboardingTourProvider>
      <ToastViewport />
      <Suspense fallback={<FullscreenLoading />}>
        {bootstrapStatus === "loading" && !isRedirectRoute ? (
          <FullscreenLoading />
        ) : (
          <AppRoutes />
        )}
      </Suspense>
      </OnboardingTourProvider>
    </ThemeContext.Provider>
  );
}
