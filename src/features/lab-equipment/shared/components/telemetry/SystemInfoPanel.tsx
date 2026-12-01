import type { ReactNode } from 'react';
import {
  BatteryCharging,
  Cpu,
  Info,
  Layers,
  MemoryStick,
  Monitor,
  Network,
  Server,
} from 'lucide-react';
import {
  parseSystemInfoSections,
  type SystemInfoSection,
  type SystemInfoSectionId,
} from '../../utils/telemetryFormatting';
import styles from './SystemInfoPanel.module.css';

interface SystemInfoPanelProps {
  value: unknown;
  /** Optional device label shown as fallback subtitle in popover header. */
  deviceName?: string | null;
  /** 'popover' includes the colored heading banner and scroll container; 'detail' fits inline inside details drawers. */
  variant?: 'popover' | 'detail';
}

const SECTION_ICONS: Record<SystemInfoSectionId, ReactNode> = {
  os: <Monitor aria-hidden="true" />,
  hardware: <Cpu aria-hidden="true" />,
  memory: <MemoryStick aria-hidden="true" />,
  gpu: <Layers aria-hidden="true" />,
  network: <Network aria-hidden="true" />,
  battery: <BatteryCharging aria-hidden="true" />,
  agent: <Info aria-hidden="true" />,
  other: <Info aria-hidden="true" />,
};

function meterFillColor(section: SystemInfoSection): string | undefined {
  if (!section.meter) return undefined;
  const pct = section.meter.percent;
  if (section.id === 'memory') {
    if (pct > 90) return 'var(--lm-danger-solid)';
    if (pct >= 75) return 'var(--lm-warning-solid)';
    return 'var(--lm-success-solid)';
  }
  if (section.id === 'battery') {
    if (pct <= 15) return 'var(--lm-danger-solid)';
    if (pct <= 35) return 'var(--lm-warning-solid)';
    return 'var(--lm-success-solid)';
  }
  return undefined;
}

export default function SystemInfoPanel({
  value,
  deviceName,
  variant = 'popover',
}: SystemInfoPanelProps) {
  const parsed = parseSystemInfoSections(value);
  const subtitleParts = [parsed.headline || deviceName, parsed.subtitle].filter(Boolean);
  const subtitle = subtitleParts.join(' · ');

  const sectionList = parsed.sections.map((section) => {
    const fillColor = meterFillColor(section);
    return (
      <section
        key={section.id}
        className={`${styles.section} ${styles[section.tone]}`}
        aria-label={section.title}
      >
        <div className={styles.sectionHeader}>
          {SECTION_ICONS[section.id]}
          <span>{section.title}</span>
        </div>

        {section.meter && (
          <div className={styles.meter}>
            <div className={styles.meterMeta}>
              <span className={styles.meterLabel}>{section.meter.label}</span>
              <span className={styles.meterDetail}>{section.meter.detail}</span>
            </div>
            <div
              className={styles.meterTrack}
              role="progressbar"
              aria-valuenow={section.meter.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${section.title} ${section.meter.label}`}
            >
              <div
                className={styles.meterFill}
                style={{
                  width: `${section.meter.percent}%`,
                  ...(fillColor ? { ['--meter-color' as string]: fillColor } : {}),
                }}
              />
            </div>
          </div>
        )}

        {section.rows.length > 0 && (
          <dl className={styles.rows}>
            {section.rows.map((row) => (
              <div key={row.key} className={styles.row}>
                <dt className={styles.rowLabel}>{row.label}</dt>
                <dd className={`${styles.rowValue} ${row.mono ? styles.mono : ''}`}>{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    );
  });

  if (variant === 'detail') {
    if (parsed.sections.length === 0) {
      return <span style={{ color: 'var(--lm-text-tertiary)' }}>Not specified</span>;
    }
    return <div className={styles.detailPanel}>{sectionList}</div>;
  }

  return (
    <div className={styles.panel} onClick={(event) => event.stopPropagation()}>
      <header className={styles.header}>
        <span className={styles.headerIcon}>
          <Server aria-hidden="true" />
        </span>
        <div className={styles.headerCopy}>
          <h4 className={styles.headerTitle}>System Information</h4>
          {subtitle && <div className={styles.headerSubtitle} title={subtitle}>{subtitle}</div>}
        </div>
      </header>

      {parsed.sections.length > 0 ? (
        <div className={styles.body}>{sectionList}</div>
      ) : (
        <div className={styles.emptyState}>
          <Monitor aria-hidden="true" />
          <span>No system information reported yet.</span>
        </div>
      )}
    </div>
  );
}
