import { useCallback, useMemo, useRef, useState } from 'react';
import type { FiveSAnswerRead, FiveSAuditDetailRead } from '@/shared/api/generated/api';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { useSaveFiveSAnswerMutation, useSubmitFiveSAuditMutation, useUpdateFiveSAuditMutation, useUpdateFiveSPhotoMutation } from '../api';
import { AnswerSaveQueue, type AnswerPatch } from '../utils/answerSaves';
import { PILLARS } from '../utils/pillars';
import { previewScore } from '../utils/scoring';
import { submitBlockers } from '../utils/submitBlockers';

/** One save queue per audit on screen; a failed save is reported here. */
function useAnswerSaves(auditId: number | undefined) {
  const [saveAnswer] = useSaveFiveSAnswerMutation();
  return useMemo(
    () =>
      new AnswerSaveQueue(async (answerId, body) => {
        if (!auditId) return;
        try {
          await saveAnswer({ auditId, answerId, body }).unwrap();
        } catch (error) {
          notify.error('The answer was not saved', { description: `${getApiErrorMessage(error, 'The connection failed.')} It is sent again when you change this check or submit.` });
          throw error;
        }
      }),
    [auditId, saveAnswer],
  );
}

/** Answer, walk-date, photo-assignment and submit actions shared by the direct entry and paper entry screens. */
export function useAuditActions(audit: FiveSAuditDetailRead | undefined) {
  const [updateAudit] = useUpdateFiveSAuditMutation();
  const [updatePhoto] = useUpdateFiveSPhotoMutation();
  const [submit, submitState] = useSubmitFiveSAuditMutation();
  const [settling, setSettling] = useState(false);
  const auditId = audit?.id;

  const saves = useAnswerSaves(auditId);

  const save = useCallback(
    (answer: FiveSAnswerRead, patch: AnswerPatch) =>
      saves.save(answer.id, { score: answer.score, is_not_applicable: answer.is_not_applicable, remark: answer.remark }, patch),
    [saves],
  );

  // The walk date and photo numbers on their way; Submit waits for them, since a submitted audit cannot change.
  const otherWrites = useRef(new Set<Promise<boolean>>());
  const track = useCallback((write: Promise<boolean>) => {
    otherWrites.current.add(write);
    return write.finally(() => otherWrites.current.delete(write));
  }, []);

  const setWalkDate = useCallback(
    async (date: string) => {
      if (!auditId) return;
      const write = async () => {
        try {
          await updateAudit({ id: auditId, body: { conducted_date: date } }).unwrap();
          return true;
        } catch (error) {
          notify.error('The walk date was not saved', { description: getApiErrorMessage(error, 'Please try again.') });
          return false;
        }
      };
      await track(write());
    },
    [auditId, track, updateAudit],
  );

  const setEntryMode = useCallback(
    async (entryMode: 'live' | 'paper') => {
      if (!auditId) return false;
      try {
        await updateAudit({ id: auditId, body: { entry_mode: entryMode } }).unwrap();
        return true;
      } catch (error) {
        notify.error('Could not switch the entry mode', { description: getApiErrorMessage(error, 'Please try again.') });
        return false;
      }
    },
    [auditId, updateAudit],
  );

  /** Put photos on checks (or on none), one after the other. */
  const assignPhotos = useCallback(
    async (moves: readonly { photoId: number; answerId: number | null }[]) => {
      if (!auditId || !moves.length) return;
      const write = async () => {
        let saved = true;
        for (const { photoId, answerId } of moves) {
          try {
            await updatePhoto({ id: photoId, auditId, body: { answer_id: answerId } }).unwrap();
          } catch (error) {
            saved = false;
            notify.error('The photo was not assigned', { description: getApiErrorMessage(error, 'Please try again.') });
          }
        }
        return saved;
      };
      await track(write());
    },
    [auditId, track, updatePhoto],
  );

  const blockers = useMemo(() => {
    if (!audit) return null;
    return submitBlockers(
      audit.answers.map((a) => ({ id: a.id, score: a.score, isNotApplicable: a.is_not_applicable, photoRule: a.photo_rule.value })),
      audit.photos.map((p) => ({ answerId: p.answer_id, kind: p.kind.value })),
      {
        photoThreshold: audit.template_rules.photo_threshold,
        overviewRequired: audit.template_rules.is_overview_photo_required,
        walkDate: audit.conducted_date,
      },
    );
  }, [audit]);

  const preview = useMemo(() => {
    if (!audit) return null;
    return previewScore(
      audit.answers.map((a) => ({
        pillar: a.pillar.value,
        score: a.score,
        isNotApplicable: a.is_not_applicable,
        weight: a.weight,
        isCritical: a.is_critical,
      })),
      PILLARS.map((p) => p.value),
      audit.template_rules.good_from,
      audit.template_rules.poor_below,
    );
  }, [audit]);

  const submitAudit = useCallback(async () => {
    if (!auditId) return null;
    setSettling(true);
    // What was typed just before Submit is still on its way; a failed edit was reported and must not be dropped.
    const results = await Promise.all([saves.settled(), ...otherWrites.current]);
    const allSaved = results.every(Boolean);
    setSettling(false);
    if (!allSaved) return null;
    try {
      const result = await submit({ id: auditId }).unwrap();
      notify.success('Audit submitted', { description: `Score ${result.total_pct}%: ${result.band?.label ?? ''}` });
      return result;
    } catch (error) {
      notify.error('The audit was not submitted', { description: getApiErrorMessage(error, 'Check the highlighted rows and try again.') });
      return null;
    }
  }, [auditId, saves, submit]);

  return { save, setWalkDate, setEntryMode, assignPhotos, blockers, preview, submitAudit, submitting: settling || submitState.isLoading };
}
