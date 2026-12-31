import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/controls';
import { PageHeader } from '@/components/layout/PageHeader';
import type { SoftwareOverviewRead } from '@/shared/api/generated/api';
import { ContentLoader } from '@/shared/components/ContentLoader';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { ArrowRightOutlined, CheckCircleOutlined, CloseCircleOutlined, ReloadOutlined, RocketOutlined, WarningFilled } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { countLabel } from '@/shared/utils/countLabel';
import { useGetSoftwareBatchesQuery, useGetSoftwareOverviewQuery } from './agentApi';
import { changeLabel, upToDate } from './deploymentModel';
import { DeploymentTable } from './DeploymentTable';
import { ruleProblemText } from './softwareModel';
import { StateBar } from './SoftwareParts';
import { IDLE_POLL_MS } from './useAgentCommands';
import styles from './Software.module.css';

const RECENT = 8;

/** Where the lab stands: how much software is up to date, what runs, and what needs somebody. */
export default function SoftwareOverviewPage() {
  const options = { pollingInterval: IDLE_POLL_MS, refetchOnMountOrArgChange: true };
  const { data, error, isFetching, refetch } = useGetSoftwareOverviewQuery(undefined, options);
  const recent = useGetSoftwareBatchesQuery({ page: 1, pageSize: RECENT }, options);
  const overview = data?.data;
  const refresh = () => { void refetch(); void recent.refetch(); };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Software overview"
        description="What runs on the lab computers, and what needs you."
        controls={(
          <>
            <Button icon={<ReloadOutlined />} loading={(isFetching || recent.isFetching) && Boolean(overview)} onClick={refresh}>Refresh</Button>
            <Link to="/software/deployments/new"><Button type="primary" icon={<RocketOutlined />}>New deployment</Button></Link>
          </>
        )}
      />
      {Boolean(error) && !isFetching && overview && <StaleDataAlert what="the overview" onRetry={refresh} />}
      {overview ? <Numbers overview={overview} /> : (
        <section className={cn(styles.card, styles.loading)}>
          {error && !isFetching ? <LoadError what="the overview" error={error} onRetry={refresh} /> : <ContentLoader label="Loading the overview" />}
        </section>
      )}
      <div className={styles.columns}>
        <section className={cn(styles.card, styles.packages)} aria-label="Recent deployments">
          <CardHead title="Recent deployments" action={<Link to="/software/deployments">See all</Link>} />
          <DeploymentTable
            isShort
            rows={recent.data?.data ?? []}
            empty={recent.isFetching && !recent.data ? <TableSkeleton rows={5} columns={5} label="Loading deployments" /> : recent.error ? (
              <LoadError what="the deployments" error={recent.error} onRetry={() => void recent.refetch()} />
            ) : (
              <TableEmpty title="No deployments yet" description="Install or update software on the lab computers to see it here." />
            )}
          />
        </section>
        {overview && (
          <div className={styles.stack}>
            <Attention overview={overview} />
            <Outdated overview={overview} />
          </div>
        )}
      </div>
    </div>
  );
}

function CardHead({ title, count, action }: { title: string; count?: number; action?: ReactNode }) {
  return (
    <header className={styles.cardHead}>
      <h2 className={styles.cardTitle}>{title}</h2>
      {count !== undefined && count > 0 && <span className={styles.alertCount}>{count}</span>}
      {action}
    </header>
  );
}

function Numbers({ overview }: { overview: SoftwareOverviewRead }) {
  const { installations, computers } = overview;
  const { percent, current } = upToDate(installations);
  const failed = overview.failed_computer_count;
  return (
    <section className={styles.numbers} aria-label="Numbers">
      <Tile
        label="Up to date"
        value={installations.total ? `${percent}%` : '–'}
        detail={installations.total ? `${current} of ${countLabel(installations.total, 'installation')}` : 'Nothing installed yet'}
      >
        <StateBar
          label="Installations"
          states={[{ value: 'current', label: 'Up to date', count: current }, { value: 'outdated', label: 'Outdated', count: installations.outdated }]}
        />
      </Tile>
      <Tile label="Updates available" value={installations.outdated} detail={`on ${countLabel(overview.outdated_computer_count, 'computer')}`}>
        <More to="/software/catalog?show=update_available">See updates</More>
      </Tile>
      <Tile label="Failed" value={failed} detail={`${failed === 1 ? 'computer' : 'computers'} in the last 7 days`} isBad={failed > 0}>
        <More to="/software/deployments?show=failed">See why</More>
      </Tile>
      <Tile
        label="Computers"
        value={computers.ready + computers.offline + computers.not_ready}
        detail={(
          <span className={styles.legend}>
            <span className={styles.ready}><i aria-hidden="true" />{computers.ready} ready</span>
            <span className={styles.offline}><i aria-hidden="true" />{computers.offline} offline</span>
            <span className={styles.not_ready}><i aria-hidden="true" />{computers.not_ready} not ready</span>
          </span>
        )}
      >
        <More to="/software/computers">See computers</More>
      </Tile>
    </section>
  );
}

function Tile({ label, value, detail, isBad, children }: { label: string; value: ReactNode; detail: ReactNode; isBad?: boolean; children: ReactNode }) {
  return (
    <div className={cn(styles.card, styles.number, isBad && styles.numberBad)}>
      <span className={styles.numberLabel}>{label}</span>
      <strong>{value}</strong>
      <span className={styles.numberDetail}>{detail}</span>
      <div className={styles.numberFoot}>{children}</div>
    </div>
  );
}

const More = ({ to, children }: { to: string; children: ReactNode }) => <Link to={to} className={styles.more}>{children}<ArrowRightOutlined aria-hidden="true" /></Link>;

/** What does not go on by itself: failures, computers that cannot install, and automatic updates that do nothing. */
function Attention({ overview }: { overview: SoftwareOverviewRead }) {
  const items = [
    ...overview.failures.map((row) => ({
      key: `${row.batch_id} ${row.package_name} ${row.action.value}`,
      isError: true,
      title: `${changeLabel(row)} failed on ${countLabel(row.computer_count, 'computer')}`,
      detail: row.detail,
      to: `/software/deployments/${row.batch_id}`,
    })),
    ...overview.not_ready_computers.map((row) => ({
      key: `c${row.agent_id}`,
      isError: false,
      title: `${row.equipment.name} cannot install software`,
      detail: row.reason?.label ?? 'Its agent has not reported any software yet',
      to: `/software/computers?show=not_ready&q=${encodeURIComponent(row.equipment.name)}`,
    })),
    ...overview.problem_rules.map((row) => ({
      key: row.id,
      isError: false,
      title: `${row.title || row.package_name} is not updated`,
      detail: ruleProblemText(row.problem),
      to: `/software/updates?rule=${row.id}`,
    })),
  ];
  const more = overview.attention_count - items.length;
  return (
    <section className={styles.card} aria-label="Needs attention">
      <CardHead title="Needs attention" count={overview.attention_count} />
      {items.length === 0 ? (
        <p className={styles.allGood}><CheckCircleOutlined aria-hidden="true" />Nothing needs you now.</p>
      ) : (
        <ul className={styles.rows}>
          {items.map((item) => (
            <li key={item.key}>
              <span className={cn(styles.sign, item.isError ? styles.failed : styles.not_ready)} aria-hidden="true">{item.isError ? <CloseCircleOutlined /> : <WarningFilled />}</span>
              <span className={styles.rowText}>
                <span className={styles.name}>{item.title}</span>
                <span className={styles.meta} title={item.detail}>{item.detail}</span>
              </span>
              <Link to={item.to} aria-label={`Open: ${item.title}`}>Open</Link>
            </li>
          ))}
        </ul>
      )}
      {more > 0 && <p className={styles.cardNote}>and {more} more</p>}
    </section>
  );
}

function Outdated({ overview }: { overview: SoftwareOverviewRead }) {
  const rows = overview.outdated_packages;
  const most = rows[0]?.outdated_count ?? 0;
  return (
    <section className={styles.card} aria-label="Most outdated software">
      <CardHead title="Most outdated software" />
      {rows.length === 0 ? <p className={styles.allGood}><CheckCircleOutlined aria-hidden="true" />Everything is up to date.</p> : (
        <ul className={styles.rows}>
          {rows.map((row) => (
            <li key={row.id}>
              <span className={styles.rowText}>
                <Link className={cn(styles.name, styles.nameButton)} to={`/software/catalog?q=${encodeURIComponent(row.title || row.name)}`}>{row.title || row.name}</Link>
                <span className={styles.meter} aria-hidden="true"><span style={{ width: `${(row.outdated_count / most) * 100}%` }} /></span>
              </span>
              <span className={styles.rowNumber}>{countLabel(row.outdated_count, 'computer')}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
