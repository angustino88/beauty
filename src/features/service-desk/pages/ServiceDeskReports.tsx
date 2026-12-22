import { useState } from 'react';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Empty, Segmented, Select, type TableProps } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { PageHeader } from '@/components/layout/PageHeader';
import { useCan } from '@/features/auth/hooks/useCan';
import {
  useServiceDeskReportsRetrieveQuery,
  useServiceDeskTeamsOptionsRetrieveQuery,
  type ReportCategoryRead,
  type ReportResourceRead,
  type ReportSla,
  type ServiceDeskReportRead,
} from '@/shared/api/generated/api';
import { ChartLegend, ChartTooltip, useChartTheme } from '@/shared/charts';
import { ContentLoader } from '@/shared/components/ContentLoader';
import { ArrowLeftOutlined } from '@/shared/icons';
import { InlineAlert } from '@/shared/notifications';
import styles from '../components/ServiceDeskTickets.module.css';
import work from '../components/TicketWork.module.css';
import { resourceTypeLabel } from '../ticketLinks';

const WINDOWS = [
  { label: '30 days', value: 30 },
  { label: '90 days', value: 90 },
  { label: '1 year', value: 365 },
];

const percent = (value: number | null) => (value === null ? '–' : `${value}%`);

const RESOURCE_COLUMNS: TableProps<ReportResourceRead>['columns'] = [
  {
    title: 'Resource',
    key: 'resource',
    render: (_value, row) => <>{row.resource.name} <span className={work.meta}>{resourceTypeLabel(row.resource.type)}</span></>,
  },
  { title: 'Tickets', dataIndex: 'ticket_count', key: 'tickets', align: 'right' },
  { title: 'Times out of service', dataIndex: 'outage_count', key: 'outages', align: 'right' },
  { title: 'Hours out of service', dataIndex: 'out_of_service_hours', key: 'hours', align: 'right' },
];

const CATEGORY_COLUMNS: TableProps<ReportCategoryRead>['columns'] = [
  { title: 'Category', key: 'category', render: (_value, row) => row.category.name },
  { title: 'Tickets', dataIndex: 'count', key: 'count', align: 'right' },
];

export default function ServiceDeskReports() {
  const can = useCan();
  const canSee = can('service_desk.handle') || can('service_desk.administer');
  const [days, setDays] = useState(90);
  const [teamId, setTeamId] = useState<number>();
  const report = useServiceDeskReportsRetrieveQuery({ days, teamId }, { skip: !canSee });
  const teams = useServiceDeskTeamsOptionsRetrieveQuery({}, { skip: !canSee });

  return (
    <div className={styles.workspacePage}>
      <PageHeader
        title="Service desk reports"
        description="Response and resolution targets, backlog, and the resources that fail most."
        controls={<Link to="/service-desk" className={styles.backLink}><ArrowLeftOutlined /><span>Service Desk</span></Link>}
      />
      {!canSee ? (
        <InlineAlert variant="info" title="Reports are available to service desk staff" />
      ) : (
        <>
          <div className={work.actions}>
            <Segmented aria-label="Report period" value={days} options={WINDOWS} onChange={(value) => setDays(Number(value))} />
            <Select<number>
              className={work.bulkSelect}
              aria-label="Service desk team"
              placeholder="All teams"
              allowClear
              value={teamId}
              options={(teams.data?.data ?? []).map(({ id, name }) => ({ value: id, label: name }))}
              onChange={setTeamId}
            />
          </div>
          {report.isError && <InlineAlert variant="error" title="Unable to load the report" onRetry={() => void report.refetch()} />}
          {report.isFetching && !report.currentData && <ContentLoader rows={8} label="Loading report" />}
          {report.currentData && !report.isError && <Report data={report.currentData.data} />}
        </>
      )}
    </div>
  );
}

function Report({ data }: { data: ServiceDeskReportRead }) {
  const oldest = Math.max(1, ...data.backlog_age.map(({ count }) => count));
  return (
    <>
      <div className={styles.queueStatsGrid} role="region" aria-label="Service desk targets">
        <SlaTile label="First response on time" sla={data.response_sla} />
        <SlaTile label="Resolved on time" sla={data.resolution_sla} />
        <Tile label="Reopened" value={percent(data.reopen_rate_percent)} detail={`${data.reopened_count} of ${data.resolved_count} resolved tickets`} />
        <Tile label="Backlog now" value={String(data.backlog_count)} detail="Unfinished tickets" />
      </div>
      <div className={work.reportGrid}>
        <WeeksChart weeks={data.weeks} />
        <section className={styles.panelCard} aria-label="Backlog by age">
          <header className={styles.panelHeader}><h2 className={styles.panelTitle}>Backlog by age</h2></header>
          <ul className={`${work.body} ${work.list}`} style={{ padding: 'var(--lm-space-4)' }}>
            {data.backlog_age.map(({ code, label, count }) => (
              <li key={code} className={work.ageRow}>
                <span>{label}</span>
                <span className={work.ageTrack} aria-hidden="true">
                  <span className={work.ageBar} style={{ display: 'block', width: `${(count / oldest) * 100}%` }} />
                </span>
                <span className={work.count}>{count}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className={styles.panelCard} aria-label="Resources with most tickets">
          <header className={styles.panelHeader}><h2 className={styles.panelTitle}>Resources with most tickets</h2></header>
          <Table<ReportResourceRead>
            rowKey={(row) => `${row.resource.type}:${row.resource.id}`}
            size="small"
            columns={RESOURCE_COLUMNS}
            dataSource={data.problem_resources}
            pagination={false}
            scroll={{ x: 460 }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No tickets are linked to a resource in this period" /> }}
          />
        </section>
        <section className={styles.panelCard} aria-label="Tickets by category">
          <header className={styles.panelHeader}><h2 className={styles.panelTitle}>Tickets by category</h2></header>
          <Table<ReportCategoryRead>
            rowKey={(row) => row.category.id}
            size="small"
            columns={CATEGORY_COLUMNS}
            dataSource={data.by_category}
            pagination={false}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No tickets in this period" /> }}
          />
        </section>
      </div>
    </>
  );
}

function Tile({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className={styles.statCard}>
      <div className={styles.statCopy}>
        <span className={styles.statLabel}>{label}</span>
        <span className={styles.statValue}>{value}</span>
        <span className={styles.statSubtext}>{detail}</span>
      </div>
    </div>
  );
}

function SlaTile({ label, sla }: { label: string; sla: ReportSla }) {
  return (
    <Tile
      label={label}
      value={percent(sla.compliance_percent)}
      detail={sla.total ? `${sla.met} of ${sla.total} tickets within target` : 'No tickets with a target'}
    />
  );
}

/** Created next to resolved per week, as bars and as a table for screen readers. */
function WeeksChart({ weeks }: { weeks: ServiceDeskReportRead['weeks'] }) {
  const theme = useChartTheme();
  const rows = weeks.map((week) => ({ ...week, week: dayjs(week.week_start_date).format('DD MMM') }));
  const [createdColor, resolvedColor] = theme.series;
  return (
    <section className={styles.panelCard} aria-label="Created and resolved per week">
      <header className={styles.panelHeader}><h2 className={styles.panelTitle}>Created and resolved per week</h2></header>
      <div className={work.body}>
        <ChartLegend items={[{ label: 'Created', color: createdColor }, { label: 'Resolved', color: resolvedColor }]} />
        <div style={{ width: '100%', height: 240 }} aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} barGap={2} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid {...theme.gridProps} />
              <XAxis dataKey="week" {...theme.axisProps} minTickGap={24} />
              <YAxis {...theme.axisProps} width={32} allowDecimals={false} />
              <Tooltip cursor={{ fill: theme.axis, fillOpacity: 0.08 }} content={<ChartTooltip />} />
              <Bar dataKey="created" name="Created" fill={createdColor} radius={[4, 4, 0, 0]} maxBarSize={18} />
              <Bar dataKey="resolved" name="Resolved" fill={resolvedColor} radius={[4, 4, 0, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <details className={work.meta}>
          <summary>Show as table</summary>
          <table>
            <thead><tr><th scope="col">Week of</th><th scope="col">Created</th><th scope="col">Resolved</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.week_start_date}><td>{row.week}</td><td>{row.created}</td><td>{row.resolved}</td></tr>)}</tbody>
          </table>
        </details>
      </div>
    </section>
  );
}
