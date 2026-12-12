import type { ReactNode } from 'react';
import {
  Building2,
  Cpu,
  KeyRound,
  Layers,
  LayoutGrid,
  Package,
} from 'lucide-react';
import { StatusBadge } from '@/shared/components/StatusBadge';
import type { AuditResult, AuditableResourceType } from '../types';
import {
  auditResultTone,
  formatAuditResultLabel,
  normalizeAuditResourceType,
} from '../utils/auditPresentation';
import styles from '../pages/ResourceAuditPage.module.css';

const RESOURCE_LABEL: Record<AuditableResourceType | 'unknown', string> = {
  equipment: 'Equipment',
  bench: 'Bench',
  station: 'Station',
  room: 'Room',
  license: 'License',
  unknown: 'Resource',
};

const RESOURCE_TONE_CLASS: Record<AuditableResourceType | 'unknown', string> = {
  equipment: styles.resTypeEquipment,
  bench: styles.resTypeBench,
  station: styles.resTypeStation,
  room: styles.resTypeRoom,
  license: styles.resTypeLicense,
  unknown: styles.resTypeUnknown,
};

function renderTypeIcon(type: AuditableResourceType | 'unknown', size: number): ReactNode {
  switch (type) {
    case 'equipment':
      return <Cpu size={size} aria-hidden="true" />;
    case 'bench':
      return <Layers size={size} aria-hidden="true" />;
    case 'station':
      return <LayoutGrid size={size} aria-hidden="true" />;
    case 'room':
      return <Building2 size={size} aria-hidden="true" />;
    case 'license':
      return <KeyRound size={size} aria-hidden="true" />;
    default:
      return <Package size={size} aria-hidden="true" />;
  }
}

export function AuditResourceIconTile({
  type,
  size = 18,
}: {
  type?: string | null;
  size?: number;
}) {
  const normalized = normalizeAuditResourceType(type);
  return (
    <span className={`${styles.targetIconTile} ${RESOURCE_TONE_CLASS[normalized]}`}>
      {renderTypeIcon(normalized, size)}
    </span>
  );
}

export function AuditResourceBadge({
  type,
  compact = false,
}: {
  type?: string | null;
  compact?: boolean;
}) {
  const normalized = normalizeAuditResourceType(type);
  return (
    <span
      className={[
        styles.resourceTypeBadge,
        RESOURCE_TONE_CLASS[normalized],
        compact ? styles.resourceTypeBadgeCompact : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {renderTypeIcon(normalized, compact ? 11 : 12)}
      <span>{RESOURCE_LABEL[normalized]}</span>
    </span>
  );
}

export function AuditResultBadge({
  result,
  label,
  compact = false,
}: {
  result?: AuditResult | string | null;
  label?: string | null;
  compact?: boolean;
}) {
  const text = formatAuditResultLabel(result, label);
  return (
    <StatusBadge
      fit
      tone={auditResultTone(result)}
      label={text}
      className={compact ? styles.compactStatusBadge : undefined}
    />
  );
}
