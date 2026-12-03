import { useState } from "react";
import { normalizeApiError } from "@/shared/notifications/apiError";
import { useGetBenchSurfaceLayoutQuery, useSaveBenchSurfaceLayoutMutation } from "../benchLayoutApi";
import { beginDraft, editDraft, isDirty, legacyPositions, rebaseDraft, savedPositions, stepDraft, type LayoutDraft } from "../utils/benchLayoutDraft";
import type { BenchLayout } from "../utils/benchGeometry";

export function useBenchLayoutEditor(benchId: number) {
  const query = useGetBenchSurfaceLayoutQuery({ benchId }, { refetchOnMountOrArgChange: true });
  const [write, { isLoading: saving }] = useSaveBenchSurfaceLayoutMutation();
  const [draft, setDraft] = useState<LayoutDraft | null>(null);
  const [problem, setProblem] = useState("");
  const [conflict, setConflict] = useState(false);
  const key = `labmango.bench-layout.${benchId}`;
  const [legacy, setLegacy] = useState(() => {
    try { return localStorage.getItem(key); } catch { return null; }
  });
  const [imported, setImported] = useState(false);
  const current = query.currentData?.data;
  const snapshot = draft?.base ?? current;
  const positions = draft?.positions ?? (current ? savedPositions(current) : undefined);
  const allowed = !!current?.can_edit && !query.isError;
  const stale = !!draft && (conflict || (!!current && current.revision !== draft.base.revision));
  const refreshed = !!current && !!draft && current.revision !== draft.base.revision;
  const rebased = stale && refreshed && draft && current ? rebaseDraft(draft, current) : null;
  const legacyLayout = current ? legacyPositions(legacy, current) : {};
  const canImport = allowed && !draft && Object.keys(legacyLayout).length > 0;
  const dirty = !!draft && isDirty(draft);

  function forgetLegacy() {
    try { localStorage.removeItem(key); } catch { /* In-memory dismissal still works. */ }
    setLegacy(null);
  }

  function start(importLocal = false) {
    if (!allowed || !current || saving) return;
    setDraft(importLocal ? editDraft(beginDraft(current), legacyLayout) : beginDraft(current));
    setImported(importLocal);
    setConflict(false);
    setProblem("");
  }

  function end() {
    setDraft(null);
    setProblem("");
    setConflict(false);
    setImported(false);
  }

  async function save() {
    if (!allowed || !draft || saving || stale) return;
    setProblem("");
    try {
      await write({
        benchId,
        benchLayoutWrite: {
          version: draft.base.version,
          revision: draft.base.revision,
          items: draft.base.items.map(({ equipment_id, assignment_id }) => ({
            equipment_id, assignment_id, position: draft.positions[equipment_id],
          })),
        },
      }).unwrap();
      if (imported) forgetLegacy();
      end();
    } catch (error) {
      const issue = normalizeApiError(error, "Could not save the bench layout.");
      if (issue.status === 409) {
        setConflict(true);
        void query.refetch();
      } else {
        setProblem(issue.message);
      }
    }
  }

  function change(changes: BenchLayout) {
    if (!allowed || saving || stale) return;
    setDraft(d => d && editDraft(d, changes));
    setProblem("");
  }

  return {
    current, snapshot, positions, draft, allowed, stale, dirty, saving, refreshed, rebased,
    canImport, forgetLegacy, start, end, save, change, problem,
    queryError: query.isError ? normalizeApiError(query.error, "Could not load the shared layout.").message : "",
    refetch: query.refetch, fetching: query.isFetching,
    undo: () => setDraft(d => d && stepDraft(d, "undo")),
    redo: () => setDraft(d => d && stepDraft(d, "redo")),
    reload: () => {
      if (!refreshed) return;
      start();
    },
    reapply: () => {
      if (!rebased) return;
      setDraft(rebased);
      setConflict(false);
      setProblem("");
    },
  };
}
