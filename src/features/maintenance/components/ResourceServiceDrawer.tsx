import { Button, Drawer, Skeleton } from '@/components/ui/controls';
import { Link } from 'react-router-dom';
import { ExportOutlined } from '@/shared/icons';
import { useLabsEquipmentRetrieveByIdQuery } from '@/shared/api/generated/api';
import { formatDate } from '@/shared/utils/formatDate';
import { useCategoryKeyById } from '@/features/spaces/mapping/hooks/useCategoryKeyById';
import { resolveCategoryKey } from '@/features/spaces/mapping/utils/categoryKey';
import { calibrationStatusOf, resourcePagePath, type ServiceResourceType } from '../serviceRecords';
import { CalibrationStatusTag, ServiceHistory } from './ServiceHistory';
import styles from '../pages/MaintenancePage.module.css';

export interface ServiceResourceTarget {
  type: ServiceResourceType;
  id: number;
  name: string;
  /** Known when the row came from the equipment list; otherwise read from the unit. */
  sku?: string;
}

const TYPE_LABELS: Record<ServiceResourceType, string> = {
  equipment: 'Equipment',
  room: 'Room',
  station: 'Station',
  bench: 'Bench',
};

interface EquipmentFacts {
  sku?: string | null;
  category?: { id?: number | null; name?: string | null } | null;
  last_calibrated_at?: string | null;
  next_calibration_due_at?: string | null;
}

/**
 * One resource's service history next to the Maintenance lists, with a link to the page that manages it.
 * Equipment pages are per category, so the unit is read once to find its category.
 */
export function ResourceServiceDrawer({
  target,
  canManage,
  onClose,
}: {
  target: ServiceResourceTarget | null;
  canManage: boolean;
  onClose: () => void;
}) {
  const isEquipment = target?.type === 'equipment';
  const equipment = useLabsEquipmentRetrieveByIdQuery({ id: target?.id ?? 0 }, { skip: !isEquipment || !target });
  const keyById = useCategoryKeyById();
  const unit = (isEquipment ? (equipment.data as { data?: unknown } | undefined)?.data : undefined) as
    | (EquipmentFacts & Record<string, unknown>)
    | undefined;

  const sku = target?.sku || unit?.sku || '';
  const categoryKey = unit?.category ? resolveCategoryKey(unit.category, keyById) : null;
  const pagePath = target ? resourcePagePath(target.type, isEquipment ? sku : target.name, categoryKey) : null;
  const calibrationStatus = unit ? calibrationStatusOf(unit) : null;

  return (
    <Drawer
      open={target !== null}
      onClose={onClose}
      width={760}
      destroyOnHidden
      title={target?.name}
      extra={
        pagePath ? (
          <Link to={pagePath}>
            <Button icon={<ExportOutlined />}>Open {target ? TYPE_LABELS[target.type].toLowerCase() : ''} page</Button>
          </Link>
        ) : null
      }
    >
      {target && (
        <>
          {isEquipment && equipment.isLoading ? (
            <Skeleton active paragraph={{ rows: 2 }} title={false} />
          ) : (
            <dl className={styles.drawerFacts}>
              <dt>Type</dt>
              <dd>{TYPE_LABELS[target.type]}</dd>
              {sku && (
                <>
                  <dt>SKU</dt>
                  <dd>{sku}</dd>
                </>
              )}
              {unit?.category?.name && (
                <>
                  <dt>Category</dt>
                  <dd>{unit.category.name}</dd>
                </>
              )}
              {calibrationStatus && calibrationStatus !== 'not_required' && (
                <>
                  <dt>Calibration</dt>
                  <dd>
                    <CalibrationStatusTag status={calibrationStatus} />
                  </dd>
                  <dt>Last calibrated</dt>
                  <dd>{formatDate(unit?.last_calibrated_at, 'Never')}</dd>
                  <dt>Next calibration due</dt>
                  <dd>{formatDate(unit?.next_calibration_due_at, 'No date set')}</dd>
                </>
              )}
            </dl>
          )}
          <ServiceHistory
            resourceType={target.type}
            resourceId={target.id}
            resourceName={target.name}
            canManage={canManage}
          />
        </>
      )}
    </Drawer>
  );
}

export default ResourceServiceDrawer;
