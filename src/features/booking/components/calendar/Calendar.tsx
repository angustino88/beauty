import { LeftOutlined, RightOutlined, SettingOutlined } from '@/shared/icons';
import type FullCalendar from '@fullcalendar/react';
import type { EventInput } from '@fullcalendar/core';
import { Button, Checkbox, Grid, Popover, Radio } from '@/components/ui/controls';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import dayjs, { type Dayjs } from 'dayjs';
import { useGetBookingBenchChoicesQuery } from '../../api';
import { benchColor } from '../../utils/benchColors';
import { benchSchedule, openings } from './schedule';
import styles from './Calendar.module.css';

type CalendarProps = {
  events: EventInput[];
  preferenceKey: string;
  benchIds: number[];
  scheduleReady: boolean;
  onSelect: (interval?: { benchId?: number; starts_at?: Dayjs; ends_at?: Dayjs }) => void;
  refetchBooking: () => void;
  onDatesSet: (range: { start: string; end: string }) => void;
  initialDate?: Date;
  focusEventId?: string;
};

const LazyCalendar = lazy(() => import('./FullCalendarInner'));
const views = {
  Month: ['dayGridMonth', 'listMonth'],
  Week: ['timeGridWeek', 'listWeek'],
  Day: ['timeGridDay', 'listDay'],
  List: ['listMonth', 'listMonth'],
} as const;
type View = keyof typeof views;

function readDisplay(key: string) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
    // "Resource Day" was folded into Day, which splits by bench on its own.
    const view = saved?.view === 'Resource Day' ? 'Day' : saved?.view;
    if (Object.hasOwn(views, view)) {
      return { view: view as View, work: saved.work === true, weekends: saved.weekends !== false };
    }
  } catch {
    /* Storage may be disabled. */
  }
  return { view: 'Week' as View, work: false, weekends: true };
}

export function Calendar({
  events,
  preferenceKey,
  benchIds,
  scheduleReady,
  onSelect,
  refetchBooking,
  onDatesSet,
  initialDate,
  focusEventId,
}: CalendarProps) {
  const [display, setDisplay] = useState(() => readDisplay(preferenceKey));
  const [linked, setLinked] = useState(!!focusEventId);
  const [owner, setOwner] = useState<string>();
  const [highlight, setHighlight] = useState(false);
  const [anchor, setAnchor] = useState(() => initialDate ?? new Date());
  const [range, setRange] = useState<{ start: string; end: string }>();
  const [title, setTitle] = useState<string>();
  const calendarRef = useRef<FullCalendar | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const { md } = Grid.useBreakpoint();
  const { data: choices } = useGetBookingBenchChoicesQuery({ hasComputing: true });
  const { view, work, weekends } = linked ? { view: 'Week' as const, work: false, weekends: true } : display;
  const calendarView = views[view][md ? 0 : 1];
  const timed = calendarView.startsWith('timeGrid');
  // Day shows one column per bench as soon as more than one bench is selected.
  const resource = calendarView === 'timeGridDay' && benchIds.length > 1;
  const showOpenings = highlight && timed && (resource || benchIds.length === 1);
  function change(patch: Partial<typeof display>) {
    const next = { view, work, weekends, ...patch };
    setLinked(false);
    setDisplay(next);
    try {
      localStorage.setItem(preferenceKey, JSON.stringify(next));
    } catch {
      /* In-memory only. */
    }
  }

  useEffect(() => {
    if (resource && scroll.current) {
      scroll.current.scrollTop = work ? 0 : Math.max(0, dayjs().hour() - 2) * 56;
    }
  }, [resource, work, benchIds.length]);

  function navigate(direction: number) {
    const api = calendarRef.current?.getApi();
    if (!api) return;
    if (!direction) api.today();
    else if (direction < 0) api.prev();
    else api.next();
  }

  function renderGrid(id?: number, index = 0) {
    const primary = index === 0;
    const single = id ?? (benchIds.length === 1 ? benchIds[0] : undefined);
    const busy = single ? benchSchedule(events, single) : events;
    const visible = (id ? busy : events).filter(
      (e) => !owner || e.extendedProps?.isDowntime || e.classNames?.includes('lm-event-' + owner),
    );
    const free =
      showOpenings && single && range && scheduleReady ? openings(busy, range.start, range.end) : [];
    const bench = choices?.find((b) => b.id === id);
    return (
      <div
        key={id ?? 'standard'}
        className={resource ? styles.resourceColumn : undefined}
        style={id ? ({ '--lm-bench': benchColor(benchIds, id) } as React.CSSProperties) : undefined}
      >
        {id && (
          <div className={styles.resourceLabel} title={[bench?.sku, bench?.name].filter(Boolean).join(' · ')}>
            <i className={styles.benchDot} />
            <strong>{bench?.sku ?? 'Bench #' + id}</strong>
            {bench?.name && <span>{bench.name}</span>}
          </div>
        )}
        <LazyCalendar
          key={primary ? calendarView : anchor.toISOString()}
          calendarRef={primary ? calendarRef : undefined}
          resource={resource}
          view={calendarView}
          events={[...visible, ...free]}
          setTitle={primary ? setTitle : () => {}}
          onSelect={(interval) => onSelect({ ...interval, benchId: single })}
          refetchBooking={refetchBooking}
          onDatesSet={
            primary
              ? (next) => {
                  const date = calendarRef.current?.getApi().getDate();
                  if (date) setAnchor(date);
                  setRange(next);
                  onDatesSet(next);
                }
              : undefined
          }
          initialDate={anchor}
          onDayClick={
            primary && view !== 'Day'
              ? (date) => {
                  setAnchor(date);
                  change({ view: 'Day' });
                }
              : undefined
          }
          focusEventId={linked ? focusEventId : undefined}
          weekends={resource || view === 'Day' || weekends}
          slotMinTime={work && timed ? '08:00:00' : '00:00:00'}
          slotMaxTime={work && timed ? '18:00:00' : '24:00:00'}
        />
      </div>
    );
  }
  const options = (
    <div className={styles.options}>
      <Checkbox checked={work} onChange={(e) => change({ work: e.target.checked })}>
        Working hours (8 AM–6 PM)
      </Checkbox>
      <Checkbox checked={weekends} onChange={(e) => change({ weekends: e.target.checked })}>
        Show weekends in week and month
      </Checkbox>
    </div>
  );
  return (
    <>
      <div className={styles.calendarHeader}>
        <div className={styles.calendarTools}>
          <Button onClick={() => navigate(0)}>
            Today
          </Button>
          <div className={styles.bookingKey} role="group" aria-label="Booking owner">
            {['mine', 'other'].map((key) => (
              <button
                type="button"
                key={key}
                className={'lm-tone-' + key}
                aria-pressed={owner === key}
                onClick={() => setOwner(owner === key ? undefined : key)}
              >
                {key === 'mine' ? 'Mine' : 'Others'}
              </button>
            ))}
            {timed && benchIds.length > 0 && (
              <button
                type="button"
                className={styles.available}
                aria-pressed={showOpenings}
                onClick={() => {
                  if (!showOpenings && benchIds.length > 1 && !resource) change({ view: 'Day' });
                  setHighlight(!showOpenings);
                }}
              >
                Availability
              </button>
            )}
          </div>
        </div>
        <div className={styles.calendarTitle}>
          <Button
            aria-label="Previous date range"
            icon={<LeftOutlined />}
            shape="circle"
            onClick={() => navigate(-1)}
          />
          <h2>{title}</h2>
          <Button
            aria-label="Next date range"
            icon={<RightOutlined />}
            shape="circle"
            onClick={() => navigate(1)}
          />
        </div>
        <div className={styles.calendarViewbar}>
          <Radio.Group
            value={view}
            onChange={(e) => {
              change({ view: e.target.value });
              setHighlight(false);
            }}
          >
            {Object.keys(views).map((key) => (
              <Radio.Button key={key} value={key}>
                {key}
              </Radio.Button>
            ))}
          </Radio.Group>
          <Popover trigger="click" content={options} placement="bottomRight">
            <Button aria-label="Calendar settings" icon={<SettingOutlined />} size="small" />
          </Popover>
        </div>
      </div>
      {benchIds.length === 0 && (
        <div role="status" className="tw:my-2 tw:text-sm tw:text-text-secondary">
          No bench selected. Choose one or more benches above to see their bookings.
        </div>
      )}
      {showOpenings && !!benchIds.length && (
        <div role="status" className={styles.hint}>
          {scheduleReady && range
            ? 'Green shading marks open time. Drag to select a time range.'
            : 'Availability unconfirmed. Check the schedule before booking.'}
        </div>
      )}
      <div ref={scroll} className={styles.calendarSurface + (resource ? ' ' + styles.resources : '')}>
        <Suspense fallback={null}>
          {resource ? benchIds.map(renderGrid) : renderGrid()}
        </Suspense>
      </div>
    </>
  );
}
