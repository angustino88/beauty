import {
  BadgeCheck,
  BarChart3,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Compass,
  Cpu,
  LayoutDashboard,
  LifeBuoy,
  Radio,
  Settings2,
  Ticket,
  UserRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import type { GuideIcon } from '../tracks';

const ICONS: Record<GuideIcon, LucideIcon> = {
  compass: Compass,
  dashboard: LayoutDashboard,
  calendar: CalendarDays,
  help: LifeBuoy,
  approve: BadgeCheck,
  spaces: Building2,
  equipment: Cpu,
  monitor: Radio,
  chart: BarChart3,
  tickets: Ticket,
  finance: Wallet,
  admin: Settings2,
  member: UserRound,
  coordinator: ClipboardCheck,
};

const TILE = {
  sm: 'tw:size-control-md tw:rounded-md tw:[&_svg]:size-icon-md',
  md: 'tw:size-control-lg tw:rounded-lg tw:[&_svg]:size-icon-lg',
} as const;

/** A guide icon in the brand tile (design-system rule 13), or the success tile once its part is done. */
export function GuideIconTile({ icon, size = 'sm', done = false, className }: { icon: GuideIcon; size?: keyof typeof TILE; done?: boolean; className?: string }) {
  const Icon = ICONS[icon];
  return (
    <span
      aria-hidden="true"
      className={cn(
        'tw:inline-flex tw:shrink-0 tw:items-center tw:justify-center',
        TILE[size],
        done ? 'tw:bg-success-bg tw:text-success-fg' : 'tw:bg-primary-bg tw:text-primary-fg',
        className,
      )}
    >
      <Icon />
    </span>
  );
}
