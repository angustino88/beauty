import { useRef, useState } from 'react';
import { ImageUp } from 'lucide-react';
import { Modal } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import type { FiveSAuditDetailRead } from '@/shared/api/generated/api';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { formatDate } from '@/shared/utils/formatDate';
import { useSetFiveSReferencePhotoMutation } from '../api';
import { targetTypeLabel } from '../utils/targets';

const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif';

/**
 * How the place should look, next to the audit, for the "matches its reference photo" check. The place's owner or
 * a 5S manager can set or replace it; the old photo is kept for past reports.
 */
export function ReferencePhotoPanel({ audit }: { audit: FiveSAuditDetailRead }) {
  const photo = audit.reference_photo;
  const canSet = audit.capabilities.can_set_reference_photo;
  const [setPhoto, saving] = useSetFiveSReferencePhotoMutation();
  const [enlarged, setEnlarged] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  if (!photo && !canSet) return null;
  const place = targetTypeLabel(audit.target.type).toLowerCase();

  const upload = async (file: File) => {
    try {
      await setPhoto({ targetType: audit.target.type, targetId: audit.target.id, file, auditId: audit.id }).unwrap();
      notify.success(photo ? 'Reference photo replaced' : 'Reference photo set');
    } catch (error) {
      notify.error('The reference photo was not saved', { description: getApiErrorMessage(error, 'Please try again.') });
    }
  };

  return (
    <section className="tw:flex tw:flex-wrap tw:items-center tw:gap-3 tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-surface-muted tw:p-3">
      {photo?.file_url && (
        <button
          type="button"
          onClick={() => setEnlarged(true)}
          aria-label="Open the reference photo"
          className="tw:shrink-0 tw:cursor-pointer tw:overflow-clip tw:rounded-md tw:border tw:border-solid tw:border-border tw:bg-card tw:p-0"
        >
          <img src={photo.file_url} alt={`How this ${place} should look`} className="tw:block tw:h-16 tw:w-24 tw:object-cover" />
        </button>
      )}
      <div className="tw:flex-1 tw:text-sm">
        <div className="tw:font-medium">Reference photo</div>
        <div className="tw:text-text-secondary">
          {photo
            ? `How this ${place} should look${photo.caption ? `: ${photo.caption}` : ''}. Set ${formatDate(photo.created_at)}.`
            : `No photo yet of how this ${place} should look.`}
        </div>
      </div>
      {canSet && (
        <>
          <input
            ref={input}
            type="file"
            accept={PHOTO_ACCEPT}
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void upload(file);
            }}
          />
          <Button variant="outline" size="sm" disabled={saving.isLoading} onClick={() => input.current?.click()}>
            <ImageUp />
            {photo ? 'Replace' : 'Set photo'}
          </Button>
        </>
      )}
      {enlarged && photo?.file_url && (
        <Modal open width={900} title="Reference photo" footer={null} onCancel={() => setEnlarged(false)}>
          <img src={photo.file_url} alt={`How this ${place} should look`} className="tw:block tw:max-h-[75vh] tw:w-full tw:object-contain" />
        </Modal>
      )}
    </section>
  );
}
