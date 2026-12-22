import { Button } from '@/components/ui/controls';
import { Link } from 'react-router-dom';
import type { ResourceTypeEnum } from '@/shared/api/generated/api';
import { ContentLoader } from '@/shared/components/ContentLoader';
import { InlineAlert } from '@/shared/notifications';
import { formatDateTime } from '@/shared/utils/formatDate';
import { useGetServiceDeskTicketsQuery } from '../api';
import { TicketStatusBadge } from './TicketBadges';
import styles from './TicketWork.module.css';

const PAGE_SIZE = 10;

/** Tickets about one lab resource that the signed-in user may see, newest first. */
export function ResourceTickets({ resourceType, resourceId, onReport }: {
  resourceType: ResourceTypeEnum;
  resourceId: string;
  onReport: () => void;
}) {
  const { data, isLoading, isError, refetch } = useGetServiceDeskTicketsQuery({
    resource_type: resourceType,
    resource_id: resourceId,
    ordering: '-created_at',
    page_size: PAGE_SIZE,
  });
  if (isLoading) return <ContentLoader rows={3} label="Loading tickets" />;
  if (isError) return <InlineAlert variant="error" title="Unable to load tickets" onRetry={() => void refetch()} />;
  const tickets = data?.tickets ?? [];
  const total = data?.total ?? tickets.length;
  return (
    <div className={styles.body}>
      {!tickets.length && <p className={styles.meta}>No tickets that you can see are linked to this resource.</p>}
      {tickets.length > 0 && (
        <ul className={styles.list} aria-label="Tickets for this resource">
          {tickets.map((ticket) => (
            <li key={ticket.key} className={styles.step}>
              <span>
                <Link to={`/service-desk/${encodeURIComponent(ticket.key)}`}>{ticket.key}</Link> {ticket.subject}
                <span className={styles.meta} style={{ display: 'block' }}>
                  {ticket.created_at ? formatDateTime(ticket.created_at) : ''}
                </span>
              </span>
              <TicketStatusBadge status={ticket.status} />
            </li>
          ))}
        </ul>
      )}
      {total > tickets.length && <p className={styles.meta}>Showing the newest {tickets.length} of {total} tickets.</p>}
      <div className={styles.actions}><Button onClick={onReport}>Report a problem</Button></div>
    </div>
  );
}
