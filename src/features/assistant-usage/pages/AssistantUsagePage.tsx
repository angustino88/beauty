import { useState, type ReactNode } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { Table } from '@/components/tables/Table';
import tableStyles from '@/components/tables/AppTable.module.css';
import { Card, CardContent } from '@/components/ui/card';
import { Segmented, type ColumnsType } from '@/components/ui/controls';
import { formatCompact, formatNumber, formatPercent } from '@/shared/charts';
import { ContentLoader } from '@/shared/components/ContentLoader';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { cn } from '@/shared/lib/utils';
import { InlineAlert } from '@/shared/notifications';
import { countLabel } from '@/shared/utils/countLabel';
import { formatDate } from '@/shared/utils/formatDate';
import { CHATBOT_URL, useGetAssistantUsageQuery } from '../api';
import { UsageCharts } from '../components/UsageCharts';
import type { UsageDay, UsageReport, UsageUser } from '../types';
import { chartRows, formatSeconds, formatUsd, hasUsage, spendToday, unanswered, userName } from '../usage';

const PERIODS = [
  { label: '7 days', value: 7 },
  { label: '14 days', value: 14 },
  { label: '30 days', value: 30 },
];

const SPEND_FILL = {
  primary: 'var(--lm-primary)',
  warning: 'var(--lm-warning-solid)',
  danger: 'var(--lm-danger-solid)',
};

/** Tokens, estimated cost and use of the chat assistant (lab administrators). */
export default function AssistantUsagePage() {
  const [days, setDays] = useState(7);
  const { data, currentData, error, isFetching, refetch } = useGetAssistantUsageQuery(days, {
    skip: !CHATBOT_URL,
    refetchOnMountOrArgChange: true,
  });
  // While another period loads, the last one stays on screen, dimmed; after a failure it would be the wrong period.
  const report = error ? currentData : data;

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <PageHeader
        title="AI usage & cost"
        description="Tokens, estimated cost and who uses the chat assistant. Days start at 00:00 UTC."
        controls={CHATBOT_URL && (
          <Segmented aria-label="Period" value={days} options={PERIODS} onChange={(value) => setDays(Number(value))} />
        )}
      />
      {!CHATBOT_URL && <InlineAlert variant="info" title="The assistant is not configured for this environment" />}
      {error && !report && <LoadError what="the usage" error={error} onRetry={() => void refetch()} />}
      {error && report && <StaleDataAlert what="the usage" onRetry={() => void refetch()} />}
      {isFetching && !report && <ContentLoader rows={8} label="Loading usage" />}
      {report && (
        <div
          className={cn('tw:flex tw:flex-col tw:gap-4', isFetching && 'tw:opacity-60')}
          aria-busy={isFetching}
        >
          {hasUsage(report.totals) ? <Report report={report} /> : (
            <TableEmpty
              title="No usage in this period"
              description="Numbers show here once someone asks the assistant a question."
            />
          )}
        </div>
      )}
    </div>
  );
}

function Report({ report }: { report: UsageReport }) {
  const { totals } = report;
  const missed = unanswered(totals);
  return (
    <>
      <div
        data-tour="assistant-usage-totals"
        role="region"
        aria-label="Totals"
        className="tw:grid tw:grid-cols-[repeat(auto-fit,minmax(150px,1fr))] tw:gap-3"
      >
        <Tile label="Tokens" value={formatCompact(totals.total_tokens)}>
          {totals.turns > 0 && `About ${formatCompact(Math.round(totals.total_tokens / totals.turns))} per message`}
        </Tile>
        <Tile label="Estimated cost" value={formatUsd(totals.cost_usd)}>{report.model}</Tile>
        <Tile label="Messages" value={formatNumber(totals.turns)}>{`From ${countLabel(report.active_users, 'person', 'people')}`}</Tile>
        <Tile label="Typical answer time" value={formatSeconds(totals.p50_latency_ms)}>
          {`95% within ${formatSeconds(totals.p95_latency_ms)}`}
        </Tile>
        <Tile label="Not answered" value={formatNumber(missed)}>
          {missed > 0
            ? `${countLabel(totals.errors, 'error')}, ${totals.turn_limited} too long, ${totals.budget_blocked} over a daily limit`
            : 'Every message got an answer'}
        </Tile>
      </div>
      <SpendMeter spent={report.budget.spent_today_usd} limit={report.budget.daily_max_cost_usd} />
      <UsageCharts rows={chartRows(report.per_day)} />
      <Section title="People who use it most">
        <Table<UsageUser>
          className={`${tableStyles.table} ${tableStyles.stackOnPhone}`}
          rowKey="user_id"
          columns={stackOnPhone(userColumns(totals.total_tokens))}
          dataSource={report.top_users}
          pagination={false}
          locale={{ emptyText: <TableEmpty title="Nobody yet" /> }}
        />
      </Section>
      <Section title="Day by day">
        <Table<UsageDay>
          className={`${tableStyles.table} ${tableStyles.stackOnPhone}`}
          rowKey="date"
          columns={stackOnPhone(DAY_COLUMNS)}
          dataSource={report.per_day}
          pagination={false}
          scroll={{ x: 900 }}
        />
      </Section>
    </>
  );
}

function Tile({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <Card>
      <CardContent className="tw:flex tw:flex-col tw:gap-0.5 tw:p-4">
        <span className="tw:text-xs tw:font-strong tw:text-text-secondary">{label}</span>
        <span className="tw:text-2xl tw:font-strong tw:text-foreground">{value}</span>
        {children && <span className="tw:text-xs tw:text-text-secondary tw:wrap-anywhere">{children}</span>}
      </CardContent>
    </Card>
  );
}

function SpendMeter({ spent, limit }: { spent: number; limit: number }) {
  const today = spendToday(spent, limit);
  if (!today) return null;
  return (
    <Card>
      <CardContent className="tw:flex tw:flex-col tw:gap-2 tw:p-4">
        <div className="tw:flex tw:flex-wrap tw:items-baseline tw:justify-between tw:gap-x-4">
          <h2 className="tw:m-0 tw:text-md tw:font-strong tw:text-foreground">Spent today</h2>
          <span className="tw:text-sm tw:text-text-secondary">{`${formatUsd(spent)} of the ${formatUsd(limit)} daily limit`}</span>
        </div>
        <div
          role="progressbar"
          aria-label="Spent today, of the daily limit"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={today.percent}
          className="tw:h-2 tw:overflow-hidden tw:rounded-full tw:bg-muted"
        >
          <div className="tw:h-full tw:rounded-full" style={{ width: `${today.percent}%`, background: SPEND_FILL[today.tone] }} />
        </div>
        {today.tone !== 'primary' && (
          <span className="tw:text-sm tw:text-foreground">
            {today.tone === 'danger'
              ? 'The limit is reached. The assistant answers again from 00:00 UTC.'
              : 'Close to the limit. Once it is reached, the assistant stops answering until 00:00 UTC.'}
          </span>
        )}
      </CardContent>
    </Card>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="tw:flex tw:min-w-0 tw:flex-col tw:gap-2">
      <h2 className="tw:m-0 tw:text-lg tw:font-strong tw:text-foreground">{title}</h2>
      {children}
    </section>
  );
}

const userColumns = (allTokens: number): ColumnsType<UsageUser> => [
  { title: 'Person', key: 'name', render: (_, row) => <span className="tw:font-medium tw:text-foreground">{userName(row)}</span> },
  { title: 'Messages', key: 'turns', align: 'right', width: 120, render: (_, row) => formatNumber(row.turns) },
  { title: 'Tokens', key: 'tokens', align: 'right', width: 140, render: (_, row) => formatNumber(row.tokens) },
  { title: 'Share of tokens', key: 'share', align: 'right', width: 140, render: (_, row) => formatPercent(row.tokens, allTokens) },
  { title: 'Estimated cost', key: 'cost', align: 'right', width: 140, render: (_, row) => formatUsd(row.cost_usd) },
];

const DAY_COLUMNS: ColumnsType<UsageDay> = [
  { title: 'Day', key: 'date', width: 130, render: (_, row) => formatDate(row.date) },
  { title: 'Messages', key: 'turns', align: 'right', render: (_, row) => formatNumber(row.turns) },
  { title: 'New input', key: 'input', align: 'right', render: (_, row) => formatNumber(row.input_tokens + row.cache_write_tokens) },
  { title: 'Cached input', key: 'cached', align: 'right', render: (_, row) => formatNumber(row.cache_read_tokens) },
  { title: 'Output', key: 'output', align: 'right', render: (_, row) => formatNumber(row.output_tokens) },
  { title: 'Estimated cost', key: 'cost', align: 'right', render: (_, row) => formatUsd(row.cost_usd) },
  { title: 'Typical answer', key: 'latency', align: 'right', render: (_, row) => formatSeconds(row.p50_latency_ms) },
  { title: 'Not answered', key: 'missed', align: 'right', render: (_, row) => formatNumber(unanswered(row)) },
];
