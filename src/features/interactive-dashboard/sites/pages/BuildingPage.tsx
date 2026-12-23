import { useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getApiErrorMessage } from '@/shared/notifications';
import { roomPath } from '../../utils/roomPath';
import { FloorPicker, FloorView } from '../FloorStack';
import { CapacityMeters, LevelBadge, SiteHeader, SiteMessage } from '../SiteParts';
import { planBuilding } from '../floorLayout';
import { alarmLabel, countLabel, floorKey, initialFloor, roomLabel, siteTime } from '../siteFormat';
import { useGetSiteQuery } from '../sitesApi';
import type { SiteFloor, SiteRoom } from '../types';
import '../../dcim.css';
import '../sites.css';

const REFRESH_MS = 60_000;
const MAP = '/dashboard/map';

function RoomRow({ room }: { room: SiteRoom }) {
  const climate = [
    room.temperature_c !== null && `${room.temperature_c.toFixed(1)} °C`,
    room.humidity_percent !== null && `${Math.round(room.humidity_percent)}% humidity`,
  ].filter(Boolean).join(', ');
  return (
    <li className="site-card" data-level={room.level.value}>
      <div className="site-card-head">
        <Link to={roomPath(room)}>{roomLabel(room)}</Link>
        <LevelBadge level={room.level.value} />
      </div>
      <p>{[room.rack_count ? countLabel(room.rack_count, 'rack') : 'No racks', climate || 'No climate reading'].join(' · ')}</p>
      <CapacityMeters row={room} />
    </li>
  );
}

export default function BuildingPage() {
  const id = Number(useParams<{ buildingId: string }>().buildingId);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { currentData: site, error, isFetching, refetch } = useGetSiteQuery(id, { pollingInterval: REFRESH_MS, skip: !id });
  const plan = useMemo(() => planBuilding(site?.floors ?? []), [site]);
  const floor = initialFloor(site?.floors ?? [], params.get('floor'), Number(params.get('room')) || null);
  const select = (next: SiteFloor) => setParams({ floor: floorKey(next) }, { replace: true });

  if (!site) {
    const isMissing = !id || (error && 'status' in error && error.status === 404);
    return (
      <main className="dcim-dashboard site-page">
        <SiteHeader back={MAP} trail={[{ label: 'Site map', to: MAP }, { label: 'Building' }]} />
        {isMissing ? (
          <SiteMessage title="This building does not exist"><Link to={MAP}>Go to the site map</Link></SiteMessage>
        ) : error && !isFetching ? (
          <SiteMessage title="The building could not be loaded">
            <p>{getApiErrorMessage(error, 'Check the connection and try again.')}</p>
            <button type="button" onClick={() => void refetch()}>Try again</button>
          </SiteMessage>
        ) : (
          <SiteMessage title="Loading building" />
        )}
      </main>
    );
  }

  const time = siteTime(site.timezone, new Date());
  return (
    <main className="dcim-dashboard site-page">
      <SiteHeader
        back={MAP}
        trail={[
          { label: 'Site map', to: MAP },
          ...(site.country ? [{ label: site.country.name, to: MAP }] : []),
          { label: site.name },
        ]}
      >
        {error && <span>Not up to date</span>}
        {time && <span>{time} local time</span>}
      </SiteHeader>
      <div className="site-body">
        {floor ? (
          <div className="site-building">
            <FloorPicker plan={plan} selected={floor} onSelect={select} />
            <figure>
              <FloorView plan={plan} selected={floor} onOpen={(room) => navigate(roomPath(room))} />
              <figcaption>
                Schematic: rooms have their recorded size, but their position on the floor is not recorded.
                {floor.rooms.some((room) => !room.length_m || !room.width_m) && ' Dashed rooms have no recorded size.'}
              </figcaption>
            </figure>
          </div>
        ) : (
          <SiteMessage title="No rooms yet"><p>Assign rooms to this building to see its floors.</p></SiteMessage>
        )}
        <aside className="site-panel" aria-label="Floors and rooms">
          <div className="site-panel-head">
            <h2>{site.name}</h2>
            <LevelBadge level={site.level.value} />
          </div>
          <p>{[site.address, site.city?.name].filter(Boolean).join(', ') || 'No address recorded'}</p>
          <p>{alarmLabel(site)}</p>
          <CapacityMeters row={site} />
          {floor && (
            <>
              <h3>Floors</h3>
              <div className="site-floors" role="group" aria-label="Floors">
                {site.floors.map((row) => (
                  <button key={floorKey(row)} type="button" aria-pressed={row === floor} data-level={row.level.value} onClick={() => select(row)}>
                    <span>{row.name}</span>
                    <small>{countLabel(row.rooms.length, 'room')}</small>
                  </button>
                ))}
              </div>
              <h3>Rooms on {floor.name}</h3>
              <ul>{floor.rooms.map((room) => <RoomRow key={room.id} room={room} />)}</ul>
            </>
          )}
        </aside>
      </div>
    </main>
  );
}
