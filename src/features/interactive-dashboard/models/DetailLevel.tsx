import type { ReactNode } from "react";
import { DetailContext } from "./modelDetail";

/** Models below load their close-up file when `detail` is on: in the inspectors and for nearby stations. */
export function DetailLevel({ detail, children }: { detail: boolean; children: ReactNode }) {
  return <DetailContext.Provider value={detail}>{children}</DetailContext.Provider>;
}
