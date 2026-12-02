import { useMemo, type ReactNode } from "react";
import { resolveAsset, useVisualModelAssetsQuery } from "./api";
import { usePermission } from "@/features/auth/hooks/useCan";
import { LibraryContext } from "./useVisualModel";

export function ModelLibraryProvider({ children }: { children: ReactNode }) {
  const canReadLibrary = usePermission("lab_operations.manage");
  const { data: assets } = useVisualModelAssetsQuery(undefined, { skip: !canReadLibrary });
  const library = useMemo(
    () => new Map((assets ?? []).map((asset) => [asset.id, resolveAsset(asset)])),
    [assets],
  );
  return (
    <LibraryContext.Provider value={library}>{children}</LibraryContext.Provider>
  );
}
