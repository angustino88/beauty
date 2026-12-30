import { Image, Tooltip, Typography } from '@/components/ui/controls';
import {
  DesktopOutlined,
  EnvironmentOutlined,
  GlobalOutlined,
  HddOutlined,
  LaptopOutlined,
  TagOutlined,
  ThunderboltOutlined,
  UserOutlined,
} from '@/shared/icons';
import { useState, useEffect } from 'react';
import { isCurrentlyBooked } from '../../types';
import type { DashboardBench, DashboardBenchDetail, DashboardComputer, DashboardDetailComputer } from '../../types';
import { MappingVisualization } from '@/features/spaces/mapping/components/MappingVisualization';
import { useGetBenchMappingQuery } from '@/features/spaces/mapping/api';
import dayjs from 'dayjs';
import { LabStatus } from '@/components/display/LabStatus';
import styles from './InfoModal.module.css';

/** "45 min", "3 h 20 min", "2 d 4 h": precise enough to read at a glance next to the status. */
function formatElapsed(since: string, now: dayjs.Dayjs = dayjs()): string {
  const total = Math.max(0, now.diff(dayjs(since), 'minute'));
  if (total < 1) return '< 1 min';
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const mins = total % 60;
  if (days > 0) return hours ? `${days} d ${hours} h` : `${days} d`;
  if (hours > 0) return mins ? `${hours} h ${mins} min` : `${hours} h`;
  return `${mins} min`;
}

/** Time since `since`, refreshed every minute while shown; null when there is no start time. */
function useElapsed(since: string | null | undefined): string | null {
  const [now, setNow] = useState(() => dayjs());
  useEffect(() => {
    if (!since) return undefined;
    const id = setInterval(() => setNow(dayjs()), 60_000);
    return () => clearInterval(id);
  }, [since]);
  return since && dayjs(since).isValid() ? formatElapsed(since, now) : null;
}

/** A computer's status and, while it is offline or inactive, for how long. */
function ComputerStatus({ computer, booked }: { computer: DashboardDetailComputer | null; booked: boolean }) {
  const status = (computer?.activity_status || 'unknown').toLowerCase();
  // Only offline and inactive have a meaningful start: how long the bench has been unreachable or idle.
  const since = status === 'offline' || status === 'inactive' ? computer?.status_started_at : null;
  const elapsed = useElapsed(since);
  return (
    <div className={styles.statusMeta} data-status={status}>
      <span>Status</span>
      <LabStatus labStatus={status} isBooked={booked} fit />
      {elapsed && since && (
        <Tooltip title={`${status === 'offline' ? 'Offline' : 'Inactive'} since ${dayjs(since).format('DD MMM YYYY, HH:mm')}`}>
          <small aria-label={`${status} for ${elapsed}`}>{elapsed}</small>
        </Tooltip>
      )}
    </div>
  );
}

/** Who is connected to a computer, and from where. */
function RemoteSession({ live }: { live?: DashboardComputer | null }) {
  return (
    <div className={styles.activityFlow}>
      <div><UserOutlined /><span>Remote user<strong>{live?.remote_user ? <Tooltip placement="top" title={live.remote_user_display_name}><span className={styles.remoteUserValue}>{live.remote_user}</span></Tooltip> : '–'}</strong></span></div>
      <div><LaptopOutlined /><span>Remote computer<strong>{live?.remote_computer ? <Tooltip placement="top" title={live.remote_computer}><span>{live.remote_computer}</span></Tooltip> : '–'}</strong></span></div>
      <div><GlobalOutlined /><span>Remote IP<strong>{live?.remote_ip ? <Tooltip placement="top" title={live.remote_ip}><span>{live.remote_ip}</span></Tooltip> : '–'}</strong></span></div>
    </div>
  );
}

interface InfoModalProps {
  data: DashboardBenchDetail;
  /** The dashboard row of the same bench: it carries the computer's IP and the live remote session. */
  row?: DashboardBench;
}

export default function InfoModal({ data, row }: InfoModalProps) {
  const booked = isCurrentlyBooked(data.current_booking);
  // The same mapping the Mapping page shows (room, station, bench, equipment with their real
  // categories, licenses on the equipment that holds them), not one rebuilt from dashboard fields.
  const { data: mappingRow, isFetching: mappingLoading } = useGetBenchMappingQuery(data.id, { skip: !data.id });
  // With several computers, status, IP and remote session belong to each one: a section per computer shows them.
  const several = data.computers.length > 1;
  const live = row?.computing;
  const hasRemoteActivity = Boolean(live?.remote_user || live?.remote_computer || live?.remote_ip);
  const locationName = [data.location?.room_name, data.location?.station_name].filter(Boolean).join(' - ');

  return (
    <div className={styles.modalContent}>
      <div className={styles.deviceHero}>
        <div className={styles.deviceVisual}>
          {data.image_url ? (
            <Image src={data.image_url} alt={data.name} preview={{ mask: 'View image' }} />
          ) : (
            <div className={styles.deviceFallback}>
              <DesktopOutlined />
              <span>{several ? `${data.computers.length} computers` : data.computing?.name || 'Lab device'}</span>
            </div>
          )}
          <div className={styles.visualCaption}>{data.sku || 'No SKU assigned'}</div>
        </div>
        <div className={styles.deviceIdentity}>
          <div className={styles.titleLine}>
            <div className={styles.titleIdentity}>
              <Typography.Text className={styles.eyebrow}>{data.bench_group?.name || 'Ungrouped bench'}</Typography.Text>
              <Typography.Title level={3}>{data.name || 'Unnamed bench'}</Typography.Title>
            </div>
            {!several && <ComputerStatus computer={data.computing} booked={booked} />}
          </div>
          <div className={styles.quickFacts}>
            {data.bench_type?.name && (
              <div><TagOutlined /><span>Bench type<strong>{data.bench_type.name}</strong></span></div>
            )}
            {several ? (
              <div><LaptopOutlined /><span>Computers<strong>{data.computers.length}</strong></span></div>
            ) : (
              <>
                <div><LaptopOutlined /><span>Computer<strong>{data.computing?.name || '–'}</strong></span></div>
                <div><GlobalOutlined /><span>IP address<strong>{live?.ip_address || '–'}</strong></span></div>
              </>
            )}
            <div className={several && data.bench_type?.name ? styles.wideFact : undefined}><EnvironmentOutlined /><span>Location<strong>{data.documentation_url ? <a href={data.documentation_url} target="_blank" rel="noreferrer">{locationName || 'Open map'}</a> : locationName || '–'}</strong></span></div>
          </div>
          {data.description && <div className={styles.remark}>{data.description}</div>}
        </div>
      </div>

      {several ? (
        data.computers.map((computer) => {
          const session = row?.computers.find((item) => item.id === computer.id);
          return (
            <section key={computer.id} className={styles.activityStrip} aria-label={computer.name || 'Computer'}>
              <div className={styles.computerHeading}>
                <div className={styles.sectionHeading}>
                  <span className={styles.headingIcon}><LaptopOutlined /></span>
                  <div><strong>{computer.name || 'Unnamed computer'}</strong><span>{session?.ip_address || 'No IP address'}</span></div>
                </div>
                <ComputerStatus computer={computer} booked={booked} />
              </div>
              <RemoteSession live={session} />
            </section>
          );
        })
      ) : (
        <section className={styles.activityStrip}>
          <div className={styles.sectionHeading}>
            <span className={styles.headingIcon}><ThunderboltOutlined /></span>
            <div><strong>Live activity</strong><span>{hasRemoteActivity ? 'Remote session detected' : 'No remote session'}</span></div>
          </div>
          <RemoteSession live={live} />
        </section>
      )}

      <section className={styles.inventorySection}>
        <div className={styles.inventoryHeading}>
          <div className={styles.sectionHeading}>
            <span className={styles.headingIcon}><HddOutlined /></span>
            <div><strong>Connected equipment</strong><span>Equipment mapping for this lab</span></div>
          </div>
        </div>
        <MappingVisualization
          rows={mappingRow ? [mappingRow] : []}
          loading={mappingLoading && !mappingRow}
          page={1}
          pageSize={1}
          total={mappingRow ? 1 : 0}
          onPageChange={() => undefined}
          showPagination={false}
          compact
          selectedDeviceType="lab"
          selectedDeviceId={data.id}
        />
      </section>
    </div>
  );
}
