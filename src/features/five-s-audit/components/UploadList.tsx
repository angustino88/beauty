import { RotateCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { UploadItem } from '../hooks/usePhotoUploads';

interface UploadListProps {
  uploads: readonly UploadItem[];
  onRetry: (key: string) => void;
  onDismiss: (key: string) => void;
}

/** Photos on their way, and the ones that failed with Retry and Dismiss. */
export function UploadList({ uploads, onRetry, onDismiss }: UploadListProps) {
  if (!uploads.length) return null;
  return (
    <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-1 tw:p-0 tw:text-sm" aria-label="Photo uploads" aria-live="polite">
      {uploads.map((item) => (
        <li key={item.key} className="tw:flex tw:items-center tw:gap-2">
          <span className="tw:flex-1 tw:truncate">{item.name}</span>
          {item.state === 'failed' ? (
            <>
              <span className="tw:truncate tw:text-danger-fg" title={item.error}>
                {item.error}
              </span>
              <Button variant="ghost" size="icon-sm" aria-label={`Retry ${item.name}`} onClick={() => onRetry(item.key)}>
                <RotateCw />
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label={`Dismiss ${item.name}`} onClick={() => onDismiss(item.key)}>
                <X />
              </Button>
            </>
          ) : (
            <span className="tw:text-text-secondary">{item.state === 'uploading' ? 'Uploading…' : 'Waiting'}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
