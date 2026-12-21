import { cn } from '@/shared/lib/utils';

interface ScoreButtonsProps {
  score: number | null;
  notApplicable: boolean;
  disabled?: boolean;
  onScore: (score: number) => void;
  onNotApplicable: () => void;
  /** Answers at or below this score need a photo (template rule). */
  photoThreshold?: number;
}

const SCORES = [0, 1, 2, 3, 4, 5];

/** 0-5 and N/A as a row of toggle buttons; the selected one uses the tint form (design-system rule 14). */
export function ScoreButtons({ score, notApplicable, disabled, onScore, onNotApplicable, photoThreshold = 2 }: ScoreButtonsProps) {
  const base =
    'tw:h-control-md tw:min-w-9 tw:rounded-md tw:border tw:border-solid tw:px-2 tw:text-md tw:font-medium tw:tabular-nums tw:cursor-pointer tw:transition-colors tw:duration-(--lm-duration-fast) tw:focus-visible:shadow-focus tw:outline-none tw:disabled:cursor-not-allowed tw:disabled:opacity-50';
  const idle = 'tw:border-border tw:bg-card tw:text-foreground tw:hover:border-primary-border';
  const active = 'tw:border-primary tw:bg-primary-bg tw:text-primary-fg';
  return (
    <div className="tw:flex tw:flex-wrap tw:gap-1" role="radiogroup" aria-label="Score">
      {SCORES.map((value) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={!notApplicable && score === value}
          disabled={disabled}
          title={value <= photoThreshold ? `${5 - value} or more problems found; needs a photo` : `${5 - value} problems found`}
          className={cn(base, !notApplicable && score === value ? active : idle)}
          onClick={() => onScore(value)}
        >
          {value}
        </button>
      ))}
      <button
        type="button"
        role="radio"
        aria-checked={notApplicable}
        disabled={disabled}
        className={cn(base, 'tw:px-3', notApplicable ? active : idle)}
        onClick={onNotApplicable}
      >
        N/A
      </button>
    </div>
  );
}
