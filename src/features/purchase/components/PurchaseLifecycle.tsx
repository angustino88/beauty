import type { JSX } from 'react';
import { CheckOutlined, EditOutlined, SendOutlined, InboxOutlined, ShoppingCartOutlined } from '@ant-design/icons';
import styles from './PurchaseDetail.module.css';

const DEFAULT_STAGES = [
  { key: 'draft', title: 'Draft', description: 'Lab prepares the request', icon: <EditOutlined /> },
  { key: 'submitted', title: 'Sent to company', description: 'Awaiting company procurement', icon: <SendOutlined /> },
  { key: 'ordered', title: 'Ordered by company', description: 'Company PO issued to vendor', icon: <ShoppingCartOutlined /> },
  { key: 'received', title: 'Received', description: 'Lab confirmed delivery', icon: <InboxOutlined /> },
];

const ICONS: Record<string, JSX.Element> = {
  draft: <EditOutlined />,
  submitted: <SendOutlined />,
  ordered: <ShoppingCartOutlined />,
  received: <InboxOutlined />,
};

/** Stages come from the purchase's sourcing channel (API `lifecycle`); company procurement is the fallback. */
export function PurchaseLifecycle({ status, stages }: { status: string; stages?: { value: string; label: string }[] }) {
  const STAGES = stages?.length
    ? stages.map((stage) => ({
        key: stage.value,
        title: stage.label,
        description: DEFAULT_STAGES.find((d) => d.key === stage.value && d.title === stage.label)?.description ?? '',
        icon: ICONS[stage.value] ?? <EditOutlined />,
      }))
    : DEFAULT_STAGES;
  const normalizedStatus = status.toLowerCase();
  const currentIndex = STAGES.findIndex((stage) => stage.key === normalizedStatus);
  const cancelled = normalizedStatus === 'cancelled';

  return (
    <section className={styles.lifecycle} aria-label="Purchase order lifecycle">
      <div className={styles.lifecycleHeading}>
        <h3>Request lifecycle</h3>
        <span>{cancelled ? 'Cancelled · progression stopped' : currentIndex === -1 ? 'Purchase request workflow' : `Stage ${currentIndex + 1} of ${STAGES.length}`}</span>
      </div>
      <ol className={`${styles.lifecycleTrack} ${cancelled ? styles.lifecycleStopped : ''}`}>
        {STAGES.map((stage, index) => {
          const complete = currentIndex > index;
          const current = currentIndex === index;
          return (
            <li
              key={stage.key}
              className={`${styles.lifecycleStage} ${complete ? styles.lifecycleComplete : ''} ${current ? styles.lifecycleCurrent : ''}`}
              aria-current={current ? 'step' : undefined}
            >
              <span className={styles.lifecycleNode} aria-hidden="true">{complete ? <CheckOutlined /> : stage.icon}</span>
              <div className={styles.lifecycleText}>
                <div className={styles.lifecycleLabel}>{stage.title}{current && <span className={styles.lifecycleBadge}>Current</span>}</div>
                <p>{stage.description}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}