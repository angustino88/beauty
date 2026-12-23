import { useEffect, useRef } from 'react';
import { LocateFixed, MapPin, Pencil, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { roomPath } from '../utils/roomPath';
import { CapacityMeters, LevelBadge, SiteMessage } from './SiteParts';
import { alarmLabel, compareSites, countLabel, siteTime } from './siteFormat';
import type { Site } from './types';

interface SiteCardProps {
  site: Site;
  now: Date;
  isSelected: boolean;
  onLocate: (site: Site) => void;
  onEdit?: (site: Site) => void;
}

function SiteCard({ site, now, isSelected, onLocate, onEdit }: SiteCardProps) {
  const card = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (isSelected) card.current?.scrollIntoView({ block: 'nearest' });
  }, [isSelected]);
  const time = siteTime(site.timezone, now);
  const place = [site.city?.name, site.country?.name].filter(Boolean).join(', ');
  return (
    <li ref={card} className="site-card" data-level={site.level.value} data-selected={isSelected}>
      <div className="site-card-head">
        <Link to={`/dashboard/map/buildings/${site.id}`}>{site.name}</Link>
        <LevelBadge level={site.level.value} />
      </div>
      <p>{[place, time && `${time} local time`].filter(Boolean).join(' · ') || 'No city recorded'}</p>
      <p>{countLabel(site.room_count, 'room')}, {countLabel(site.rack_count, 'rack')} · {alarmLabel(site)}</p>
      <CapacityMeters row={site} />
      {(site.coordinates || onEdit) && (
        <div className="site-card-actions">
          {site.coordinates && (
            <button type="button" onClick={() => onLocate(site)} aria-label={`Show ${site.name} on the map`}>
              <LocateFixed size={14} aria-hidden="true" /> Show on map
            </button>
          )}
          {onEdit && (
            <button type="button" onClick={() => onEdit(site)} aria-label={`${site.coordinates ? 'Edit' : 'Place'} ${site.name}`}>
              {site.coordinates ? <Pencil size={14} aria-hidden="true" /> : <MapPin size={14} aria-hidden="true" />}
              {site.coordinates ? 'Edit' : 'Place on map'}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

interface SitesPanelProps {
  sites: Site[];
  /** Rooms no building claims; they cannot be on the map. */
  looseRooms: { id: number; name: string }[];
  /** Set while a group of buildings is picked on the map. */
  group: { label: string; ids: ReadonlySet<number> } | null;
  selectedId: number | null;
  now: Date;
  onLocate: (site: Site) => void;
  /** Given to people who may add and correct buildings, like `onAdd`. */
  onEdit?: (site: Site) => void;
  onAdd?: () => void;
  onClearGroup: () => void;
}

export function SitesPanel({ sites, looseRooms, group, selectedId, now, onLocate, onEdit, onAdd, onClearGroup }: SitesPanelProps) {
  const listed = [...sites].sort(compareSites);
  const placed = listed.filter((site) => site.coordinates && (!group || group.ids.has(site.id)));
  const unplaced = listed.filter((site) => !site.coordinates);
  const card = (site: Site) => (
    <SiteCard key={site.id} site={site} now={now} isSelected={site.id === selectedId} onLocate={onLocate} onEdit={onEdit} />
  );
  return (
    <>
      <div className="site-panel-head">
        <h2>{group ? group.label : countLabel(sites.length, 'building')}</h2>
        {group && <button type="button" onClick={onClearGroup}>Show all</button>}
        {!group && onAdd && (
          <button type="button" className="site-add" onClick={onAdd}><Plus size={14} aria-hidden="true" /> Add building</button>
        )}
      </div>
      {!sites.length && (
        <SiteMessage title="No buildings yet">
          <p>
            {onAdd
              ? 'Add the first one here. An administrator can also import many at once from Excel, on the Rooms page.'
              : 'A Lab Coordinator can add them.'}
          </p>
        </SiteMessage>
      )}
      {placed.length > 0 && <ul>{placed.map(card)}</ul>}
      {!group && unplaced.length > 0 && (
        <section>
          <h3>Not on the map</h3>
          <p>{onEdit ? 'Place them with a click on the map.' : 'A Lab Coordinator can place these buildings.'}</p>
          <ul>{unplaced.map(card)}</ul>
        </section>
      )}
      {!group && looseRooms.length > 0 && (
        <section>
          <h3>Rooms without a building</h3>
          {onAdd && <p>Choose their building when you edit them on the <Link to="/spaces/room">Rooms page</Link>.</p>}
          <ul className="site-loose">
            {looseRooms.map((room) => <li key={room.id}><Link to={roomPath(room)}>{room.name || `Room ${room.id}`}</Link></li>)}
          </ul>
        </section>
      )}
    </>
  );
}
