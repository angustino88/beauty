import { useRef, useState, type DragEvent } from 'react';
import { ImagePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { FiveSPhotoRead } from '@/shared/api/generated/api';
import { cn } from '@/shared/lib/utils';
import type { UploadItem } from '../hooks/usePhotoUploads';
import { PhotoThumb } from './PhotoThumb';
import { UploadList } from './UploadList';

interface PhotoTrayProps {
  photos: readonly FiveSPhotoRead[];
  uploads: readonly UploadItem[];
  disabled?: boolean;
  selectedId: number | null;
  onFiles: (files: File[]) => void;
  onRetry: (key: string) => void;
  onDismiss: (key: string) => void;
  onSelect: (photo: FiveSPhotoRead) => void;
  /** A photo dragged back onto the tray loses its check. */
  onUnassign: (photoId: number) => void;
}

export const PHOTO_DRAG_TYPE = 'application/x-five-s-photo';

/**
 * The photos of one walk: drop the whole batch here, they are numbered P1, P2 by capture time. Photos not yet on a
 * check are listed first; drag one onto a check, or type its P-number on that row.
 */
export function PhotoTray({ photos, uploads, disabled, selectedId, onFiles, onRetry, onDismiss, onSelect, onUnassign }: PhotoTrayProps) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const unassigned = photos.filter((photo) => photo.answer_id === null);
  const assigned = photos.filter((photo) => photo.answer_id !== null);
  const mismatched = photos.filter((photo) => photo.is_time_mismatch).length;

  const take = (files: FileList | null) => {
    if (files?.length) onFiles(Array.from(files));
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    const photoId = event.dataTransfer.getData(PHOTO_DRAG_TYPE);
    if (photoId) onUnassign(Number(photoId));
    else if (!disabled) take(event.dataTransfer.files);
  };

  return (
    <aside className="tw:flex tw:flex-col tw:gap-3" aria-label="Photos">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cn(
          'tw:flex tw:flex-col tw:items-center tw:gap-2 tw:rounded-lg tw:border tw:border-dashed tw:px-4 tw:py-5 tw:text-center tw:transition-colors',
          over ? 'tw:border-primary tw:bg-primary-bg' : 'tw:border-border tw:bg-surface-muted',
        )}
      >
        <ImagePlus className="tw:size-6 tw:text-text-secondary" aria-hidden="true" />
        <p className="tw:m-0 tw:text-sm tw:text-text-secondary">Drop the walk's photos here. They are numbered P1, P2 by the time they were taken.</p>
        <Button variant="outline" size="sm" disabled={disabled} onClick={() => input.current?.click()}>
          Choose photos
        </Button>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
          onChange={(event) => {
            take(event.target.files);
            event.target.value = '';
          }}
        />
      </div>

      <UploadList uploads={uploads} onRetry={onRetry} onDismiss={onDismiss} />

      {mismatched > 0 && (
        <p className="tw:m-0 tw:text-xs tw:text-warning-fg">
          {mismatched} {mismatched === 1 ? 'photo was' : 'photos were'} not taken on the walk date. Check the date, or remove them.
        </p>
      )}

      <section className="tw:flex tw:flex-col tw:gap-2">
        <h3 className="tw:m-0 tw:text-sm tw:font-medium">Not on a check yet ({unassigned.length})</h3>
        {unassigned.length ? (
          <div className="tw:flex tw:flex-wrap tw:gap-2">
            {unassigned.map((photo) => (
              <PhotoThumb key={photo.id} photo={photo} size={84} draggable={!disabled} selected={selectedId === photo.id} onClick={() => onSelect(photo)} />
            ))}
          </div>
        ) : (
          <p className="tw:m-0 tw:text-xs tw:text-text-tertiary">Every photo is on a check.</p>
        )}
      </section>
      {assigned.length > 0 && <p className="tw:m-0 tw:text-xs tw:text-text-secondary">{assigned.length} on checks</p>}
    </aside>
  );
}
