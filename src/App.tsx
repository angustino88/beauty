import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useAppDispatch, useAppSelector } from "@/app/store";
import { ConfigProvider, theme as antdTheme, type ThemeConfig } from "antd";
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
import "./App.css";

const THEME_STORAGE_KEY = "labmango:theme";
const FONT_STACK =
  "\"Inter Variable\", Inter, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, \"Noto Sans\", sans-serif";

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

  const antdThemeConfig = useMemo<ThemeConfig>(
    () => ({
      algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
      components: {
        Badge: { statusSize: 10 },
        Message: { contentPadding: "10px 16px" },
        Modal: {
          borderRadiusLG: 12,
          titleFontSize: 20,
        },
        Table: {
          headerBorderRadius: 0,
          cellPaddingBlock: 12,
          cellPaddingInline: 16,
          headerSplitColor: "transparent",
        },
        Alert: {
          borderRadiusLG: 8,
          defaultPadding: "10px 14px",
        },
        // One button look everywhere: 14px text at medium weight, 32px high.
        // Pages don't override button size or weight.
        Button: { fontWeight: 500 },
        ...(isDark && {
          Button: {
            fontWeight: 500,
            defaultHoverColor: "#f1bcaa",
            defaultActiveColor: "#ffd9cb",
            dangerColor: "#21181e",
          },
          Input: { activeBorderColor: "#d1a581" },
          Pagination: {
            itemActiveBg: "#532d40",
            itemActiveColor: "#f1bcaa",
            itemActiveColorHover: "#ffd9cb",
          },
          Table: {
            headerBorderRadius: 0,
            cellPaddingBlock: 12,
            cellPaddingInline: 16,
            headerSplitColor: "transparent",
            headerColor: "#e5cfd4",
            rowHoverBg: "#372831",
          },
        }),
      },
      // Ant Design's palette algorithm takes literal colors. Shared values
      // mirror the semantic tokens in shared/styles/tokens.css.
      token: {
        // Motion follows --lm-duration-* and --lm-ease-standard in tokens.css.
        motionDurationFast: "0.14s",
        motionDurationMid: "0.2s",
        motionDurationSlow: "0.32s",
        motionEaseOut: "cubic-bezier(0.2, 0, 0, 1)",
        colorPrimary: isDark ? "#984564" : "#70334e",
        colorInfo: isDark ? "#4a84de" : "#3b82f6",
        colorSuccess: isDark ? "#2f9e63" : "#1f9d57",
        colorWarning: isDark ? "#d39a37" : "#c27803",
        colorError: isDark ? "#e37d87" : "#d63a41",
        fontFamily: FONT_STACK,
        colorLink: isDark ? "#f1bcaa" : "#843e59",
        colorBgLayout: isDark ? "#21181e" : "#f7f1eb",
        colorBgContainer: isDark ? "#2c2027" : "#fffdf9",
        colorBgElevated: isDark ? "#372831" : "#fffdf9",
        colorFillAlter: isDark ? "#372831" : "#faf3ed",
        colorText: isDark ? "#fff5e9" : "#36212c",
        colorTextSecondary: isDark ? "#e5cfd4" : "#614c54",
        colorTextTertiary: isDark ? "#cbb1b9" : "#755f68",
        colorTextPlaceholder: isDark ? "#cbb1b9" : "#755f68",
        colorBorder: isDark ? "#a78480" : "#b89c90",
        colorBorderSecondary: isDark ? "#61464a" : "#e6d4c4",
        // Size scale, mirrored from tokens.css (--lm-text-*, --lm-radius-*, --lm-control-*).
        fontSize: 14,
        fontSizeSM: 12,
        fontSizeLG: 16,
        fontSizeHeading1: 24,
        fontSizeHeading2: 20,
        fontSizeHeading3: 16,
        fontSizeHeading4: 14,
        fontSizeHeading5: 13,
        fontWeightStrong: 600,
        borderRadius: 8,
        borderRadiusXS: 4,
        borderRadiusSM: 6,
        borderRadiusLG: 12,
        controlHeight: 32,
        controlHeightSM: 24,
        controlHeightLG: 40,
        colorTextLightSolid: "#ffffff",
        ...(isDark && {
          colorTextQuaternary: "#898da0",
          colorTextDisabled: "#a18a94",
          colorPrimaryHover: "#ac5072",
          colorPrimaryActive: "#813654",
          colorPrimaryText: "#f1bcaa",
          colorPrimaryTextHover: "#ffd9cb",
          colorPrimaryBg: "#532d40",
          colorPrimaryBgHover: "#673749",
          colorPrimaryBorder: "#d1a581",
          colorLinkHover: "#ffd9cb",
          colorLinkActive: "#d1a581",
          colorInfoBg: "#172b44",
          colorInfoBorder: "#39577d",
          colorInfoText: "#a5cfff",
          colorSuccessBg: "#142b1f",
          colorSuccessBorder: "#2f6346",
          colorSuccessText: "#76dba1",
          colorWarningBg: "#2a2213",
          colorWarningBorder: "#6a512a",
          colorWarningText: "#e0b661",
          colorErrorBg: "#31191d",
          colorErrorBorder: "#57282e",
          colorErrorHover: "#ed939b",
          colorErrorActive: "#d9727d",
          colorErrorText: "#f1a4aa",
          colorBgTextHover: "#49343e",
          controlItemBgHover: "#49343e",
          controlOutline: "rgba(209, 165, 129, 0.35)",
        }),
      },
    }),
    [isDark],
  );

  // antd's static message / notification / Modal.confirm render outside this provider, so without a holder they
  // stay light-themed in dark mode. Wrap their holder in the same theme.
  useEffect(() => {
    ConfigProvider.config({
      holderRender: (children) => <ConfigProvider theme={antdThemeConfig}>{children}</ConfigProvider>,
    });
  }, [antdThemeConfig]);

  const themeContextValue = useMemo(
    () => ({ isDark, toggleTheme }),
    [isDark, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={themeContextValue}>
      <ConfigProvider theme={antdThemeConfig}>
        <ToastViewport />
        <Suspense fallback={<FullscreenLoading />}>
          {bootstrapStatus === "loading" && !isRedirectRoute ? (
            <FullscreenLoading />
          ) : (
            <AppRoutes />
          )}
        </Suspense>
      </ConfigProvider>
    </ThemeContext.Provider>
  );
}
