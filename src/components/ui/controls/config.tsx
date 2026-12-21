import * as R from 'react';

/* Shared by fields and overlays. Kept apart from fields.tsx so that a Modal or
   Tooltip doesn't pull the date picker, select and form code into a page. */
type Container = (node: HTMLElement) => HTMLElement;
// eslint-disable-next-line react-refresh/only-export-components -- contexts shared by fields and overlays
export const PopupContainer = R.createContext<Container | undefined>(undefined);
// eslint-disable-next-line react-refresh/only-export-components -- contexts shared by fields and overlays
export const DisabledContext = R.createContext(false);

export function ConfigProvider({ getPopupContainer, children }: { getPopupContainer: Container; children: R.ReactNode }) {
  return <PopupContainer.Provider value={getPopupContainer}>{children}</PopupContainer.Provider>;
}
