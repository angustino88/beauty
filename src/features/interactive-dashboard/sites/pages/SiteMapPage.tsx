import { useEffect, useMemo, useRef, useState } from 'react';
import { usePermission } from '@/features/auth/hooks/useCan';
import { useGetDashboardRoomNamesQuery } from '@/features/spaces/room/api';
import { getApiErrorMessage } from '@/shared/notifications';
import { SiteHeader, SiteMessage } from '../SiteParts';
import { SiteEditor } from '../SiteEditor';
import { SitesPanel } from '../SitesPanel';
import { WorldMap } from '../WorldMap';
import { placeKey } from '../countries';
import { findPlace } from '../findPlace';
import { centerOn, splitView, toCoordinates, type SitePin } from '../mapView';
import { formatCoordinates, parseCoordinates } from '../siteFormat';
import { visibleTiles } from '../mapTiles';
import { loadTiles, loadedNames } from '../useMapData';
import { ISLANDS } from '../map/islands';
import { project, type Coordinates, type Point } from '../projection';
import { formatTime } from '@/shared/utils/formatDate';
import { useGetSitesQuery } from '../sitesApi';
import type { Site } from '../types';
import { useMapView } from '../useMapView';
import '../../dcim.css';
import '../sites.css';

/** Levels are judged on the server every minute. */
const REFRESH_MS = 60_000;
/** Near enough to see which region a building picked from the list is in. */
const LOCATE_SCALE = 24;
/** Near enough to see a whole country, and the names of its cities. */
const COUNTRY_SCALE = 11;

/** Map units, about 1000 km: a site in Vietnam is this near to Hoang Sa or Truong Sa. */
const ISLAND_REACH = 25;

/** What the first view must hold: every site and, with a site in Vietnam, its two archipelagos. */
function withIslands(points: Point[]): Point[] {
  const islands = ISLANDS.map((group) => project(group));
  const isNear = points.some((point) => islands.some(({ x, y }) => Math.hypot(point.x - x, point.y - y) < ISLAND_REACH));
  return isNear ? [...points, ...islands] : points;
}

export default function SiteMapPage() {
  const { data: sites, error, isLoading, refetch, fulfilledTimeStamp } = useGetSitesQuery(undefined, {
    pollingInterval: REFRESH_MS,
  });
  const { data: rooms } = useGetDashboardRoomNamesQuery();
  const canPlace = usePermission('reference_data.import');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [group, setGroup] = useState<{ label: string; ids: Set<number> } | null>(null);
  /** The building being added (`site` null) or edited, and its position as typed or clicked. */
  const [editor, setEditor] = useState<{ site: Site | null; position: string } | null>(null);
  const panel = useRef<HTMLElement>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const points = useMemo(
    () => (sites ?? []).flatMap((site) => (site.coordinates ? [project(site.coordinates)] : [])),
    [sites],
  );
  /** Counts what moves the map or the pin, so a late answer does not turn the map away from it. */
  const turn = useRef(0);
  const setPosition = (position: string) => {
    turn.current += 1;
    setEditor((current) => current && { ...current, position });
  };
  const setDraft = (coordinates: Coordinates) => setPosition(formatCoordinates(coordinates));
  const { jumpTo, zoom, ...map } = useMapView(
    useMemo(() => withIslands(points), [points]),
    (point, view) => setDraft(toCoordinates(view, point)),
  );
  const selectedIds = useMemo(() => group?.ids ?? new Set(selectedId === null ? [] : [selectedId]), [group, selectedId]);
  // While a building is edited, the pin that is being placed stands for it.
  const shown = useMemo(() => (sites ?? []).filter((site) => site.id !== editor?.site?.id), [editor?.site?.id, sites]);
  const looseRooms = (rooms?.data ?? []).filter((room) => !room.location_info?.building);

  const locate = (site: Site) => {
    setGroup(null);
    setSelectedId(site.id);
    if (site.coordinates) lookAt(project(site.coordinates), LOCATE_SCALE);
  };
  const lookAt = (point: Point, scale: number) => jumpTo(centerOn(point, Math.max(map.view.scale, scale), map.size));
  const openEditor = (site: Site | null) => {
    setGroup(null);
    setSelectedId(null);
    setEditor({ site, position: formatCoordinates(site?.coordinates ?? null) });
    if (site?.coordinates) lookAt(project(site.coordinates), LOCATE_SCALE);
    else if (site) void lookAtPlace(site.city?.name ?? '', site.country?.name ?? '');
    panel.current?.focus();
  };
  /** Turns the map to a city: to its other buildings, else to its name on the map, else to its country. */
  const lookAtPlace = async (city: string, country: string) => {
    const mine = (turn.current += 1);
    const neighbour = sites?.find((site) => (
      city && site.coordinates && placeKey(site.city?.name ?? '') === placeKey(city) && placeKey(site.country?.name ?? '') === placeKey(country)
    ));
    if (neighbour?.coordinates) {
      lookAt(project(neighbour.coordinates), LOCATE_SCALE);
      return;
    }
    const place = findPlace(loadedNames(), city, country);
    if (!place) return;
    const view = centerOn(place.point, place.isCity ? LOCATE_SCALE : COUNTRY_SCALE, map.size);
    jumpTo(view);
    if (place.isCity || !city) return;
    await loadTiles(visibleTiles(view, map.size)); // smaller cities are named only there
    const town = findPlace(loadedNames(), city, country);
    if (town?.isCity && mine === turn.current) jumpTo(centerOn(town.point, LOCATE_SCALE, map.size));
  };
  const closeEditor = (savedId?: number) => {
    turn.current += 1;
    setEditor(null);
    if (savedId !== undefined) setSelectedId(savedId);
    panel.current?.focus();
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
          {...map} sites={shown} points={points} selectedIds={selectedIds}
          onPin={pickPin} onZoom={(factor) => zoom(factor)} onReset={() => { setGroup(null); jumpTo(null); }}
          draft={editor && { coordinates: parseCoordinates(editor.position), onChange: setDraft }}
        />
        {isLoading && <SiteMessage title="Loading buildings" />}
        {sites && (
          <aside ref={panel} className="site-panel" aria-label="Buildings" tabIndex={-1}>
            {editor ? (
              <SiteEditor
                key={editor.site?.id ?? 'new'} site={editor.site} sites={sites} position={editor.position}
                onPosition={setPosition} onLookAt={(city, country) => void lookAtPlace(city, country)} onClose={closeEditor}
              />
            ) : (
              <SitesPanel
                sites={sites} looseRooms={looseRooms} group={group} selectedId={selectedId} now={now}
                onLocate={locate} onEdit={canPlace ? openEditor : undefined}
                onAdd={canPlace ? () => openEditor(null) : undefined} onClearGroup={() => setGroup(null)}
              />
            )}
          </aside>
        )}
      </div>
    </main>
  );
}
