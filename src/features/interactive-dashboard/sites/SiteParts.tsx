import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { isPowerComparable, powerLabel, rackSpaceLabel } from './siteFormat';
import type { Site, SiteLevel, SiteRoom } from './types';

export interface Crumb {
  label: string;
  to?: string;
}

export function SiteHeader({ back, trail, children }: { back: string; trail: Crumb[]; children?: ReactNode }) {
  return (
    <header className="site-header">
      <Link className="site-back" to={back} aria-label="Back" title="Back">
        <ArrowLeft size={16} aria-hidden="true" />
      </Link>
      <nav aria-label="Location">
        <ol className="site-trail">
          {trail.map(({ label, to }, index) => (
            <li key={`${index}-${label}`}>
              {to ? <Link to={to}>{label}</Link> : <h1 aria-current="page">{label}</h1>}
            </li>
          ))}
        </ol>
      </nav>
      <div className="site-header-extra">{children}</div>
    </header>
  );
}

const LEVEL_WORDS: Record<SiteLevel, string> = { critical: 'Critical', warning: 'Warning', ok: 'OK', unknown: 'No data' };

export function LevelBadge({ level }: { level: SiteLevel }) {
  return <span className="site-level" data-level={level}>{LEVEL_WORDS[level]}</span>;
}

function Meter({ name, label, percent }: { name: string; label: string; percent: number | null }) {
  const tone = percent === null || percent < 80 ? 'ok' : percent < 95 ? 'warning' : 'critical';
  return (
    <div className="site-meter">
      <div><span>{name}</span><strong>{label}{percent !== null && ` · ${Math.round(percent)}% used`}</strong></div>
      {percent !== null && (
        <div className="site-meter-track" data-level={tone} aria-hidden="true">
          <span style={{ width: `${Math.min(100, percent)}%` }} />
        </div>
      )}
    </div>
  );
}

/** Power used of capacity and free rack space, for a building or a room. */
export function CapacityMeters({ row }: { row: Site | SiteRoom }) {
  return (
    <div className="site-meters">
      <Meter name="Power" label={powerLabel(row)} percent={isPowerComparable(row) ? row.power_usage_percent : null} />
      {row.rack_units_total > 0 && (
        <Meter name="Rack space" label={rackSpaceLabel(row)} percent={(100 * row.rack_units_used) / row.rack_units_total} />
      )}
    </div>
  );
}

export function SiteMessage({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="site-message" role="status">
      <strong>{title}</strong>
      {children}
    </div>
  );
}
