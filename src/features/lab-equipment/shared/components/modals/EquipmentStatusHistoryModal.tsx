import { useState } from 'react';
import { Button, Descriptions, Empty, Modal, Pagination, Spin, Typography } from '@/components/ui/controls';
import { ArrowRightOutlined, InfoCircleOutlined } from '@/shared/icons';
import dayjs from 'dayjs';
import type { EquipmentStatusChangeRead } from '@/shared/api/generated/api';
import EquipmentStatus from '../status/EquipmentStatus';
import styles from './EquipmentStatusHistoryModal.module.css';
import { userLabel } from '@/shared/utils/userRef';
import { skipToken } from '@reduxjs/toolkit/query';
import { describeDowntime, downtimeIdOf, statusChangeDetailRows } from '@/shared/utils/statusChangeDetails';
import { useGetDowntimeByIdQuery } from '@/features/spaces/shared/downtimeApi';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  data: EquipmentStatusChangeRead[];
  loading: boolean;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number, pageSize: number) => void;
}

const actorName = (item: EquipmentStatusChangeRead): string =>
  userLabel(item.actor) || 'Unknown actor';

function StatusTransition({ item }: { item: EquipmentStatusChangeRead }) {
  return (
    <div className={styles.transition} aria-label={`Status changed from ${item.previous_display_status?.label ?? 'not set'} to ${item.display_status.label}`}>
      <div className={styles.statusStep}>
        <span className={styles.stepLabel}>Previous</span>
        {item.previous_display_status
          ? <EquipmentStatus status={item.previous_display_status} />
          : <span className={styles.noPrevious}>Not set</span>}
      </div>
      <ArrowRightOutlined className={styles.arrow} aria-hidden="true" />
      <div className={styles.statusStep}>
        <span className={styles.stepLabel}>New</span>
        <EquipmentStatus status={item.display_status} />
      </div>
    </div>
  );
}

export default function EquipmentStatusHistoryModal({
  open, onClose, title, data, loading, page, pageSize, total, onPageChange,
}: Props) {
  const [selected, setSelected] = useState<EquipmentStatusChangeRead | null>(null);
  const downtimeId = selected && open ? downtimeIdOf(selected.details) : null;
  // The change came from a downtime: show that downtime in words, so it can be traced without its number.
  const downtimeQuery = useGetDowntimeByIdQuery(downtimeId ?? skipToken);
  const downtime = downtimeId && downtimeQuery.data ? describeDowntime(downtimeQuery.data) : null;
  const details = selected
    ? statusChangeDetailRows(selected.details, { reason: selected.reason })
      // The downtime row already names its type.
      .filter((row) => !(downtime && row.key === 'reason'))
    : [];

  const close = () => {
    setSelected(null);
    onClose();
  };

  return (
    <>
      <Modal
        open={open}
        onCancel={close}
        footer={null}
        title={<div className={styles.heading}><strong>Status history</strong><span>{title}</span></div>}
        width={800}
        destroyOnHidden
        className={styles.modal}
      >
        <Spin spinning={loading}>
          <div className={styles.list} aria-busy={loading}>
            {data.length === 0 && !loading && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No status changes yet" />}
            {data.map((item, index) => (
              <article className={styles.event} key={`${item.occurred_at}-${page}-${index}`}>
                <div className={styles.eventHeader}>
                  <div className={styles.metadata}>
                    <Typography.Text strong>{dayjs(item.occurred_at).format('DD MMM YYYY, HH:mm')}</Typography.Text>
                    <span className={styles.actor}>by {actorName(item)}</span>
                  </div>
                  <Button type="text" icon={<InfoCircleOutlined />} onClick={() => setSelected(item)}>
                    Details
                  </Button>
                </div>
                <StatusTransition item={item} />
                {item.reason?.trim() && <p className={styles.reason}><span>Reason</span>{item.reason}</p>}
              </article>
            ))}
          </div>
        </Spin>
        {total > 0 && (
          <div className={styles.pagination}>
            <span>{total} {total === 1 ? 'change' : 'changes'}</span>
            <Pagination
              current={page}
              pageSize={pageSize}
              total={total}
              showSizeChanger
              pageSizeOptions={[10, 20, 50]}
              onChange={onPageChange}
              disabled={loading}
              size="small"
            />
          </div>
        )}
      </Modal>

      <Modal
        open={selected !== null && open}
        onCancel={() => setSelected(null)}
        footer={null}
        title="Status change details"
        width={620}
        destroyOnHidden
        className={styles.detailsModal}
      >
        {selected && (
          <div className={styles.detailsContent}>
            <StatusTransition item={selected} />
            <Descriptions column={1} bordered size="small" className={styles.details}>
              <Descriptions.Item label="Changed on">{dayjs(selected.occurred_at).format('DD MMM YYYY, HH:mm:ss')}</Descriptions.Item>
              <Descriptions.Item label="Changed by">{actorName(selected)}</Descriptions.Item>
              <Descriptions.Item label="Reason">{selected.reason?.trim() || 'No reason provided'}</Descriptions.Item>
              {downtimeId && (
                <Descriptions.Item label="Downtime">
                  {downtime ? (
                    <div className={styles.downtime}>
                      <span className={styles.downtimeTitle}>
                        {downtime.title}
                        <span className={styles.downtimeState}>{downtime.state}</span>
                      </span>
                      <span className={styles.downtimePeriod}>{downtime.period}</span>
                    </div>
                  ) : downtimeQuery.isFetching ? 'Loading downtime…' : 'Downtime details are not available'}
                </Descriptions.Item>
              )}
              {downtime?.endedBy && <Descriptions.Item label="Ended by">{downtime.endedBy}</Descriptions.Item>}
              {details.map((row) => (
                <Descriptions.Item key={row.key} label={row.label}>{row.value}</Descriptions.Item>
              ))}
            </Descriptions>
          </div>
        )}
      </Modal>
    </>
  );
}