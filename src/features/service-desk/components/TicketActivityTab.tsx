import { Button, Empty, Space, Timeline, Typography } from '@/components/ui/controls';
import type { PaginationMeta, TicketActivityRead } from '@/shared/api/generated/api';
import { InlineAlert } from '@/shared/notifications';
import { formatDateTime } from '@/shared/utils/formatDate';
import { userLabel } from '@/shared/utils/userRef';
import { formatTicketActivityLines } from '../ticketPresentation';
import { TicketUserChip } from './TicketBadges';
import styles from './ServiceDeskTickets.module.css';
import { ContentLoader } from '@/shared/components/ContentLoader';

export interface TicketDirectoryUser {
  id?: number;
  username?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
}

interface TicketActivityTabProps {
  activities: TicketActivityRead[];
  isError: boolean;
  isLoading: boolean;
  page: number;
  pagination?: PaginationMeta;
  onPageChange: (page: number) => void;
  onRetry: () => void;
  userDirectoryByUsername: ReadonlyMap<string, TicketDirectoryUser>;
}

export function TicketActivityTab({
  activities,
  isError,
  isLoading,
  page,
  pagination,
  onPageChange,
  onRetry,
  userDirectoryByUsername,
}: TicketActivityTabProps) {
  if (isError) {
    return (
      <Space orientation="vertical">
        <InlineAlert
          variant="error"
          title="Unable to load ticket activity"
          onRetry={onRetry}
        />
        {page > 1 && <Button onClick={() => onPageChange(1)}>Newest activity</Button>}
      </Space>
    );
  }

  if (isLoading) return <ContentLoader rows={4} label="Loading activity" />;

  if (!activities.length) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="No activity recorded yet"
      />
    );
  }

  const resolveUserName = (raw: string) => {
    const match = userDirectoryByUsername.get(raw.trim().toLowerCase());
    return match ? userLabel(match) || raw : raw;
  };

  return (
    <div style={{ paddingTop: 8 }}>
      <Timeline
        items={activities.map((event) => {
          const matchedActor = userDirectoryByUsername.get(
            (event.actor_name || '').trim().toLowerCase(),
          );
          const details = formatTicketActivityLines(event, resolveUserName);
          return {
            key: event.id,
            children: (
              <div className={styles.activityItem}>
                <div className={styles.activityTitle}>
                  {matchedActor ? (
                    <TicketUserChip user={matchedActor} />
                  ) : (
                    <strong>{event.actor_name}</strong>
                  )}
                  <span>·</span>
                  <span>{event.event_type.label}</span>
                  <Typography.Text type="secondary" style={{ fontSize: 'var(--lm-text-xs)' }}>
                    {formatDateTime(event.occurred_at)}
                  </Typography.Text>
                </div>
                {details.length > 0 && (
                  <div className={styles.activityDetailList}>
                    {details.map((line, idx) => (
                      <span key={idx}>{line}</span>
                    ))}
                  </div>
                )}
              </div>
            ),
          };
        })}
      />
      {pagination && (pagination.previous || pagination.next) && (
        <Space aria-label="Activity pages">
          <Button disabled={!pagination.previous} onClick={() => onPageChange(page - 1)}>Newer</Button>
          <Button disabled={!pagination.next} onClick={() => onPageChange(page + 1)}>Older</Button>
        </Space>
      )}
    </div>
  );
}
