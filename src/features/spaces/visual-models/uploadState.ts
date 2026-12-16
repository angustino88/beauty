export const PREVIEW_TIMEOUT_MS = 10_000;

export type PreviewError = "" | "render" | "timeout";

export function modelBaseName(fileName: string): string {
  return fileName.replace(/\.glb$/i, "");
}

/**
 * Decide whether selecting a new GLB should auto-fill the form's Name field.
 * Only replaces empty values or the last auto-filled value so manual edits are preserved
 * even when switching presets rapidly.
 */
export function resolveAutoFillName(
  currentName: string | undefined,
  lastAutoFilledName: string | null,
  nextFileName: string,
): { nextName: string | null; nextAutoFilled: string | null } {
  const trimmed = (currentName ?? "").trim();
  const candidate = modelBaseName(nextFileName);
  if (!trimmed || trimmed === lastAutoFilledName) {
    return { nextName: candidate, nextAutoFilled: candidate };
  }
  return { nextName: null, nextAutoFilled: null };
}

export function isPreviewRendering(
  url: string,
  previewUrl: string,
  previewError: PreviewError,
): boolean {
  return Boolean(url) && previewUrl !== url && previewError === "";
}

export function previewErrorMessage(previewError: PreviewError): string {
  if (previewError === "timeout") {
    return "The 3D preview timed out. WebGL may be unavailable, or the GLB could not render.";
  }
  if (previewError === "render") {
    return "The model could not render. Re-export a self-contained GLB with embedded textures.";
  }
  return "";
}

/**
 * Schedule a fallback timeout while a preview is waiting to load.
 * Returns a cleanup callback that cancels the pending timer.
 */
export function schedulePreviewTimeout(
  rendering: boolean,
  timeoutMs: number,
  onTimeout: () => void,
): () => void {
  if (!rendering) return () => {};
  const timer = setTimeout(onTimeout, timeoutMs);
  return () => clearTimeout(timer);
}
