import { useEffect, useEffectEvent, useState } from 'react';
import { useReportRequisitionPresenceMutation } from '../api';
import type { IUserRef } from '../types';

const HEARTBEAT_MS = 10_000;
const NOBODY: IUserRef[] = [];

/**
 * While a requisition is open: report presence every 10 seconds (and when the tab regains focus), list who else
 * has it open, and call `onRemoteChange` when someone else saved a new version.
 */
export function useRequisitionPresence(
  requisitionId: number,
  open: boolean,
  loadedVersion: number | undefined,
  onRemoteChange: () => void,
): IUserRef[] {
  const [report] = useReportRequisitionPresenceMutation();
  const [seen, setSeen] = useState<{ id: number; online: IUserRef[] }>({ id: 0, online: NOBODY });

  const onBeat = useEffectEvent((id: number, version: number, online: IUserRef[]) => {
    setSeen({ id, online });
    if (typeof loadedVersion === 'number' && version !== loadedVersion) onRemoteChange();
  });

  useEffect(() => {
    if (!open || !requisitionId) return undefined;
    let cancelled = false;
    const beat = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const result = await report(requisitionId).unwrap();
        if (!cancelled) onBeat(requisitionId, result.version, result.online);
      } catch {
        // Presence is best effort; the next beat retries.
      }
    };
    void beat();
    const timer = window.setInterval(() => void beat(), HEARTBEAT_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void beat();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [open, requisitionId, report]);

  return open && seen.id === requisitionId ? seen.online : NOBODY;
}
