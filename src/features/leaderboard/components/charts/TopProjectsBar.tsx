import { ProjectOutlined } from '@ant-design/icons';
import type { TopProjectItem } from '../../types';
import styles from './TopProjectsBar.module.css';

interface TopProjectsBarProps {
  data?: TopProjectItem[];
}

// Brand-violet ramp mixed into the surface, so it reads in both light and dark themes.
const mix = (pct: number) => `color-mix(in srgb, var(--lm-primary) ${pct}%, var(--lm-surface))`;
const HEAT_COLORS = ['var(--lm-surface)', mix(8), mix(16), mix(26), mix(60), mix(80), 'var(--lm-primary)'];
const HEAT_TEXT = ['var(--lm-text-tertiary)', 'var(--lm-primary-fg)', 'var(--lm-primary-fg)', 'var(--lm-text)', 'var(--lm-on-primary)', 'var(--lm-on-primary)', 'var(--lm-on-primary)'];
const HEAT_BORDER = ['var(--lm-border)', mix(18), mix(28), mix(40), mix(60), mix(80), 'var(--lm-primary)'];

function heatIndex(minutes: number, totalMinutes: number): number {
  if (minutes === 0 || totalMinutes === 0) return 0;
  const ratio = minutes / totalMinutes;
  if (ratio < 0.08) return 1;
  if (ratio < 0.2)  return 2;
  if (ratio < 0.35) return 3;
  if (ratio < 0.55) return 4;
  if (ratio < 0.75) return 5;
  return 6;
}

export function TopProjectsBar({ data }: TopProjectsBarProps) {
  if (!data || data.length === 0) return null;

  const totalMinutes = data.reduce((sum, p) => sum + p.total_minutes, 0);

  return (
    <div className={styles.container}>
      <div className={styles.icon}><ProjectOutlined /></div>
      <div className={styles.content}>
        <div className={styles.label}>Top Projects</div>
        <div className={styles.list}>
          {data.map((project, i) => {
            // Without minutes per project (names only), the first project is the most used.
            const idx = totalMinutes > 0 ? heatIndex(project.total_minutes, totalMinutes) : i === 0 ? 6 : 1;
            const hours = (project.total_minutes / 60).toFixed(1);
            return (
              <span
                key={project.project_id}
                className={styles.tag}
                style={{ backgroundColor: HEAT_COLORS[idx], color: HEAT_TEXT[idx], borderColor: HEAT_BORDER[idx] }}
                title={totalMinutes > 0 ? `${hours}h` : undefined}
              >
                {project.project_name}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
