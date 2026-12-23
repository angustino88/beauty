import { useEffect, useMemo, useState } from 'react';
import { usePermission } from '@/features/auth/hooks/useCan';
import { useGetDashboardRoomNamesQuery } from '@/features/spaces/room/api';
import { getApiErrorMessage } from '@/shared/notifications';
import { SiteHeader, SiteMessage } from '../SiteParts';
import { SiteLocationDialog } from '../SiteLocationDialog';
import { SitesPanel } from '../SitesPanel';
import { WorldMap } from '../WorldMap';
import { centerOn, splitView, type SitePin } from '../mapView';
import { project } from '../projection';
import { formatTime } from '@/shared/utils/formatDate';
import { useGetSitesQuery } from '../sitesApi';
import type { Site } from '../types';
import { useMapView } from '../useMapView';
import '../../dcim.css';
import '../sites.css';

/** Levels are judged on the server every minute. */
const REFRESH_MS = 60_000;
/** Near enough to see which region a building picked from the list is in. */
const LOCATE_SCALE = 9;

export default function SiteMapPage() {
  const { data: sites, error, isLoading, refetch, fulfilledTimeStamp } = useGetSitesQuery(undefined, {
    pollingInterval: REFRESH_MS,
  });
  const { data: rooms } = useGetDashboardRoomNamesQuery();
  const canPlace = usePermission('reference_data.import');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [group, setGroup] = useState<{ label: string; ids: Set<number> } | null>(null);
  const [editing, setEditing] = useState<Site | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const points = useMemo(
    () => (sites ?? []).flatMap((site) => (site.coordinates ? [project(site.coordinates)] : [])),
    [sites],
  );
  const { jumpTo, zoom, ...map } = useMapView(points);
  const selectedIds = useMemo(() => group?.ids ?? new Set(selectedId === null ? [] : [selectedId]), [group, selectedId]);
  const looseRooms = (rooms?.data ?? []).filter((room) => !room.location_info?.building);

  const locate = (site: Site) => {
    setGroup(null);
    setSelectedId(site.id);
    if (site.coordinates) jumpTo(centerOn(project(site.coordinates), Math.max(map.view.scale, LOCATE_SCALE), map.size));
  };
  const pickPin = (pin: SitePin) => {
    const split = pin.sites.length > 1 ? splitView(pin, map.size) : null;
    setSelectedId(pin.sites.length === 1 ? pin.sites[0].id : null);
    setGroup(pin.sites.length > 1 ? { label: pin.label, ids: new Set(pin.sites.map((site) => site.id)) } : null);
    if (split) jumpTo(split);
  };

  return (
    <main className="dcim-dashboard site-page">
      <SiteHeader back="/dashboard" trail={[{ label: 'Site map' }]}>
        {fulfilledTimeStamp && <span>Updated {formatTime(fulfilledTimeStamp)}</span>}
      </SiteHeader>
      {error && (
        <SiteMessage title={sites ? 'The map is not up to date' : 'The buildings could not be loaded'}>
          <p>{getApiErrorMessage(error, 'Check the connection and try again.')}</p>
          <button type="button" onClick={() => void refetch()}>Try again</button>
        </SiteMessage>
      )}
      <div className="site-body">
        <WorldMap
          {...map} sites={sites ?? []} selectedIds={selectedIds}
          onPin={pickPin} onZoom={(factor) => zoom(factor)} onReset={() => { setGroup(null); jumpTo(null); }}
        />
        {isLoading && <SiteMessage title="Loading buildings" />}
        {sites && (
          <SitesPanel
            sites={sites} looseRooms={looseRooms} group={group} selectedId={selectedId} now={now}
            onLocate={locate} onEdit={canPlace ? setEditing : undefined} onClearGroup={() => setGroup(null)}
          />
        )}
      </div>
      {editing && <SiteLocationDialog key={editing.id} site={editing} onClose={() => setEditing(null)} />}
    </main>
  );
}
