import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { Link } from 'react-router-dom';
import type { ColumnsType } from '@/components/ui/controls';
import type { SortOrder } from '@/components/ui/controls';
import { Tooltip } from '@/components/ui/controls';
import { DocKey } from '@/shared/components/DocKey';
import type { ServiceDeskTicket, ServiceDeskUserRef } from '../types';
import { getTicketStatusMeta } from '../ticketPresentation';
import {
  TicketPriorityBadge,
  TicketSlaBadge,
  TicketStatusBadge,
  TicketTypeBadge,
  TicketUserChip,
} from './TicketBadges';
import styles from './ServiceDeskTickets.module.css';

const DATETIME_FORMAT = 'YYYY-MM-DD HH:mm:ss';
const SHORT_DATE_FORMAT = 'DD MMM YYYY';
dayjs.extend(relativeTime);

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const readUserObject = (value: unknown): ServiceDeskUserRef | string | null => {
  if (typeof value === 'string') return value;
  if (!isObject(value)) return null;
  return value as ServiceDeskUserRef;
};

/** Columns the queue can sort by, keyed by the API `ordering` field. */
export const SORTABLE_COLUMNS = {
  key: 'number',
  priority: 'priority',
  due_date: 'due_date',
  created: 'created_at',
  updated: 'last_activity_at',
} as const;
export type SortField = (typeof SORTABLE_COLUMNS)[keyof typeof SORTABLE_COLUMNS];
export interface QueueSort {
  field: SortField;
  order: 'ascend' | 'descend';
}

export function buildServiceDeskQueueColumns(
  queueSearch = '',
  compact = false,
  sort?: QueueSort,
): ColumnsType<ServiceDeskTicket> {
  // Sorting happens on the server; the column only shows and reports the order.
  const sortable = (field: SortField) => ({
    sorter: true,
    sortDirections: ['ascend', 'descend'] as SortOrder[],
    sortOrder: (sort?.field === field ? sort.order : null) as SortOrder,
  });
  if (compact) {
    return [{
      title: 'Ticket',
      key: 'ticket',
      render: (_, ticket) => (
        <div className={styles.compactTicket}>
          <span className={styles.compactKey}>{ticket.key}</span>
          <Link
            className={styles.subjectLink}
            to={`/service-desk/${encodeURIComponent(ticket.key)}`}
            state={{ queueSearch }}
          >
            {ticket.subject || 'Untitled ticket'}
          </Link>
          <div className={styles.subjectMeta}>
            <TicketStatusBadge status={ticket.status} />
            <TicketPriorityBadge priority={ticket.priority} />
            {ticket.ticket_type && <TicketTypeBadge ticketType={ticket.ticket_type} />}
            <TicketSlaBadge sla={ticket.sla} status={ticket.status} />
          </div>
          <TicketUserChip user={readUserObject(ticket.assignee)} emptyLabel="Unassigned" />
        </div>
      ),
    }];
  }

  return [
    {
      title: 'Key',
      dataIndex: 'key',
      key: 'key',
      ...sortable('number'),
      align: 'left',
      width: 130,
      render: (value: string, record) => {
        const ticketKey = value || record.key;
        if (!ticketKey) return '–';
        return (
          <DocKey
            value={ticketKey}
            state={{ queueSearch }}
            to={`/service-desk/${encodeURIComponent(ticketKey)}`}
          />
        );
      },
    },
    {
      title: 'Subject',
      key: 'summary',
      align: 'left',
      minWidth: 280,
      render: (_, record) => {
        const ticketKey = record.key;
        const subjectText = record.subject || 'Untitled ticket';
        const labels = record.labels ?? [];

        return (
          <div className={styles.subjectCell}>
            {ticketKey ? (
              <Link
                className={styles.subjectLink}
                state={{ queueSearch }}
                to={`/service-desk/${encodeURIComponent(ticketKey)}`}
              >
                {subjectText}
              </Link>
            ) : (
              <span className={styles.subjectLink}>{subjectText}</span>
            )}
            <div className={styles.subjectMeta}>
              {record.ticket_type && <TicketTypeBadge ticketType={record.ticket_type} />}
              {record.team?.name && <span>· Team: {record.team.name}</span>}
              <TicketSlaBadge sla={record.sla} status={record.status} />
              {labels.slice(0, 3).map((label) => (
                <span key={label} className={styles.labelPill}>
                  {label}
                </span>
              ))}
              {labels.length > 3 && (
                <span className={styles.labelPill}>+{labels.length - 3}</span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Status',
      key: 'status',
      align: 'left',
      width: 155,
      render: (_, record) => {
        const s = record.status;
        const systemState =
          isObject(s) && 'system_state' in s && typeof s.system_state === 'string'
            ? s.system_state
            : undefined;
        return <TicketStatusBadge status={s} systemState={systemState} />;
      },
    },
    {
      title: 'Priority',
      key: 'priority',
      ...sortable('priority'),
      align: 'left',
      width: 130,
      render: (_, record) => <TicketPriorityBadge priority={record.priority} />,
    },
    {
      title: 'Category',
      key: 'category',
      align: 'left',
      width: 145,
      render: (_, record) =>
        record.category?.name ? (
          <span className={styles.categoryChip}>{record.category.name}</span>
        ) : (
          '–'
        ),
    },
    {
      title: 'Requester',
      key: 'requester',
      align: 'left',
      width: 165,
      render: (_, record) => {
        const user = readUserObject(record.requester);
        return <TicketUserChip user={user} emptyLabel="–" />;
      },
    },
    {
      title: 'Assignee',
      key: 'assignee',
      align: 'left',
      width: 165,
      render: (_, record) => {
        const user = readUserObject(record.assignee);
        return <TicketUserChip user={user} emptyLabel="Unassigned" />;
      },
    },
    {
      title: 'Due date',
      key: 'due_date',
      ...sortable('due_date'),
      align: 'left',
      width: 135,
      render: (_, record) => {
        const dueDate = record.due_date;
        if (!dueDate || !dayjs(dueDate).isValid()) return '–';
        const parsed = dayjs(dueDate);
        const statusMeta = getTicketStatusMeta(record.status);
        const today = dayjs().startOf('day');
        const isOverdue = !statusMeta.isTerminal && parsed.isBefore(today, 'day');
        const isDueSoon = !statusMeta.isTerminal && !isOverdue && parsed.diff(today, 'day') <= 2;
        const formatted = parsed.format(SHORT_DATE_FORMAT);
        const isoDate = parsed.format('YYYY-MM-DD');

        if (isOverdue) {
          return (
            <Tooltip title={`Overdue · ${isoDate}`}>
              <span className={styles.dueOverdue}>{formatted}</span>
            </Tooltip>
          );
        }
        if (isDueSoon) {
          return (
            <Tooltip title={`Due soon · ${isoDate}`}>
              <span className={styles.dueSoon}>{formatted}</span>
            </Tooltip>
          );
        }
        return (
          <Tooltip title={isoDate}>
            <span>{formatted}</span>
          </Tooltip>
        );
      },
    },
    {
      title: 'Created',
      key: 'created',
      ...sortable('created_at'),
      align: 'left',
      width: 140,
      render: (_, record) => {
        const created = record.created_at;
        if (!created || !dayjs(created).isValid()) return '–';
        return (
          <Tooltip title={dayjs(created).format(DATETIME_FORMAT)}>
            <span>{dayjs(created).format(SHORT_DATE_FORMAT)}</span>
          </Tooltip>
        );
      },
    },
    {
      title: 'Updated',
      key: 'updated',
      ...sortable('last_activity_at'),
      align: 'left',
      width: 140,
      render: (_, record) => {
        const updatedAt = record.last_activity_at ?? record.updated_at;
        if (!updatedAt || !dayjs(updatedAt).isValid()) return '–';
        return (
          <Tooltip title={dayjs(updatedAt).format(DATETIME_FORMAT)}>
            <span>{dayjs(updatedAt).fromNow()}</span>
          </Tooltip>
        );
      },
    },
  ];
}

export const buildServiceDeskTicketColumns = buildServiceDeskQueueColumns;
