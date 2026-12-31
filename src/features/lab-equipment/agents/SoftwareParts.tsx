import type { ReactNode } from 'react';
import { Button, Dropdown, Tooltip, type MenuProps } from '@/components/ui/controls';
import { ArrowRightOutlined, MoreOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import type { ChoiceEffect } from './deploymentModel';
import styles from './Software.module.css';

/** The first letter of a program in a square, where other lists have a picture. */
export function PackageLetter({ title }: { title: string }) {
  return <span className={styles.letter} aria-hidden="true">{title.replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '?'}</span>;
}

/** A package as every software page shows it: its initial, its name, and one line below. */
export function PackageName({ name, title, detail, onOpen }: { name: string; title?: string | null; detail?: ReactNode; onOpen?: () => void }) {
  const shown = title || name;
  const id = shown.toLowerCase() === name.toLowerCase() ? '' : name;
  return (
    <span className={styles.package}>
      <PackageLetter title={shown} />
      <span className={styles.packageText}>
        <span className={styles.name}>
          {onOpen ? <button type="button" className={styles.nameButton} onClick={onOpen}>{shown}</button> : shown}
        </span>
        {(detail || id) && <span className={styles.meta} title={typeof detail === 'string' ? detail : undefined}>{detail || id}</span>}
      </span>
    </span>
  );
}

/** Colours of the states in bars, tiles and legends; see `Software.module.css`. */
export type StateColor = 'current' | 'updating' | 'waiting' | 'failed' | 'succeeded' | 'running' | 'cancelled' | 'outdated' | 'offline' | 'ready' | 'not_ready' | 'brand' | 'rest';

export interface StateCount { value: StateColor; label: string; count: number }

/** How things are spread over their states. */
export function StateBar({ states, label, className }: { states: readonly StateCount[]; label: string; className?: string }) {
  const shown = states.filter(({ count }) => count > 0);
  return (
    <div className={cn(styles.stateBar, className)} role="img" aria-label={`${label}: ${shown.map((state) => `${state.count} ${state.label.toLowerCase()}`).join(', ') || 'nothing'}`}>
      {shown.map(({ value, count }) => <span key={value} className={styles[value]} style={{ flexGrow: count }} />)}
    </div>
  );
}

/** "How far is it?" as one number, a bar, and a tile per state. With `onSelect` the tiles filter. */
export function StateOverview<V extends StateColor>({ states, percent, lead, label, selected, onSelect }: {
  states: readonly (StateCount & { value: V; hint: string })[];
  /** Null when there is nothing to count. */
  percent: number | null;
  /** What the number means, below it: "9 of 12 computers done". */
  lead: string;
  label: string;
  selected?: V | null;
  onSelect?: (state: V | null) => void;
}) {
  return (
    <div className={styles.overview}>
      <div className={styles.lead}>
        <strong>{percent === null ? '–' : `${percent}%`}</strong>
        <span>{lead}</span>
      </div>
      <div className={styles.overviewDetail}>
        <StateBar states={states} label={label} />
        <ul className={styles.tiles} aria-label="By state">
          {states.map(({ value, label: name, hint, count }) => {
            const content = (
              <>
                <span className={styles.tileLabel}><i aria-hidden="true" />{name}</span>
                <strong className={cn(count === 0 && styles.tileZero)}>{count}</strong>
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

/** "12 of 42" with a bar below. */
export function Share({ text, states, label }: { text: string; states: readonly StateCount[]; label: string }) {
  return (
    <div className={styles.share}>
      <span className={styles.version}>{text}</span>
      <StateBar states={states} label={label} />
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

/** The rest of what can be done with a row, behind one button. */
export function RowMenu({ label, items, disabled }: { label: string; items: NonNullable<MenuProps['items']>; disabled?: boolean }) {
  return (
    // A choice in the menu is not a click on the row.
    <span role="presentation" onClick={(event) => event.stopPropagation()}>
      <Dropdown trigger={['click']} placement="bottomRight" menu={{ items }}>
        <Button size="small" aria-label={label} icon={<MoreOutlined />} disabled={disabled} />
      </Dropdown>
    </span>
  );
}

/** One choice as a card, with what it means below its name. */
export function OptionText({ title, detail }: { title: string; detail: string }) {
  return (
    <span className={styles.optionText}>
      <span>{title}</span>
      <span className={styles.meta}>{detail}</span>
    </span>
  );
}

/** What a computer has of a program, and what it would have after the change. */
export function VersionNow({ installed, target, effect }: { installed: string | undefined; target: string; effect: ChoiceEffect }) {
  if (!installed) return <span className={styles.muted}>Not installed</span>;
  if (effect === 'none') return <span className={styles.versionCurrent}>{installed}</span>;
  return (
    <span className={styles.versionStep}>
      <span>{installed}</span>
      <ArrowRightOutlined aria-label="to" />
      <strong className={effect === 'remove' ? styles.versionGone : undefined}>{effect === 'remove' ? 'removed' : target}</strong>
    </span>
  );
}
