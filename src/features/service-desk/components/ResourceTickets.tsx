import { useState } from 'react';
import { LifeBuoy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Empty, type ColumnsType } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { DocKey } from '@/shared/components/DocKey';
import type { ResourceTypeEnum } from '@/shared/api/generated/api';
import { InlineAlert } from '@/shared/notifications';
import { formatDate } from '@/shared/utils/formatDate';
import { useGetServiceDeskTicketsQuery } from '../api';
import type { ServiceDeskTicket } from '../types';
import { TicketPriorityBadge, TicketStatusBadge } from './TicketBadges';
import styles from './ResourceTickets.module.css';

const PAGE_SIZE = 5;

const ticketPath = (ticket: ServiceDeskTicket) => `/service-desk/${encodeURIComponent(ticket.key)}`;

const COLUMNS: ColumnsType<ServiceDeskTicket> = [
  { title: 'Key', key: 'key', width: 130, render: (_, ticket) => <DocKey value={ticket.key} to={ticketPath(ticket)} /> },
  {
    title: 'Subject',
    key: 'subject',
    render: (_, ticket) => <Link className={styles.subject} to={ticketPath(ticket)}>{ticket.subject}</Link>,
  },
  { title: 'Status', key: 'status', width: 130, render: (_, ticket) => <TicketStatusBadge status={ticket.status} /> },
  { title: 'Priority', key: 'priority', width: 120, render: (_, ticket) => <TicketPriorityBadge priority={ticket.priority} /> },
  { title: 'Reported on', key: 'created', width: 120, render: (_, ticket) => formatDate(ticket.created_at) },
];

/** Tickets about one lab resource that the signed-in user may see, newest first. */
export function ResourceTickets({ resourceType, resourceId }: { resourceType: ResourceTypeEnum; resourceId: string }) {
  const [page, setPage] = useState(1);
  const { data, isFetching, isError, refetch } = useGetServiceDeskTicketsQuery({
    resource_type: resourceType,
    resource_id: resourceId,
    ordering: '-created_at',
    page,
    page_size: PAGE_SIZE,
  });
  const total = data?.total ?? 0;
  return (
    <section aria-label="Tickets" className={styles.section}>
      <div className={styles.heading}>
        <LifeBuoy aria-hidden="true" />
        <h3>Tickets</h3>
        {total > 0 && <span className={styles.count}>{total}</span>}
      </div>
      {isError ? (
        <InlineAlert variant="error" title="Unable to load tickets" onRetry={() => void refetch()} />
      ) : (
        <Table<ServiceDeskTicket>
          size="small"
          scroll={{ x: 680 }}
          rowKey="key"
          columns={COLUMNS}
          dataSource={data?.tickets ?? []}
          loading={isFetching}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No tickets for this resource" /> }}
          pagination={total > PAGE_SIZE ? { current: page, pageSize: PAGE_SIZE, total, onChange: setPage, size: 'small' } : false}
        />
      )}
    </section>
  );
}
