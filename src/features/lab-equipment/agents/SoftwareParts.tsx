import type { ReactNode } from 'react';
import { Button, Tooltip } from '@/components/ui/controls';
import { cn } from '@/shared/lib/utils';
import { RULE_STATES, ruleProgress, type RuleComputerState, type RuleCounts } from './softwareModel';
import styles from './Software.module.css';

/** A package as every software page shows it: its initial, its name, and one line below. */
export function PackageName({ name, title, detail, onOpen }: { name: string; title?: string | null; detail?: ReactNode; onOpen?: () => void }) {
  const shown = title || name;
  const id = shown.toLowerCase() === name.toLowerCase() ? '' : name;
  return (
    <span className={styles.package}>
      <span className={styles.letter} aria-hidden="true">{shown.replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '?'}</span>
      <span className={styles.packageText}>
        <span className={styles.name}>
          {onOpen ? <button type="button" className={styles.nameButton} onClick={onOpen}>{shown}</button> : shown}
          {id && detail && <span className={styles.id}>{id}</span>}
        </span>
        {(detail || id) && <span className={styles.meta} title={typeof detail === 'string' ? detail : undefined}>{detail || id}</span>}
      </span>
    </span>
  );
}

/** How the computers of one or more rules are spread over the four states. */
export function StateBar({ counts, label }: { counts: RuleCounts; label: string }) {
  const shown = RULE_STATES.filter(({ value }) => counts[value] > 0);
  return (
    <div className={styles.stateBar} role="img" aria-label={`${label}: ${shown.map((state) => `${counts[state.value]} ${state.label.toLowerCase()}`).join(', ') || 'no computers'}`}>
      {shown.map(({ value }) => <span key={value} className={styles[value]} style={{ flexGrow: counts[value] }} />)}
    </div>
  );
}

/** "How far is it?" as one number, a bar, and a tile per state. With `onSelect` the tiles filter. */
export function StateOverview({ counts, lead, selected, onSelect }: {
  counts: RuleCounts;
  /** What is counted, below the number: "installations up to date". */
  lead: string;
  selected?: RuleComputerState | null;
  onSelect?: (state: RuleComputerState | null) => void;
}) {
  const { total, percent } = ruleProgress(counts);
  return (
    <div className={styles.overview}>
      <div className={styles.lead}>
        <strong>{total ? `${percent}%` : '–'}</strong>
        <span>{total ? `${counts.current} of ${total} ${lead}` : 'No computers yet'}</span>
      </div>
      <div className={styles.overviewDetail}>
        <StateBar counts={counts} label={lead} />
        <ul className={styles.tiles} aria-label="By state">
          {RULE_STATES.map(({ value, label, hint }) => {
            const content = (
              <>
                <span className={styles.tileLabel}><i aria-hidden="true" />{label}</span>
                <strong className={cn(counts[value] === 0 && styles.tileZero)}>{counts[value]}</strong>
                <span className={styles.tileHint}>{hint}</span>
              </>
            );
            const isOn = selected === value;
            return (
              <li key={value} className={cn(styles.tile, styles[value], isOn && styles.tileOn)}>
                {onSelect
                  ? <button type="button" aria-pressed={isOn} onClick={() => onSelect(isOn ? null : value)}>{content}</button>
                  : <div>{content}</div>}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** A square icon button for the end of a table row. */
export function RowAction({ label, hint, icon, danger, disabled, onClick }: {
  /** For screen readers, with the name of the row. */
  label: string;
  hint: string;
  icon: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip title={hint}>
      <Button size="small" aria-label={label} icon={icon} danger={danger} disabled={disabled} onClick={(event) => { event.stopPropagation(); onClick(); }} />
    </Tooltip>
  );
}
