import { useMemo, useState } from "react";
import type { RoomDcimTopology } from "../api/dcimTopologyApi";
import type { CablePreview } from "../types";

/** The cable picked in the 3D view or the list, and the route being edited. A cable that is gone is not selected. */
export function useCableSelection(topology: RoomDcimTopology | null | undefined) {
  const [linkId, setLinkId] = useState<number | null>(null);
  const [cablePreview, setCablePreview] = useState<CablePreview | null>(null);
  const selectedLink = useMemo(
    () => (linkId == null ? null : (topology?.links.find((link) => link.id === linkId) ?? null)),
    [linkId, topology?.links],
  );
  return { selectedLink, setSelectedLinkId: setLinkId, cablePreview, setCablePreview };
}
