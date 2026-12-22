import { useCallback, useEffect, useRef, useState } from 'react';
import type { FiveSPhotoUploadKindEnum } from '@/shared/api/generated/api';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { useUploadFiveSPhotoMutation } from '../api';
import { isAcceptedPhotoFile, sortDroppedFiles } from '../utils/photoNumbers';

const MAX_IN_FLIGHT = 4;

export interface UploadItem {
  key: string;
  name: string;
  state: 'queued' | 'uploading' | 'failed';
  answerId: number | null;
  error?: string;
}

interface QueuedFile {
  key: string;
  file: File;
  kind?: FiveSPhotoUploadKindEnum;
  answerId?: number | null;
  fixId?: number | null;
}

/**
 * Uploads a batch of camera files, at most four at a time, files sorted by time then name. Each file is its own
 * request; a failed one can be retried. The server reads the capture time, numbers the photos P1, P2 and ignores a
 * file it already has, so a retry never doubles a photo.
 */
export function usePhotoUploads(auditId: number | undefined) {
  const [upload] = useUploadFiveSPhotoMutation();
  const [items, setItems] = useState<UploadItem[]>([]);
  const queue = useRef<QueuedFile[]>([]);
  const running = useRef(0);
  const seq = useRef(0);
  const retries = useRef(new Map<string, QueuedFile>());

  const setState = (key: string, patch: Partial<UploadItem> | null) =>
    setItems((current) =>
      patch === null ? current.filter((item) => item.key !== key) : current.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );

  const pumpRef = useRef<() => void>(() => undefined);
  const pump = useCallback(() => pumpRef.current(), []);
  useEffect(() => {
    pumpRef.current = () => {
      if (!auditId) return;
      while (running.current < MAX_IN_FLIGHT && queue.current.length) {
        const next = queue.current.shift()!;
        running.current += 1;
        setState(next.key, { state: 'uploading', error: undefined });
        upload({ auditId, file: next.file, kind: next.kind, answerId: next.answerId, fixId: next.fixId })
          .unwrap()
          .then((photo) => {
            setState(next.key, null);
            // The server keeps one copy of a file per audit: say so, or this check keeps asking for a photo.
            if ((next.answerId && photo.answer_id !== next.answerId) || (next.kind === 'overview' && photo.kind.value !== 'overview')) {
              notify.warning(`${next.file.name} is already in this audit`, {
                description: `It is ${photo.sequence ? `P${photo.sequence}` : 'on another check'}. Take another photo, or open that one and move it.`,
              });
            }
          })
          .catch((error) => {
            retries.current.set(next.key, next);
            setState(next.key, { state: 'failed', error: getApiErrorMessage(error, 'Upload failed') });
          })
          .finally(() => {
            running.current -= 1;
            pumpRef.current();
          });
      }
    };
    pumpRef.current();
  }, [auditId, upload]);

  const add = useCallback(
    (files: FileList | File[], options: { kind?: FiveSPhotoUploadKindEnum; answerId?: number | null; fixId?: number | null } = {}) => {
      const accepted = sortDroppedFiles(Array.from(files).filter(isAcceptedPhotoFile));
      const queued = accepted.map((file) => ({ key: `u${(seq.current += 1)}`, file, ...options }));
      setItems((current) => [...current, ...queued.map((q) => ({ key: q.key, name: q.file.name, state: 'queued' as const, answerId: q.answerId ?? null }))]);
      queue.current.push(...queued);
      pump();
      const skipped = Array.from(files).length - accepted.length;
      if (skipped) {
        notify.warning(`${skipped} ${skipped === 1 ? 'file was' : 'files were'} skipped`, {
          description: 'Only JPEG, PNG, WebP and HEIC photos can be added.',
        });
      }
    },
    [pump],
  );

  const retry = useCallback(
    (key: string) => {
      const item = retries.current.get(key);
      if (!item) return;
      retries.current.delete(key);
      queue.current.push(item);
      setState(key, { state: 'queued', error: undefined });
      pump();
    },
    [pump],
  );

  const dismiss = useCallback((key: string) => {
    retries.current.delete(key);
    setState(key, null);
  }, []);

  return { items, add, retry, dismiss, busy: items.some((item) => item.state !== 'failed') };
}
