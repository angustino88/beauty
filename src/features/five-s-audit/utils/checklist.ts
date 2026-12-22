/** Checklist editor helpers: options for a check's rules and turning server checks into editable rows. */
import type { FiveSAutoSourceEnum, FiveSCheckInput, FiveSCheckRead, FiveSPhotoRuleEnum, FiveSPillarEnum } from '@/shared/api/generated/api';
import { PILLARS } from './pillars.ts';

export const PHOTO_RULE_OPTIONS: { value: FiveSPhotoRuleEnum; label: string }[] = [
  { value: 'never', label: 'Photo optional' },
  { value: 'on_low', label: 'Photo on a low score' },
  { value: 'always', label: 'Always a photo' },
];

export const HINT_OPTIONS: { value: FiveSAutoSourceEnum; label: string }[] = [
  { value: 'none', label: 'No hint' },
  { value: 'calibration', label: 'Overdue calibrations here' },
  { value: 'previous_fixes', label: "Last audit's fixes" },
  { value: 'trend', label: 'Last scores' },
  { value: 'schedule', label: 'Walked on time or late' },
  { value: 'placement', label: 'Equipment placement (not shown yet)' },
];

export const WEIGHT_OPTIONS = [
  { value: 1, label: '×1' },
  { value: 2, label: '×2' },
  { value: 3, label: '×3' },
];

/** A check being edited; ``key`` keeps React rows stable while checks move. */
export interface EditableCheck extends Required<FiveSCheckInput> {
  key: string;
}

let lastKey = 0;
export function newKey(): string {
  lastKey += 1;
  return `check-${lastKey}`;
}

export function toEditable(checks: readonly FiveSCheckRead[]): EditableCheck[] {
  return checks.map((check) => ({
    key: `saved-${check.id}`,
    pillar: check.pillar.value as FiveSPillarEnum,
    prompt: check.prompt,
    guidance: check.guidance,
    weight: check.weight,
    photo_rule: check.photo_rule.value as FiveSPhotoRuleEnum,
    is_critical: check.is_critical,
    auto_source: check.auto_source.value as FiveSAutoSourceEnum,
  }));
}

export function emptyCheck(pillar: FiveSPillarEnum): EditableCheck {
  return { key: newKey(), pillar, prompt: '', guidance: '', weight: 1, photo_rule: 'never', is_critical: false, auto_source: 'none' };
}

/** The request body: checks in pillar order, each pillar keeping the order shown. */
export function toInput(checks: readonly EditableCheck[]): FiveSCheckInput[] {
  return PILLARS.flatMap((pillar) =>
    checks
      .filter((check) => check.pillar === pillar.value)
      .map((check) => ({
        pillar: check.pillar,
        prompt: check.prompt.trim(),
        guidance: check.guidance.trim(),
        weight: check.weight,
        photo_rule: check.photo_rule,
        is_critical: check.is_critical,
        auto_source: check.auto_source,
      })),
  );
}

/** Move a check up or down within its pillar. */
export function moveWithinPillar(checks: readonly EditableCheck[], key: string, step: -1 | 1): EditableCheck[] {
  const index = checks.findIndex((check) => check.key === key);
  if (index < 0) return [...checks];
  const pillar = checks[index].pillar;
  const same = checks.map((check, i) => ({ check, i })).filter(({ check }) => check.pillar === pillar);
  const position = same.findIndex(({ i }) => i === index);
  const other = same[position + step];
  if (!other) return [...checks];
  const next = [...checks];
  [next[index], next[other.i]] = [next[other.i], next[index]];
  return next;
}
