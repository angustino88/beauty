import { useMemo, type ReactNode } from "react";
import { resolveAsset, useVisualModelAssetsQuery } from "./api";
import { usePermission } from "@/features/auth/hooks/useCan";
import type { VisualModelSource } from "./resolve";
import { LibraryContext } from "./useVisualModel";

export function ModelLibraryProvider({ children, roomModels }: {
  children: ReactNode;
  roomModels?: VisualModelSource[];
}) {
  const canReadLibrary = usePermission("lab_operations.manage");
  const { data: libraryAssets } = useVisualModelAssetsQuery(undefined, {
    skip: !canReadLibrary || roomModels !== undefined,
  });
  const assets = roomModels ?? libraryAssets;
  const library = useMemo(
    () => new Map((assets ?? []).map((asset) => [asset.id, resolveAsset(asset)])),
    [assets],
  );
  return (
    <LibraryContext.Provider value={library}>{children}</LibraryContext.Provider>
  );
}
