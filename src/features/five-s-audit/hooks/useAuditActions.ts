import { useCallback, useMemo, useState } from 'react';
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
          notify.error('The answer was not saved', { description: getApiErrorMessage(error, 'Please try again.') });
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

  const setWalkDate = useCallback(
    async (date: string) => {
      if (!auditId) return;
      try {
        await updateAudit({ id: auditId, body: { conducted_date: date } }).unwrap();
      } catch (error) {
        notify.error('The walk date was not saved', { description: getApiErrorMessage(error, 'Please try again.') });
      }
    },
    [auditId, updateAudit],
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

  const assignPhoto = useCallback(
    async (photoId: number, answerId: number | null) => {
      if (!auditId) return;
      try {
        await updatePhoto({ id: photoId, auditId, body: { answer_id: answerId } }).unwrap();
      } catch (error) {
        notify.error('The photo was not assigned', { description: getApiErrorMessage(error, 'Please try again.') });
      }
    },
    [auditId, updatePhoto],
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
    // A remark typed just before Submit is still on its way; a failed one was reported and must not be dropped.
    const allSaved = await saves.settled();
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

  return { save, setWalkDate, setEntryMode, assignPhoto, blockers, preview, submitAudit, submitting: settling || submitState.isLoading };
}
