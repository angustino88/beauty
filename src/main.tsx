import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { MsalProvider } from "@azure/msal-react";
import { store } from "./app/store";
import { msalInstance } from "./features/auth/msalConfig";
import { ErrorBoundary } from "@/components/errors/ErrorBoundary";
import { installClientTelemetry, reportClientError } from "@/shared/lib/telemetry";
import { initErrorTracking, isErrorTrackingLoadFailure } from "@/shared/lib/errorTracking";
import { installWebVitalsTelemetry } from "@/shared/lib/webVitals";
import { installInputModality } from "@/shared/lib/inputModality";
import App from "./App.tsx";
import "./index.css";

// First, so errors during start-up are reported too. Off unless VITE_SENTRY_DSN is set.
void initErrorTracking();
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
const CHUNK_RELOAD_PAUSE_MS = 60_000;

/** A file missing after a deployment is fixed by a reload. At most one a minute, so a file that stays missing can't loop. */
function reloadForMissingChunk(error: unknown, source: string) {
  reportClientError("chunk_preload_error", error, source);
  const now = Date.now();
  if (now - Number(sessionStorage.getItem(CHUNK_RELOAD_KEY)) < CHUNK_RELOAD_PAUSE_MS) return;
  sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
  window.location.reload();
}

window.addEventListener("vite:preloadError", (event) => {
  // Error tracking is optional (and often blocked by browser extensions): the app runs without it.
  if (isErrorTrackingLoadFailure(event.payload?.message ?? "")) return;
  event.preventDefault();
  reloadForMissingChunk(event.payload ?? "Vite preload error", "vite:preloadError");
});

window.addEventListener("error", (event) => {
  if (
    event.message?.includes("Loading chunk") ||
    event.message?.includes("ChunkLoadError")
  ) {
    reloadForMissingChunk(event.message, "window:error");
  }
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
