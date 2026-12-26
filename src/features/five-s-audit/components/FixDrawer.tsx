import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { skipToken } from '@reduxjs/toolkit/query';
import { Camera, Check, LifeBuoy, Pencil, RotateCcw, X } from 'lucide-react';
import { Drawer, Input, Select, Spin } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import type { FiveSPhotoRead, FiveSRedTagDecisionEnum } from '@/shared/api/generated/api';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { useAppSelector } from '@/app/store';
import { formatDate } from '@/shared/utils/formatDate';
import {
  useCancelFiveSFixMutation,
  useCompleteFiveSFixMutation,
  useGetFiveSFixQuery,
  useRaiseFiveSFixTicketMutation,
  useReopenFiveSFixMutation,
  useVerifyFiveSFixMutation,
} from '../api';
import { usePhotoUploads } from '../hooks/usePhotoUploads';
import { auditPath } from '../utils/paths';
import { FixStatusBadge } from './FiveSBadges';
import { FixEditForm } from './FixEditForm';
import { PhotoDialog } from './PhotoDialog';
import { PhotoThumb } from './PhotoThumb';
import { UploadList } from './UploadList';

const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif';
const RED_TAG_DECISIONS: { value: FiveSRedTagDecisionEnum; label: string }[] = [
  { value: 'dispose', label: 'Dispose' },
  { value: 'move', label: 'Move' },
  { value: 'keep', label: 'Keep' },
  { value: 'return_to_owner', label: 'Return to owner' },
];

function name(user: { display_name?: string | null; username: string } | null | undefined) {
  return user ? user.display_name || user.username : '';
}

type CommentAction = 'reopen' | 'cancel' | null;

/**
 * One fix: what to do and where, the check's photos (before), the owner's after photos, and the next step for the
 * caller: add a photo and mark it done, verify, reopen or cancel.
 */
export function FixDrawer({ fixId, onClose }: { fixId: number | null; onClose: () => void }) {
  const { data: fix, isFetching, error } = useGetFiveSFixQuery(fixId ?? skipToken);
  const uploads = usePhotoUploads(fix?.audit_id);
  const [complete, completing] = useCompleteFiveSFixMutation();
  const [verify, verifying] = useVerifyFiveSFixMutation();
  const [reopen] = useReopenFiveSFixMutation();
  const [cancel] = useCancelFiveSFixMutation();
  const [raiseTicket, raisingTicket] = useRaiseFiveSFixTicketMutation();
  const [note, setNote] = useState('');
  const [decision, setDecision] = useState<FiveSRedTagDecisionEnum | undefined>();
  const [commentAction, setCommentAction] = useState<CommentAction>(null);
  const [comment, setComment] = useState('');
  const [openPhoto, setOpenPhoto] = useState<FiveSPhotoRead | null>(null);
  const [editing, setEditing] = useState(false);
  const myId = useAppSelector((state) => state.me.id);
  const camera = useRef<HTMLInputElement>(null);

  const run = async (action: () => Promise<unknown>, done: string, failed: string) => {
    try {
      await action();
      notify.success(done);
      setCommentAction(null);
      setComment('');
    } catch (failure) {
      notify.error(failed, { description: getApiErrorMessage(failure, 'Please try again.') });
    }
  };

  const caps = fix?.capabilities;
  const isRedTag = fix?.kind.value === 'red_tag';

  return (
    <Drawer open={fixId !== null} onClose={onClose} title={fix?.title ?? 'Fix'} size="large">
      {!fix ? (
        error ? (
          <p className="tw:text-sm tw:text-danger-fg">{getApiErrorMessage(error, 'This fix could not be opened.')}</p>
        ) : (
          <div className="tw:flex tw:justify-center tw:py-10">
            <Spin />
          </div>
        )
      ) : (
        <div className="tw:flex tw:flex-col tw:gap-5 tw:text-sm" aria-busy={isFetching}>
          <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
            <FixStatusBadge status={fix.status} overdue={fix.is_overdue} />
            {isRedTag && <span className="tw:rounded-sm tw:bg-danger-bg tw:px-1.5 tw:text-xs tw:font-medium tw:text-danger-fg">Red tag</span>}
            {fix.reopened_count > 0 && <span className="tw:text-xs tw:text-text-secondary">Reopened {fix.reopened_count}×</span>}
          </div>

          <dl className="tw:m-0 tw:grid tw:grid-cols-[auto_1fr] tw:gap-x-4 tw:gap-y-1.5">
            <dt className="tw:text-text-secondary">Where</dt>
            <dd className="tw:m-0">
              {fix.target.name}
              {fix.target_location ? <span className="tw:text-text-secondary"> · {fix.target_location}</span> : null}
            </dd>
            <dt className="tw:text-text-secondary">Check</dt>
            <dd className="tw:m-0">{fix.check_prompt}</dd>
            <dt className="tw:text-text-secondary">Owner</dt>
            <dd className="tw:m-0">{name(fix.owner)}</dd>
            <dt className="tw:text-text-secondary">Due</dt>
            <dd className={fix.is_overdue ? 'tw:m-0 tw:text-danger-fg' : 'tw:m-0'}>{formatDate(fix.due_date)}</dd>
            <dt className="tw:text-text-secondary">Raised by</dt>
            <dd className="tw:m-0">
              {name(fix.raised_by)} on {formatDate(fix.created_at)}
              {caps?.can_read_audit && (
                <>
                  {' · '}
                  <Link to={auditPath(fix.audit_id, 'report')}>audit report</Link>
                </>
              )}
            </dd>
            {fix.ticket_key && (
              <>
                <dt className="tw:text-text-secondary">Service desk</dt>
                <dd className="tw:m-0">Ticket {fix.ticket_key}</dd>
              </>
            )}
            {fix.red_tag_decision && (
              <>
                <dt className="tw:text-text-secondary">Decision</dt>
                <dd className="tw:m-0">{fix.red_tag_decision.label}</dd>
              </>
            )}
          </dl>
          {editing && caps?.can_edit && <FixEditForm fix={fix} onClose={() => setEditing(false)} />}
          {!editing && fix.description && <p className="tw:m-0 tw:whitespace-pre-line">{fix.description}</p>}
          {caps?.can_raise_ticket && (
            <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-3 tw:rounded-md tw:border tw:border-solid tw:border-border tw:p-3">
              <span className="tw:flex-1 tw:text-text-secondary">Needs facilities or IT? A service desk ticket carries the fix title, check and due date, not remarks or photos.</span>
              <Button
                variant="outline"
                size="sm"
                disabled={raisingTicket.isLoading}
                onClick={() =>
                  void run(() => raiseTicket({ id: fix.id }).unwrap(), 'Service desk ticket opened', 'No ticket was opened')
                }
              >
                <LifeBuoy />
                Open service desk ticket
              </Button>
            </div>
          )}
          {fix.last_comment && fix.status.value === 'open' && fix.reopened_count > 0 && (
            <p className="tw:m-0 tw:rounded-md tw:bg-warning-bg tw:p-2 tw:text-warning-fg">Reopened: {fix.last_comment}</p>
          )}

          <section className="tw:grid tw:gap-4 tw:sm:grid-cols-2">
            <div className="tw:flex tw:flex-col tw:gap-2">
              <h3 className="tw:m-0 tw:text-sm tw:font-medium">Before</h3>
              <div className="tw:flex tw:flex-wrap tw:gap-2">
                {fix.before_photos.length ? (
                  fix.before_photos.map((photo) => <PhotoThumb key={photo.id} photo={photo} size={110} onClick={() => setOpenPhoto(photo)} />)
                ) : (
                  <span className="tw:text-xs tw:text-text-tertiary">No photo on the check</span>
                )}
              </div>
            </div>
            <div className="tw:flex tw:flex-col tw:gap-2">
              <h3 className="tw:m-0 tw:text-sm tw:font-medium">After</h3>
              <div className="tw:flex tw:flex-wrap tw:items-start tw:gap-2">
                {fix.after_photos.map((photo) => (
                  <PhotoThumb key={photo.id} photo={photo} size={110} onClick={() => setOpenPhoto(photo)} />
                ))}
                {caps?.can_add_photo && (
                  <>
                    <Button variant="outline" size="sm" onClick={() => camera.current?.click()}>
                      <Camera />
                      Add after photo
                    </Button>
                    <input
                      ref={camera}
                      type="file"
                      hidden
                      multiple
                      accept={PHOTO_ACCEPT}
                      capture="environment"
                      onChange={(event) => {
                        if (event.target.files?.length) uploads.add(Array.from(event.target.files), { kind: 'after', fixId: fix.id });
                        event.target.value = '';
                      }}
                    />
                  </>
                )}
              </div>
              <UploadList uploads={uploads.items} onRetry={uploads.retry} onDismiss={uploads.dismiss} />
            </div>
          </section>

          {caps?.can_complete && (
            <section className="tw:flex tw:flex-col tw:gap-2 tw:rounded-lg tw:border tw:border-solid tw:border-border tw:p-3">
              <h3 className="tw:m-0 tw:text-sm tw:font-medium">Mark done</h3>
              {isRedTag && (
                <Select<FiveSRedTagDecisionEnum> placeholder="What happens to the item" value={decision} onChange={setDecision} options={RED_TAG_DECISIONS} />
              )}
              <Input.TextArea placeholder="Note (optional)" autoSize={{ minRows: 1, maxRows: 4 }} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} />
              {!fix.after_photos.length && <span className="tw:text-xs tw:text-text-secondary">Add a photo of the fixed place first.</span>}
              <div>
                <Button
                  disabled={completing.isLoading || uploads.busy || !fix.after_photos.length || (isRedTag && !decision)}
                  onClick={() => run(() => complete({ id: fix.id, body: { note, red_tag_decision: decision } }).unwrap(), 'Fix marked done', 'The fix was not marked done')}
                >
                  <Check />
                  Mark done
                </Button>
              </div>
            </section>
          )}

          {(caps?.can_edit || caps?.can_verify || caps?.can_reopen || caps?.can_cancel) && (
            <div className="tw:flex tw:flex-wrap tw:gap-2">
              {caps.can_verify && (
                <Button disabled={verifying.isLoading} onClick={() => run(() => verify({ id: fix.id }).unwrap(), 'Fix verified', 'The fix was not verified')}>
                  <Check />
                  Verify
                </Button>
              )}
              {caps.can_edit && !editing && (
                <Button variant="outline" onClick={() => setEditing(true)}>
                  <Pencil />
                  Edit or reassign
                </Button>
              )}
              {caps.can_reopen && (
                <Button variant="outline" onClick={() => setCommentAction('reopen')}>
                  <RotateCcw />
                  Reopen
                </Button>
              )}
              {caps.can_cancel && (
                <Button variant="ghost" className="tw:text-danger-fg" onClick={() => setCommentAction('cancel')}>
                  <X />
                  Cancel fix
                </Button>
              )}
            </div>
          )}

          {commentAction && (
            <section className="tw:flex tw:flex-col tw:gap-2 tw:rounded-lg tw:border tw:border-solid tw:border-border tw:p-3">
              <label className="tw:flex tw:flex-col tw:gap-1">
                {commentAction === 'reopen' ? 'What is still wrong?' : 'Why is the fix no longer needed?'}
                <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} maxLength={2000} value={comment} onChange={(event) => setComment(event.target.value)} />
              </label>
              <div className="tw:flex tw:gap-2">
                <Button
                  disabled={!comment.trim()}
                  onClick={() =>
                    commentAction === 'reopen'
                      ? run(() => reopen({ id: fix.id, comment }).unwrap(), 'Fix reopened; the owner has been told', 'The fix was not reopened')
                      : run(() => cancel({ id: fix.id, comment }).unwrap(), 'Fix cancelled', 'The fix was not cancelled')
                  }
                >
                  {commentAction === 'reopen' ? 'Reopen fix' : 'Cancel fix'}
                </Button>
                <Button variant="outline" onClick={() => setCommentAction(null)}>
                  Back
                </Button>
              </div>
            </section>
          )}

          <section className="tw:flex tw:flex-col tw:gap-1">
            <h3 className="tw:m-0 tw:text-sm tw:font-medium">History</h3>
            <ol className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-1 tw:p-0 tw:text-xs tw:text-text-secondary">
              {fix.events.map((event) => (
                <li key={event.id}>
                  {formatDate(event.occurred_at)} · {event.event.label} by {name(event.actor) || 'Lab Mango'}
                  {event.comment ? `: ${event.comment}` : ''}
                </li>
              ))}
            </ol>
          </section>
          <PhotoDialog
            photo={openPhoto}
            answers={[]}
            editable={false}
            removable={openPhoto?.kind.value === 'after' && fix.status.value === 'open' && openPhoto.uploaded_by.id === myId}
            onClose={() => setOpenPhoto(null)}
          />
        </div>
      )}
    </Drawer>
  );
}
