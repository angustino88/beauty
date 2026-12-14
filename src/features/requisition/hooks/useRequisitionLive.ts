import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { attemptRefreshAccessToken } from '@/shared/lib/api';
import { getWsBaseUrl } from '@/shared/lib/backendTarget';
import { useAuthedWebSocket } from '@/shared/ws/useAuthedWebSocket';
import { useReportRequisitionPresenceMutation } from '../api';
import { mapRequisitionLiveMessage } from '../mapper';
import type { IRequisitionEditing, IUserRef, SheetField } from '../types';

const HEARTBEAT_MS = 10_000;
/** How long a line someone else changed stays highlighted. */
const CHANGE_HIGHLIGHT_MS = 4_000;
const NOBODY: IUserRef[] = [];
const NO_EDITS: IRequisitionEditing[] = [];

export interface EditingCell {
  itemId: number;
  field: SheetField;
}

/** A line (or the header, `itemId: null`) someone else changed moments ago. */
export interface RemoteChange {
  itemId: number | null;
  actor: IUserRef | null;
  at: number;
}

interface Options {
  requisitionId: number;
  open: boolean;
  loadedVersion: number | undefined;
  currentUserId: number | null | undefined;
  /** The cell this person is editing, shared with everyone who has the requisition open. */
  editing: EditingCell | null;
  /** Someone else committed a change: reload what is shown (open editors keep their own values). */
  onRemoteChange: () => void;
}

export interface RequisitionLive {
  online: IUserRef[];
  /** Cells other people are editing right now. */
  editing: IRequisitionEditing[];
  /** Lines other people changed in the last few seconds. */
  changes: RemoteChange[];
  /** Changes arrive instantly; otherwise the 10-second heartbeat notices new versions. */
  connected: boolean;
}

/**
 * Live collaboration on one requisition: committed changes and who edits which cell arrive over
 * `ws/requisitions/{id}`; a 10-second heartbeat (and every change of the edited cell) reports this person's
 * presence, and catches up on versions when the socket is down.
 */
export function useRequisitionLive({
  requisitionId,
  open,
  loadedVersion,
  currentUserId,
  editing,
  onRemoteChange,
}: Options): RequisitionLive {
  const dispatch = useDispatch();
  const [report] = useReportRequisitionPresenceMutation();
  const [seen, setSeen] = useState<{ id: number; online: IUserRef[]; editing: IRequisitionEditing[] }>({
    id: 0,
    online: NOBODY,
    editing: NO_EDITS,
  });
  const [changes, setChanges] = useState<RemoteChange[]>([]);
  const [connection, setConnection] = useState<{ id: number; open: boolean }>({ id: 0, open: false });
  const connected = connection.id === requisitionId && connection.open;

  const applyBeat = useEffectEvent((id: number, result: { version: number; online: IUserRef[]; editing: IRequisitionEditing[] }) => {
    setSeen({ id, online: result.online, editing: result.editing });
    if (!connected && typeof loadedVersion === 'number' && result.version !== loadedVersion) onRemoteChange();
  });

  // Report presence (and the cell being edited) now, every 10 seconds, and when the tab becomes visible again.
  const editingKey = editing ? `${editing.itemId}:${editing.field}` : '';
  useEffect(() => {
    if (!open || !requisitionId) return undefined;
    const [itemId, field] = editingKey.split(':');
    const cell = editingKey ? { itemId: Number(itemId), field: field as SheetField } : null;
    let cancelled = false;
    const beat = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const result = await report({ requisitionId, editing: cell }).unwrap();
        if (!cancelled) applyBeat(requisitionId, result);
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
  }, [open, requisitionId, editingKey, report]);

  // Leave at once on close instead of lingering for the 30-second lease.
  useEffect(() => {
    if (!open || !requisitionId) return undefined;
    return () => void report({ requisitionId, leaving: true });
  }, [open, requisitionId, report]);

  // useAuthedWebSocket keeps the latest handlers itself, so plain functions are fine here.
  const handleMessage = (raw: unknown) => {
    const message = mapRequisitionLiveMessage(raw);
    if (!message) return;
    if (message.kind === 'presence') {
      setSeen({ id: requisitionId, online: message.online, editing: message.editing });
      return;
    }
    if (message.actor && message.actor.id === currentUserId) return; // our own save already refetches
    const now = Date.now();
    setChanges((previous) => [
      ...previous.filter((change) => now - change.at < CHANGE_HIGHLIGHT_MS),
      { itemId: message.item_id, actor: message.actor, at: now },
    ]);
    onRemoteChange();
  };

  useEffect(() => {
    if (changes.length === 0) return undefined;
    const oldest = Math.min(...changes.map((change) => change.at));
    const timer = window.setTimeout(
      () => setChanges((previous) => previous.filter((change) => Date.now() - change.at < CHANGE_HIGHLIGHT_MS)),
      Math.max(0, oldest + CHANGE_HIGHLIGHT_MS - Date.now()) + 50,
    );
    return () => window.clearTimeout(timer);
  }, [changes]);

  const urlFactory = useCallback(
    (token: string) => `${getWsBaseUrl()}/ws/requisitions/${requisitionId}/?token=${encodeURIComponent(token)}`,
    [requisitionId],
  );
  const openedOnce = useRef(0);
  const handleOpen = () => {
    // A reconnect may have missed changes: reload once.
    if (openedOnce.current === requisitionId) onRemoteChange();
    openedOnce.current = requisitionId;
    setConnection({ id: requisitionId, open: true });
  };
  const handleClose = () => {
    setConnection((previous) => (previous.id === requisitionId ? { ...previous, open: false } : previous));
  };
  const handleUnauthorized = async () => {
    const token = await attemptRefreshAccessToken(dispatch as (a: { type: string; payload?: string }) => void);
    return Boolean(token);
  };

  useAuthedWebSocket({
    enabled: open && Boolean(requisitionId),
    urlFactory,
    onMessage: handleMessage,
    onOpen: handleOpen,
    onClose: handleClose,
    onUnauthorized: handleUnauthorized,
  });

  const current = open && seen.id === requisitionId;
  return {
    online: current ? seen.online : NOBODY,
    editing: current ? seen.editing.filter((entry) => entry.user.id !== currentUserId) : NO_EDITS,
    changes,
    connected,
  };
}
