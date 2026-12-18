import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { MsalProvider } from "@azure/msal-react";
import { store } from "./app/store";
import { msalInstance } from "./features/auth/msalConfig";
import { ErrorBoundary } from "@/components/errors/ErrorBoundary";
import { installClientTelemetry, reportClientError } from "@/shared/lib/telemetry";
import { initErrorTracking } from "@/shared/lib/errorTracking";
import { installWebVitalsTelemetry } from "@/shared/lib/webVitals";
import { installInputModality } from "@/shared/lib/inputModality";
import App from "./App.tsx";
import "./index.css";

// First, so errors during start-up are reported too. Off unless VITE_SENTRY_DSN is set.
initErrorTracking();
installWebVitalsTelemetry();

try {
  const initialTheme = window.localStorage.getItem("labmango:theme") === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = initialTheme;
  document.documentElement.style.colorScheme = initialTheme;
} catch {
  // Use the light theme when browser storage is unavailable.
}

installClientTelemetry();
installInputModality();

const CHUNK_RELOAD_KEY = "labmango:chunk-reload-attempted";

window.addEventListener("vite:preloadError", (event) => {
  event.preventDefault();
  reportClientError("chunk_preload_error", event.payload ?? "Vite preload error", "vite:preloadError");
  if (sessionStorage.getItem(CHUNK_RELOAD_KEY) === "1") return;
  sessionStorage.setItem(CHUNK_RELOAD_KEY, "1");
  window.location.reload();
});

window.addEventListener("error", (event) => {
  if (
    event.message?.includes("Loading chunk") ||
    event.message?.includes("ChunkLoadError")
  ) {
    reportClientError("chunk_preload_error", event.message, "window:error");
    if (sessionStorage.getItem(CHUNK_RELOAD_KEY) === "1") return;
    sessionStorage.setItem(CHUNK_RELOAD_KEY, "1");
    window.location.reload();
  }
});

window.addEventListener("load", () => {
  sessionStorage.removeItem(CHUNK_RELOAD_KEY);
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary variant="page" source="Root">
      <MsalProvider instance={msalInstance}>
        <Provider store={store}>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </Provider>
      </MsalProvider>
    </ErrorBoundary>
  </StrictMode>,
);
