import { Activity, Binary, Bug, Cable, EthernetPort, GitCommitHorizontal, Usb, Waypoints, Zap, type LucideIcon } from 'lucide-react';
import type { LabsNamedReferenceRead } from '@/shared/api/generated/api';
import { navPageIcons } from '@/components/layout/navIcons';
import { cn } from '@/shared/lib/utils';
import { useCategoryKeyById } from '../mapping/hooks/useCategoryKeyById';
import { resolveCategoryKey } from '../mapping/utils/categoryKey';
import { connectionTone } from './connectionText';
import styles from './Connections.module.css';

const TYPE_ICONS: Record<string, LucideIcon> = {
  power: Zap,
  usb: Usb,
  debug: Bug,
  can: Waypoints,
  lin: GitCommitHorizontal,
  ethernet: EthernetPort,
  serial: Binary,
  measurement: Activity,
};

/** Decoration: the type is always written next to it. */
export function ConnectionTypeIcon({ type }: { type: string }) {
  const Icon = TYPE_ICONS[type] ?? Cable;
  return <Icon size="1em" aria-hidden focusable={false} />;
}

/** The type's icon on a tile in the colour of its family. */
export function ConnectionTypeTile({ type, muted = false }: { type: string; muted?: boolean }) {
  return (
    <span className={cn(styles.tile, styles[muted ? 'other' : connectionTone(type)])} aria-hidden="true">
      <ConnectionTypeIcon type={type} />
    </span>
  );
}

/** Equipment pages whose menu key is not the category key. */
const PAGE_KEYS: Record<string, string> = { accessory: 'accessories', sample: 'samples', instrument: 'instruments' };

/** The icon the menu shows for this unit's category. */
export function UnitTile({ category }: { category: LabsNamedReferenceRead | undefined }) {
  const keyById = useCategoryKeyById();
  const key = resolveCategoryKey(category, keyById) ?? 'other';
  return <span className={styles.tile} aria-hidden="true">{navPageIcons[PAGE_KEYS[key] ?? key]}</span>;
}
