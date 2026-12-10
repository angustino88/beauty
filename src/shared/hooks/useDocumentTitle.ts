import { useEffect } from 'react';

export const APP_TITLE = 'LabMango';

/** Formats a browser tab title as `<pageTitle> · LabMango`, falling back to `LabMango`. */
export function formatDocumentTitle(pageTitle?: string | null): string {
  const cleaned = pageTitle?.trim();
  return cleaned ? `${cleaned} · ${APP_TITLE}` : APP_TITLE;
}

/** Keeps `document.title` in sync with the current view and restores the app title on unmount. */
export function useDocumentTitle(pageTitle?: string | null): void {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = formatDocumentTitle(pageTitle);
  }, [pageTitle]);
}
