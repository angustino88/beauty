import { useCallback, useMemo } from 'react';
import type { FiveSAnswerRead, FiveSAuditDetailRead } from '@/shared/api/generated/api';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { useSaveFiveSAnswerMutation, useSubmitFiveSAuditMutation, useUpdateFiveSAuditMutation, useUpdateFiveSPhotoMutation } from '../api';
import { PILLARS } from '../utils/pillars';
import { previewScore } from '../utils/scoring';
import { submitBlockers } from '../utils/submitBlockers';

/** Answer, walk-date, photo-assignment and submit actions shared by the direct entry and paper entry screens. */
export function useAuditActions(audit: FiveSAuditDetailRead | undefined) {
  const [saveAnswer] = useSaveFiveSAnswerMutation();
  const [updateAudit] = useUpdateFiveSAuditMutation();
  const [updatePhoto] = useUpdateFiveSPhotoMutation();
  const [submit, submitState] = useSubmitFiveSAuditMutation();
  const auditId = audit?.id;

  const save = useCallback(
    async (answer: FiveSAnswerRead, patch: { score?: number | null; isNotApplicable?: boolean; remark?: string }) => {
      if (!auditId) return;
      const isNotApplicable = patch.isNotApplicable ?? answer.is_not_applicable;
      const body = {
        score: isNotApplicable ? null : patch.score !== undefined ? patch.score : answer.score,
        is_not_applicable: isNotApplicable,
        remark: patch.remark ?? answer.remark,
      };
      try {
        await saveAnswer({ auditId, answerId: answer.id, body }).unwrap();
      } catch (error) {
        notify.error('The answer was not saved', { description: getApiErrorMessage(error, 'Please try again.') });
      }
    },
    [auditId, saveAnswer],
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
    async (photoId: number, answerId: number | null, kind?: 'overview' | 'before' | 'general') => {
      if (!auditId) return;
      try {
        await updatePhoto({ id: photoId, auditId, body: kind ? { answer_id: answerId, kind } : { answer_id: answerId } }).unwrap();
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
    try {
      const result = await submit({ id: auditId }).unwrap();
      notify.success('Audit submitted', { description: `Score ${result.total_pct}%: ${result.band?.label ?? ''}` });
      return result;
    } catch (error) {
      notify.error('The audit was not submitted', { description: getApiErrorMessage(error, 'Check the highlighted rows and try again.') });
      return null;
    }
  }, [auditId, submit]);

  return { save, setWalkDate, setEntryMode, assignPhoto, blockers, preview, submitAudit, submitting: submitState.isLoading };
}
