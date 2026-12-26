import FullCalendar from '@fullcalendar/react';
import type { DayCellMountArg, EventContentArg, EventInput, FormatterInput } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import listPlugin from '@fullcalendar/list';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { cloneElement, type Dispatch, type RefObject, type SetStateAction, useState } from 'react';
import styles from './Calendar.module.css';
import dayjs, { type Dayjs } from 'dayjs';
import { Popover } from '@/components/ui/controls';
import { UserAvatar } from '@/shared/components/UserAvatar';
import { EventDetailModal } from './EventDetailModal';
import { DowntimeEventDetail, type DowntimeEventInfo } from './DowntimeEventDetail';
import { ExclamationCircleOutlined, ToolOutlined } from '@/shared/icons';
import { DATE_FORMAT } from '@/shared/utils/booking';
import type { BenchBookingItem } from '../../types';

// One 24-hour time format for the time axis and its events ("13:00"), as in the rest of the app.
const CALENDAR_TIME_FORMAT: FormatterInput = { hour: '2-digit', minute: '2-digit', hour12: false };

/** The hours scroll inside the calendar: a focusable first day lets the keyboard scroll them without bookings too. */
const focusableFirstDay = ({ el, date, view }: DayCellMountArg) => {
  if (el.classList.contains('fc-timegrid-col') && date.getTime() === view.activeStart.getTime()) el.tabIndex = 0;
};

type CalendarEventContentProps = {
  arg: EventContentArg;
  refetchBooking: () => void;
  focused?: boolean;
  onFocusClosed?: () => void;
};

const CalendarEventContent = ({ arg, refetchBooking, focused = false, onFocusClosed }: CalendarEventContentProps) => {
  const { timeText, event, view } = arg;
  const creator = event.extendedProps?.creator as string | undefined;
  const creatorLabel = event.classNames.includes('lm-event-mine') ? 'You' : creator;
  const creatorUsername = event.extendedProps?.creatorUsername as string | undefined;
  const hoverTitle = event.title;
  const isMonthView = view.type === 'dayGridMonth';
  const isListView = view.type.startsWith('list');
  const durationMinutes = event.start && event.end
    ? dayjs(event.end).diff(dayjs(event.start), 'minute')
    : 0;
  const isCompactEvent = !event.allDay && durationMinutes <= 45;
  const compactTimeText = event.start ? dayjs(event.start).format('HH:mm') : timeText;
  const showCreator = durationMinutes >= 90;
  const benchColor = event.extendedProps?.benchColor as string | undefined;
  const benchSku = event.extendedProps?.benchSku as string | undefined;
  const benchDot = benchColor
    ? <i className={styles.benchDot} style={{ background: benchColor }} title={benchSku} aria-label={benchSku} />
    : null;

  const content = isMonthView ? (
    <div className={styles.monthEvent}>
      {benchDot}
      {timeText && <span className={styles.monthEventTime}>{timeText}</span>}
      <span className={styles.monthEventTitle}>{event.title}</span>
    </div>
  ) : isListView ? (
    <div className={styles.listEventContent}>
      <span className={styles.listEventTitle}>
        {benchDot && <>{benchDot}{' '}<span className={styles.listBench}>{benchSku}</span>{' · '}</>}
        {event.title}
      </span>
      {creator && (
        <span className={styles.creatorBadge} title={creator}>
          <UserAvatar size={18} username={creatorUsername} displayName={creator} />
          <span className={styles.creatorName}>{creatorLabel}</span>
        </span>
      )}
    </div>
  ) : isCompactEvent ? (
    <div className={styles.compactTimeGridEvent} title={`${benchSku ? `${benchSku} · ` : ''}${timeText} ${hoverTitle}`}>
      {benchDot}
      {compactTimeText && <span className={styles.compactEventTime}>{compactTimeText}</span>}
      <span className={styles.compactEventTitle}>{event.title}</span>
    </div>
  ) : (
    <div className={styles.timeGridEvent}>
      {benchColor && benchSku && (
        <span className={styles.benchLabel}>
          <i className={styles.benchDot} style={{ background: benchColor }} aria-hidden="true" />
          {benchSku}
        </span>
      )}
      {timeText && <span className={styles.timeGridEventTime}>{timeText}</span>}
      <span className={styles.timeGridEventTitle} title={hoverTitle}>{event.title}</span>
      {creator && showCreator && (
        <span className={styles.timeGridEventCreator} title={creator}>
          <UserAvatar size={16} username={creatorUsername} displayName={creator} />
          <span className={styles.creatorText}>{creatorLabel}</span>
        </span>
      )}
    </div>
  );

  // A list row is as wide as the calendar, so nothing fits beside it.
  const detailsPlacement = isListView ? 'bottomLeft' : 'right';

  if (event.extendedProps?.isDowntime) {
    const props = event.extendedProps as DowntimeEventInfo;
    const outOfService = props.conditionValue === 'out_of_service';
    const icon = outOfService ? <ExclamationCircleOutlined /> : <ToolOutlined />;
    const timeLabel = props.openEnded
      ? `${compactTimeText} · until resolved`
      : timeText;
    const downtimeContent = isMonthView || isListView || isCompactEvent ? (
      <div className={styles.downtimeEventCompact}>
        <span className={styles.downtimeIcon}>{icon}</span>
        <span className={styles.downtimeTitle}>{event.title}</span>
        {!isListView && <span className={styles.downtimeTime}>{compactTimeText}</span>}
      </div>
    ) : (
      <div className={styles.downtimeEvent}>
        <span className={styles.downtimeTitleRow}>
          <span className={styles.downtimeIcon}>{icon}</span>
          <span className={styles.downtimeTitle}>{event.title}</span>
        </span>
        {props.reason && <span className={styles.downtimeReason}>{props.reason}</span>}
        <span className={styles.downtimeTime}>{timeLabel}</span>
      </div>
    );

    return (
      <Popover
        trigger={['hover', 'focus']}
        placement={detailsPlacement}
        styles={{ container: { padding: 0 } }}
        content={<DowntimeEventDetail info={{ ...props, start: event.start, end: event.end }} />}
      >
        {cloneElement(downtimeContent, { tabIndex: 0 })}
      </Popover>
    );
  }

  return (
    <Popover
      // Opened from a link to this booking: show its details straight away.
      trigger={['hover', 'focus']}
      defaultOpen={focused}
      onOpenChange={(open) => {
        if (!open && focused) onFocusClosed?.();
      }}
      styles={{ container: { padding: 0 } }}
      content={(
        <EventDetailModal
          refetchBooking={refetchBooking}
          eventId={event.id}
          listedBooking={event.extendedProps?.booking as BenchBookingItem | undefined}
        />
      )}
      placement={detailsPlacement}
    >
      {cloneElement(content, { tabIndex: 0, 'aria-label': [timeText, event.title, creatorLabel].filter(Boolean).join(', ') })}
    </Popover>
  );
};

type CustomizedFullCalendarProps = {
  resource?: boolean;
  calendarRef?: RefObject<FullCalendar | null>;
  view: string;
  events: EventInput[];
  onClickEvent?: (event: EventInput) => void;
  setTitle: Dispatch<SetStateAction<string | undefined>>;
  onSelect: (timeInterval?: {
    starts_at?: Dayjs;
    ends_at?: Dayjs;
  }) => void;
  refetchBooking: () => void;
  onDatesSet?: (range: { start: string; end: string }) => void;
  initialDate?: Date;
  focusEventId?: string;
  /** Day headers (week) and day numbers (month) open that date in Day. */
  onDayClick?: (date: Date) => void;
  [key: string]: unknown;
};

const CustomizedFullCalendar = ({
  calendarRef,
  view,
  events,
  onClickEvent,
  setTitle,
  onSelect,
  refetchBooking,
  onDatesSet,
  initialDate,
  focusEventId,
  resource,
  onDayClick,
  ...props
}: CustomizedFullCalendarProps) => {
  // The linked booking's details open once; after they close, refetches do not reopen them.
  const [pendingFocusId, setPendingFocusId] = useState(focusEventId);
  return (
    <FullCalendar
      {...props}
      eventClassNames={arg => arg.event.display === 'background' ? [] : [styles.eventlist]}
      allDaySlot={!resource}
      dayHeaders={!resource}
      ref={calendarRef}
      plugins={[interactionPlugin, timeGridPlugin, dayGridPlugin, listPlugin]}
      height={resource || view.startsWith('list') ? 'auto' : '65vh'}
      initialView={view}
      initialDate={initialDate}
      slotEventOverlap={false}
      eventMaxStack={3}
      headerToolbar={false}
      eventClick={onClickEvent}
      slotLabelFormat={CALENDAR_TIME_FORMAT}
      eventTimeFormat={CALENDAR_TIME_FORMAT}
      timeZone="local"
      dayCellDidMount={focusableFirstDay}
      datesSet={(info) => {
        setTitle(info.view.title);
        onDatesSet?.({
          start: dayjs(info.start).format(DATE_FORMAT),
          end: dayjs(info.end).format(DATE_FORMAT),
        });
      }}
      navLinks={!!onDayClick}
      navLinkDayClick={(date) => onDayClick?.(date)}
      nowIndicator={true}
      firstDay={1}
      scrollTime={dayjs(initialDate).subtract(initialDate ? 1 : 2, 'hour').format('HH') + ':00:00'}
      events={events}
      eventMinHeight={20}
      eventContent={(arg) => arg.event.display === 'background' ? null : (
        <CalendarEventContent
          arg={arg}
          refetchBooking={refetchBooking}
          focused={!!pendingFocusId && arg.event.id === pendingFocusId}
          onFocusClosed={() => setPendingFocusId(undefined)}
        />
      )}
      selectable={true}
      select={(info) =>
        onSelect({
          starts_at: dayjs(info.startStr),
          ends_at: dayjs(info.endStr),
        })
      }
    />
  );
};

export default CustomizedFullCalendar;
