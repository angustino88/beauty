import {
  Flower,
  Ghost,
  Leaf,
  MoonStar,
  Snowflake,
  Sparkles,
  Sun,
  TreePine,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { SeasonId } from '@/shared/season';

function createTetLanternSvg(size: number, strokeWidth: number): ReactNode {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2v3" />
      <path d="M9 5h6" />
      <rect x="6" y="5" width="12" height="12" rx="6" />
      <path d="M12 5v12" />
      <path d="M9 17h6" />
      <path d="M12 17v5" />
    </svg>
  );
}

export const SEASON_BADGE_ICONS: Record<SeasonId, ReactNode> = {
  spring: <Flower size={12} strokeWidth={2.2} />,
  summer: <Sun size={12} strokeWidth={2.2} />,
  autumn: <Leaf size={12} strokeWidth={2.2} />,
  winter: <Snowflake size={12} strokeWidth={2.2} />,
  'new-year': <Sparkles size={12} strokeWidth={2.2} />,
  tet: createTetLanternSvg(12, 2.2),
  'mid-autumn': <MoonStar size={12} strokeWidth={2.2} />,
  halloween: <Ghost size={12} strokeWidth={2.2} />,
  christmas: <TreePine size={12} strokeWidth={2.2} />,
};

export const SEASON_OPTION_ICONS: Record<SeasonId, ReactNode> = {
  spring: <Flower size={14} strokeWidth={2} />,
  summer: <Sun size={14} strokeWidth={2} />,
  autumn: <Leaf size={14} strokeWidth={2} />,
  winter: <Snowflake size={14} strokeWidth={2} />,
  'new-year': <Sparkles size={14} strokeWidth={2} />,
  tet: createTetLanternSvg(14, 2),
  'mid-autumn': <MoonStar size={14} strokeWidth={2} />,
  halloween: <Ghost size={14} strokeWidth={2} />,
  christmas: <TreePine size={14} strokeWidth={2} />,
};
