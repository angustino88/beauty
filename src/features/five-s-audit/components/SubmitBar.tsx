import { CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ScorePreview } from '../utils/scoring';
import { blockerLines, isSubmittable, type SubmitBlockers } from '../utils/submitBlockers';

interface SubmitBarProps {
  blockers: SubmitBlockers | null;
  preview: ScorePreview | null;
  submitting: boolean;
  canSubmit: boolean;
  onSubmit: () => void;
}

/** The sticky bar under the checks: the score so far, what still blocks submit, and Submit. */
export function SubmitBar({ blockers, preview, submitting, canSubmit, onSubmit }: SubmitBarProps) {
  const lines = blockers ? blockerLines(blockers) : [];
  const ready = blockers ? isSubmittable(blockers) : false;
  return (
    <div className="tw:sticky tw:bottom-0 tw:z-10 tw:flex tw:flex-wrap tw:items-center tw:gap-4 tw:border-0 tw:border-t tw:border-solid tw:border-border tw:bg-surface tw:px-4 tw:py-3 tw:print:hidden">
      <div className="tw:flex tw:items-baseline tw:gap-2">
        <span className="tw:text-xs tw:text-text-secondary">Score so far</span>
        <span className="tw:text-xl tw:font-semibold tw:tabular-nums">{preview?.totalPct ?? '–'}%</span>
        {preview?.cappedByCritical && <span className="tw:text-xs tw:text-warning-fg">Capped by a critical check</span>}
      </div>
      <div className="tw:flex tw:flex-1 tw:flex-wrap tw:items-center tw:gap-3 tw:text-sm" aria-live="polite">
        {ready ? (
          <span className="tw:inline-flex tw:items-center tw:gap-1.5 tw:text-success-fg">
            <CheckCircle2 /> Ready to submit
          </span>
        ) : (
          lines.map((line) => (
            <span key={line} className="tw:inline-flex tw:items-center tw:gap-1.5 tw:text-warning-fg">
              <AlertCircle /> {line}
            </span>
          ))
        )}
      </div>
      {canSubmit && (
        <Button disabled={!ready || submitting} onClick={onSubmit}>
          {submitting ? 'Submitting…' : 'Submit audit'}
        </Button>
      )}
    </div>
  );
}
