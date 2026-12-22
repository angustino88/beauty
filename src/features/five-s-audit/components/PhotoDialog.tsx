import { useRef, useState, type PointerEvent } from 'react';
import { ArrowUpRight, Circle, Square, Trash2, Undo2 } from 'lucide-react';
import { Input, Modal, Segmented, Select } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import type { FiveSAnswerRead, FiveSMarkupShape, FiveSPhotoRead, FiveSPhotoUploadKindEnum } from '@/shared/api/generated/api';
import { confirmAction, getApiErrorMessage, notify } from '@/shared/notifications';
import { formatDate, formatTime } from '@/shared/utils/formatDate';
import { useDeleteFiveSPhotoMutation, useUpdateFiveSPhotoMutation } from '../api';
import { pillarLabel } from '../utils/pillars';
import { MarkupOverlay } from './MarkupOverlay';

type Tool = 'rect' | 'circle' | 'arrow';
const MARKUP_COLOR = '#ff3b30';
const MAX_SHAPES = 20;

interface PhotoDialogProps {
  photo: FiveSPhotoRead | null;
  answers: readonly FiveSAnswerRead[];
  editable: boolean;
  /** Offer Remove on a photo that is otherwise read only (an after photo of an open fix). */
  removable?: boolean;
  onClose: () => void;
}

/** One photo large: put it on a check, mark the problem with a box, circle or arrow, add a caption, or remove it. */
export function PhotoDialog({ photo, ...rest }: PhotoDialogProps) {
  return photo ? <PhotoDialogBody key={photo.id} photo={photo} {...rest} /> : null;
}

function PhotoDialogBody({ photo, answers, editable, removable = editable, onClose }: PhotoDialogProps & { photo: FiveSPhotoRead }) {
  const [update, updateState] = useUpdateFiveSPhotoMutation();
  const [remove] = useDeleteFiveSPhotoMutation();
  const [caption, setCaption] = useState(photo.caption);
  const [answerId, setAnswerId] = useState<number | null>(photo.answer_id);
  const [kind, setKind] = useState<FiveSPhotoUploadKindEnum>(photo.kind.value === 'overview' ? 'overview' : 'general');
  const [shapes, setShapes] = useState<FiveSMarkupShape[]>(photo.markup ?? []);
  const [tool, setTool] = useState<Tool>('rect');
  const [draft, setDraft] = useState<FiveSMarkupShape | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const frame = useRef<HTMLDivElement>(null);

  const point = (event: PointerEvent) => {
    const box = frame.current!.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)),
      y: Math.min(1, Math.max(0, (event.clientY - box.top) / box.height)),
    };
  };
  const shapeFrom = (a: { x: number; y: number }, b: { x: number; y: number }): FiveSMarkupShape =>
    tool === 'arrow'
      ? { type: 'arrow', x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y, color: MARKUP_COLOR }
      : { type: tool, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y), color: MARKUP_COLOR };

  const save = async () => {
    try {
      await update({
        id: photo.id,
        auditId: photo.audit_id,
        body: { caption, answer_id: kind === 'overview' ? null : answerId, kind, markup: shapes },
      }).unwrap();
      onClose();
    } catch (error) {
      notify.error('The photo was not saved', { description: getApiErrorMessage(error, 'Please try again.') });
    }
  };

  const onDelete = () =>
    confirmAction({
      title: `Remove ${photo.sequence ? `P${photo.sequence}` : 'this photo'}?`,
      description: photo.sequence ? 'The other photos keep their numbers in capture order, so numbers after it move down by one.' : undefined,
      confirmText: 'Remove photo',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await remove({ id: photo.id, auditId: photo.audit_id, fixId: photo.fix_id }).unwrap();
          onClose();
        } catch (error) {
          notify.error('The photo was not removed', { description: getApiErrorMessage(error, 'Please try again.') });
        }
      },
    });

  return (
    <Modal
      open
      width={880}
      title={`${photo.sequence ? `P${photo.sequence} · ` : ''}${photo.original_filename || 'Photo'}`}
      onCancel={onClose}
      footer={
        removable ? (
          <div className="tw:flex tw:w-full tw:items-center tw:gap-2">
            <Button variant="ghost" className="tw:text-danger-fg" onClick={onDelete}>
              <Trash2 />
              Remove
            </Button>
            <span className="tw:flex-1" />
            <Button variant="outline" onClick={onClose}>
              {editable ? 'Cancel' : 'Close'}
            </Button>
            {editable && (
              <Button disabled={updateState.isLoading} onClick={save}>
                Save photo
              </Button>
            )}
          </div>
        ) : null
      }
    >
      <div className="tw:flex tw:flex-col tw:gap-3">
        {editable && (
          <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
            <Segmented<Tool>
              value={tool}
              onChange={setTool}
              options={[
                { value: 'rect', label: <Square aria-label="Box" /> },
                { value: 'circle', label: <Circle aria-label="Circle" /> },
                { value: 'arrow', label: <ArrowUpRight aria-label="Arrow" /> },
              ]}
            />
            <Button variant="ghost" size="sm" disabled={!shapes.length} onClick={() => setShapes((s) => s.slice(0, -1))}>
              <Undo2 />
              Undo mark
            </Button>
            <span className="tw:text-xs tw:text-text-secondary">Drag on the photo to mark the problem. The photo itself is not changed.</span>
          </div>
        )}
        <div
          ref={frame}
          className="tw:relative tw:mx-auto tw:max-h-[60vh] tw:touch-none tw:select-none"
          style={{ aspectRatio: `${photo.width || 4} / ${photo.height || 3}` }}
          onPointerDown={(event) => {
            if (!editable || shapes.length >= MAX_SHAPES) return;
            (event.target as Element).setPointerCapture?.(event.pointerId);
            start.current = point(event);
          }}
          onPointerMove={(event) => start.current && setDraft(shapeFrom(start.current, point(event)))}
          onPointerUp={(event) => {
            if (!start.current) return;
            const shape = shapeFrom(start.current, point(event));
            start.current = null;
            setDraft(null);
            if (Math.abs(shape.w) > 0.01 || Math.abs(shape.h) > 0.01) setShapes((s) => [...s, shape]);
          }}
        >
          {photo.file_url && <img src={photo.file_url} alt={photo.caption || ''} className="tw:block tw:size-full tw:object-contain" draggable={false} />}
          <MarkupOverlay markup={draft ? [...shapes, draft] : shapes} />
        </div>
        <p className="tw:m-0 tw:text-xs tw:text-text-secondary">
          Taken {formatDate(photo.taken_at)} {formatTime(photo.taken_at)} ({photo.taken_at_source.label.toLowerCase()})
          {photo.is_time_mismatch && <span className="tw:text-warning-fg"> · not on the walk date</span>}
        </p>
        {answers.length > 0 && (
        <div className="tw:grid tw:gap-3 tw:sm:grid-cols-2">
          <label className="tw:flex tw:flex-col tw:gap-1 tw:text-sm">
            What it shows
            <Segmented<FiveSPhotoUploadKindEnum>
              value={kind}
              onChange={setKind}
              disabled={!editable}
              options={[
                { value: 'general', label: 'A check' },
                { value: 'overview', label: 'Overview' },
              ]}
            />
          </label>
          <label className="tw:flex tw:flex-col tw:gap-1 tw:text-sm">
            Check
            <Select<number | null>
              value={kind === 'overview' ? null : answerId}
              disabled={!editable || kind === 'overview'}
              allowClear
              placeholder="Not on a check"
              onChange={(value) => setAnswerId(value ?? null)}
              options={answers.map((answer, index) => ({
                value: answer.id,
                label: `${index + 1}. ${pillarLabel(answer.pillar.value)}: ${answer.prompt}`,
              }))}
              showSearch
              optionFilterProp="label"
            />
          </label>
        </div>
        )}
        <label className="tw:flex tw:flex-col tw:gap-1 tw:text-sm">
          Caption
          <Input value={caption} maxLength={200} disabled={!editable} onChange={(event) => setCaption(event.target.value)} />
        </label>
      </div>
    </Modal>
  );
}
