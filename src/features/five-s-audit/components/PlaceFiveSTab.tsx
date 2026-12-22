import { useState } from 'react';
import { Link } from 'react-router-dom';
import { skipToken } from '@reduxjs/toolkit/query';
import { ClipboardList } from 'lucide-react';
import { Spin } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import type { FiveSTargetTypeEnum } from '@/shared/api/generated/api';
import { InlineAlert, getApiErrorMessage } from '@/shared/notifications';
import { formatDate } from '@/shared/utils/formatDate';
import { useGetFiveSReferencePhotoQuery, useGetFiveSTrendQuery, useListFiveSAuditsQuery } from '../api';
import { openAuditPath } from '../utils/paths';
import { targetTypeLabel } from '../utils/targets';
import { AuditStatusBadge, ScoreCell } from './FiveSBadges';
import { ScoreTrend } from './ScoreCharts';
import { StartFiveSAuditModal } from './StartFiveSAuditModal';

const LAST_AUDITS = 10;

interface PlaceFiveSTabProps {
  type: FiveSTargetTypeEnum;
  id: number;
  name: string;
  canStart: boolean;
}

/** The "5S" tab of a room, station or bench: how it should look, its score over time and its last audits. */
export function PlaceFiveSTab({ type, id, name, canStart }: PlaceFiveSTabProps) {
  const valid = Number.isFinite(id);
  const [starting, setStarting] = useState(false);
  const audits = useListFiveSAuditsQuery(
    valid
      ? {
          roomId: type === 'room' ? id : undefined,
          stationId: type === 'station' ? id : undefined,
          benchId: type === 'bench' ? id : undefined,
          pageSize: LAST_AUDITS,
        }
      : skipToken,
  );
  const { data: trend } = useGetFiveSTrendQuery(valid ? { targetType: type, targetId: id } : skipToken);
  const { data: reference } = useGetFiveSReferencePhotoQuery(valid ? { targetType: type, targetId: id } : skipToken);
  const place = targetTypeLabel(type).toLowerCase();
  const rows = audits.data?.rows ?? [];

  if (audits.isLoading) return <Spin />;
  if (audits.error) {
    return <InlineAlert variant="error" title="The 5S audits could not be loaded" description={getApiErrorMessage(audits.error, 'Please try again.')} onRetry={() => void audits.refetch()} />;
  }
  return (
    <div className="tw:flex tw:flex-col tw:gap-5 tw:text-sm">
      {canStart && (
        <div>
          <Button size="sm" onClick={() => setStarting(true)}>
            <ClipboardList />
            Start 5S audit
          </Button>
        </div>
      )}
      {reference?.file_url && (
        <figure className="tw:m-0 tw:flex tw:flex-col tw:gap-1">
          <img src={reference.file_url} alt={`How this ${place} should look`} className="tw:max-h-60 tw:max-w-full tw:self-start tw:rounded-md tw:object-contain" />
          <figcaption className="tw:text-xs tw:text-text-secondary">
            {reference.caption || `How this ${place} should look`} · set {formatDate(reference.created_at)}
          </figcaption>
        </figure>
      )}
      {trend && trend.length >= 2 && (
        <section>
          <h3 className="tw:m-0 tw:mb-2 tw:text-sm tw:font-medium">Score over time</h3>
          <ScoreTrend points={trend} />
        </section>
      )}
      <section>
        <h3 className="tw:m-0 tw:mb-2 tw:text-sm tw:font-medium">Last audits</h3>
        {rows.length ? (
          <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:divide-y tw:divide-border tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-card tw:p-0">
            {rows.map((audit) => (
              <li key={audit.id} className="tw:flex tw:flex-wrap tw:items-center tw:gap-3 tw:p-3">
                <Link to={openAuditPath(audit)} className="tw:w-28 tw:tabular-nums">
                  {audit.conducted_date ? formatDate(audit.conducted_date) : audit.due_date ? `Due ${formatDate(audit.due_date)}` : audit.code}
                </Link>
                <span className="tw:flex-1">
                  <ScoreCell pct={audit.total_pct} band={audit.band} />
                </span>
                {audit.open_fix_count > 0 && (
                  <span className="tw:text-xs tw:text-text-secondary">
                    {audit.open_fix_count} open {audit.open_fix_count === 1 ? 'fix' : 'fixes'}
                  </span>
                )}
                <AuditStatusBadge status={audit.status} fit />
              </li>
            ))}
          </ul>
        ) : (
          <p className="tw:m-0 tw:text-text-secondary">No 5S audits of this {place} that you can see.</p>
        )}
      </section>
      {starting && <StartFiveSAuditModal open onClose={() => setStarting(false)} initialTarget={{ type, id, name }} />}
    </div>
  );
}
