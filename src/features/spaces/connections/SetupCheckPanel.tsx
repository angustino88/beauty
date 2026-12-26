import { skipToken } from '@reduxjs/toolkit/query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Select } from '@/components/ui/controls';
import { ContentLoader } from '@/shared/components/ContentLoader';
import { LoadError } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { CheckCircleOutlined, ExclamationCircleOutlined, MinusCircleOutlined } from '@/shared/icons';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { countLabel } from '@/shared/utils/countLabel';
import type { BenchSetupCheckRead } from '@/shared/api/generated/api';
import { useGetBenchByIdQuery, useUpdateBenchMutation } from '../bench/api';
import { useSetupTemplatesQuery } from '../setup-templates/api';
import { useSetupCheckQuery } from './api';
import { connectionFix, lineText, setupSummary } from './setupCheck';
import type { ConnectionDraft } from './ConnectionFormDialog';
import { unitCode } from './connectionText';
import styles from './Connections.module.css';

interface SetupCheckPanelProps {
  benchId: number;
  onConnect: (draft: ConnectionDraft) => void;
}

/** Compares the bench with the set-up it is meant to follow: what is not there, and what is not connected. */
export function SetupCheckPanel({ benchId, onConnect }: SetupCheckPanelProps) {
  const [search, setSearch] = useState('');
  const q = useDebouncedValue(search.trim(), 300);
  const bench = useGetBenchByIdQuery(benchId);
  const templates = useSetupTemplatesQuery({ q: q || undefined, isActive: true, pageSize: 50 });
  const [updateBench, { isLoading: saving }] = useUpdateBenchMutation();
  const chosen = bench.currentData?.setup_template ?? null;
  const check = useSetupCheckQuery(chosen ? { templateId: chosen.id, benchId } : skipToken);

  const choose = async (templateId: number | undefined) => {
    try {
      await updateBench({ id: benchId, body: { setup_template_id: templateId ?? null } }).unwrap();
      notify.success(templateId ? 'Setup chosen for this bench' : 'Setup removed from this bench');
    } catch (error) {
      notify.error('Unable to change the setup', { description: getApiErrorMessage(error, 'Please try again.') });
    }
  };

  const options = (templates.data?.data ?? []).map(({ id, name }) => ({ value: id, label: name }));
  if (chosen && !options.some(({ value }) => value === chosen.id)) options.unshift({ value: chosen.id, label: chosen.name });
  const result = check.currentData?.data;
  const summary = result ? setupSummary(result) : null;

  return (
    <section className={styles.panel} aria-label="Setup check">
      <div className={styles.header}>
        <h4>Setup check</h4>
        {summary && <StatusBadge fit tone={summary.isComplete ? 'success' : 'warning'} label={summary.label} />}
      </div>
      <div className={styles.controls} style={{ marginTop: 12 }}>
        <Select<number>
          aria-label="Setup this bench follows"
          style={{ flex: '1 1 220px', minWidth: 0 }}
          showSearch
          allowClear
          filterOption={false}
          onSearch={setSearch}
          loading={bench.isLoading || templates.isFetching || saving}
          disabled={bench.isLoading || saving}
          value={chosen?.id}
          options={options}
          placeholder="Choose the setup this bench should follow"
          notFoundContent={templates.isError ? 'Could not load the setups' : 'No active setup matches'}
          onChange={(value) => void choose(value)}
        />
        <Link to="/spaces/bench-setups">Manage setups</Link>
      </div>
      {bench.isError ? (
        <LoadError what="the setup of this bench" error={bench.error} onRetry={() => void bench.refetch()} />
      ) : !chosen ? (
        !bench.isLoading && <p className={styles.hint} style={{ marginTop: 12 }}>Choose a setup to see which units and connections this bench still needs.</p>
      ) : check.isError ? (
        <LoadError what="the setup check" error={check.error} onRetry={() => void check.refetch()} />
      ) : result ? (
        <CheckResult result={result} onConnect={onConnect} />
      ) : (
        <ContentLoader />
      )}
    </section>
  );
}

const ICONS = {
  good: <CheckCircleOutlined className={styles.good} aria-hidden="true" />,
  open: <ExclamationCircleOutlined className={styles.open} aria-hidden="true" />,
  idle: <MinusCircleOutlined className={styles.idle} aria-hidden="true" />,
};

function CheckResult({ result, onConnect }: { result: BenchSetupCheckRead; onConnect: SetupCheckPanelProps['onConnect'] }) {
  const lineAt = (position: number) => result.lines.find(({ item }) => item.position === position);
  const nameAt = (position: number) => { const line = lineAt(position); return line ? line.item.label || line.item.criteria : 'Unknown line'; };
  return (
    <>
      <p className={styles.checkTitle}>Units</p>
      <ul className={styles.checkGroup}>
        {result.lines.map((line) => {
          const text = lineText(line);
          return (
            <li key={line.item.id} className={styles.checkRow}>
              {ICONS[text.state]}
              <span className={styles.checkText}>
                {nameAt(line.item.position)}{line.item.quantity > 1 ? ` × ${line.item.quantity}` : ''}{line.item.is_optional ? ' (optional)' : ''}
                <span className={styles.meta}>{text.detail}</span>
              </span>
            </li>
          );
        })}
      </ul>
      {result.connections.length > 0 && (
        <>
          <p className={styles.checkTitle}>Connections</p>
          <ul className={styles.checkGroup}>
            {result.connections.map(({ connection, status, units_without: without }) => {
              const name = `${nameAt(connection.source_position)} → ${nameAt(connection.target_position)}`;
              const isMissing = status.value === 'missing';
              const state = status.value === 'present' ? 'good' : isMissing && !connection.is_optional ? 'open' : 'idle';
              return (
                <li key={connection.id} className={styles.checkRow}>
                  {ICONS[state]}
                  <span className={styles.checkText}>
                    {name}{connection.is_optional ? ' (optional)' : ''}
                    <span className={styles.meta}>
                      {connection.connection_type.label} · {isMissing
                        ? `Not connected: ${without.map(unitCode).join(', ')}`
                        : status.value === 'present' ? 'Connected' : `Waiting for ${nameAt(connection.target_position)}`}
                    </span>
                  </span>
                  {isMissing && (
                    <Button
                      size="small"
                      aria-label={`Connect ${name}`}
                      onClick={() => onConnect(connectionFix(result, { connection, units_without: without }))}
                    >
                      Connect
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
      <p className={styles.hint} style={{ marginTop: 12 }}>
        {countLabel(result.lines.length, 'unit line')} and {countLabel(result.connections.length, 'connection')} in “{result.template.name}”.
      </p>
    </>
  );
}
