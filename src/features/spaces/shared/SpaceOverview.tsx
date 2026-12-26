import { InlineAlert } from '@/shared/notifications';
import { Link } from 'react-router-dom';
import EquipmentInventoryOverview from '@/features/lab-equipment/shared/components/cards/EquipmentInventoryOverview';
import { NO_AUTO_REFRESH_QUERY_OPTIONS } from '@/features/lab-equipment/shared/utils/telemetryFormatting';
import { normalizeStatusKey, toneForStatus } from '@/shared/status/statusTone';
import { lifecycleSummaryCards } from './spaceOverviewStatuses';
import { useGetSpaceStatusSummaryQuery, type SpaceKind } from './spaceSummaryApi';

const nouns: Record<SpaceKind, string> = { room: 'rooms', station: 'stations', bench: 'benches' };

interface SpaceOverviewProps {
  kind: SpaceKind;
  activeStatuses?: readonly (string | number)[] | null;
  onStatusSelect?: (statusKey: string) => void;
}

export default function SpaceOverview({ kind, activeStatuses, onStatusSelect }: SpaceOverviewProps) {
  const { data, isLoading, isError, refetch } = useGetSpaceStatusSummaryQuery(kind, NO_AUTO_REFRESH_QUERY_OPTIONS);

  const counts = data?.statuses ?? [];
  const statuses = counts.map(({ status, resource_count }) => ({ status, count: resource_count }));

  return (
    <>
      {isError && (
        <InlineAlert
          className="tw:mb-2"
          variant="warning"
          title="Lifecycle totals are temporarily unavailable"
          onRetry={() => void refetch()}
        />
      )}
      <EquipmentInventoryOverview
        total={data?.total_count}
        statuses={statuses}
        unknownCount={data?.unknown_status_count}
        loading={isLoading}
        resourceLabel={nouns[kind]}
        scopeLabel="Lifecycle across all spaces"
        featuredStatuses={lifecycleSummaryCards(counts)}
        showAvailabilityInsights={false}
        fillWidth
        statusTone={toneForStatus}
        normalizeStatus={normalizeStatusKey}
        activeStatuses={activeStatuses}
        onStatusSelect={onStatusSelect}
        footer={<Link to="/spaces/mapping">Explore placement →</Link>}
      />
    </>
  );
}
