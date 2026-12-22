import { cn } from '@/shared/lib/utils';
import { scoreMeaning } from '../utils/scoring';

interface ScoreButtonsProps {
  score: number | null;
  notApplicable: boolean;
  disabled?: boolean;
  onScore: (score: number) => void;
  onNotApplicable: () => void;
  /** When an answer needs a photo: the check's rule and the template's threshold. */
  photoRule: string;
  photoThreshold: number;
}

const SCORES = [0, 1, 2, 3, 4, 5];

/** 0-5 and N/A as a row of toggle buttons; the selected one uses the tint form (design-system rule 14). */
export function ScoreButtons({ score, notApplicable, disabled, onScore, onNotApplicable, photoRule, photoThreshold }: ScoreButtonsProps) {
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
          title={scoreMeaning(value, photoRule, photoThreshold)}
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
