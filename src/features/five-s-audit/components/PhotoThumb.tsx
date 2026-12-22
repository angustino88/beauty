import type { FiveSPhotoRead } from '@/shared/api/generated/api';
import { AlertTriangle } from 'lucide-react';
import { formatTime, formatDate } from '@/shared/utils/formatDate';
import { cn } from '@/shared/lib/utils';
import { MarkupOverlay } from './MarkupOverlay';

interface PhotoThumbProps {
  photo: FiveSPhotoRead;
  size?: number;
  selected?: boolean;
  draggable?: boolean;
  onClick?: () => void;
  showTime?: boolean;
}

/** A photo thumbnail with its P-number, capture time and a flag when it was not taken on the walk day. */
export function PhotoThumb({ photo, size = 96, selected, draggable, onClick, showTime = true }: PhotoThumbProps) {
  return (
    <button
      type="button"
      draggable={draggable}
      onDragStart={(event) => event.dataTransfer.setData('application/x-five-s-photo', String(photo.id))}
      onClick={onClick}
      title={`${photo.sequence ? `P${photo.sequence} · ` : ''}${photo.original_filename || 'Photo'}`}
      className={cn(
        'tw:relative tw:flex tw:shrink-0 tw:flex-col tw:overflow-clip tw:rounded-md tw:border tw:border-solid tw:bg-card tw:p-0 tw:text-left tw:cursor-pointer tw:outline-none tw:focus-visible:shadow-focus',
        selected ? 'tw:border-primary tw:shadow-focus' : 'tw:border-border',
      )}
      style={{ width: size }}
    >
      <span className="tw:relative tw:block" style={{ width: size, height: size }}>
        {photo.file_url ? (
          <img src={photo.file_url} alt="" className="tw:size-full tw:object-cover" loading="lazy" />
        ) : (
          <span className="tw:block tw:size-full tw:bg-surface-muted" />
        )}
        <MarkupOverlay markup={photo.markup ?? []} />
        {photo.sequence ? (
          <span className="tw:absolute tw:left-1 tw:top-1 tw:rounded-sm tw:bg-surface/90 tw:px-1.5 tw:text-xs tw:font-semibold tw:text-text">
            P{photo.sequence}
          </span>
        ) : null}
        {photo.kind.value === 'overview' && (
          <span className="tw:absolute tw:bottom-1 tw:right-1 tw:rounded-sm tw:bg-primary-bg tw:px-1.5 tw:text-xs tw:font-medium tw:text-primary-fg">
            Overview
          </span>
        )}
      </span>
      {showTime && (
        <span className="tw:flex tw:items-center tw:gap-1 tw:px-1.5 tw:py-1 tw:text-xs tw:text-text-secondary">
          {photo.is_time_mismatch && (
            <AlertTriangle className="tw:text-warning-fg" aria-label="Not taken on the walk day" />
          )}
          <span className="tw:truncate tw:tabular-nums" title={`${photo.taken_at_source.label}`}>
            {photo.is_time_mismatch ? formatDate(photo.taken_at) : formatTime(photo.taken_at)}
          </span>
        </span>
      )}
    </button>
  );
}
