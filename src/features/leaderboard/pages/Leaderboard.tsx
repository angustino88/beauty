import { useMemo, useState } from 'react';
import { Card, Empty, Segmented, Tabs } from '@/components/ui/controls';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { DesktopOutlined, ExportOutlined, TeamOutlined } from '@/shared/icons';
import { Button } from '@/components/ui/controls';
import { useAppSelector } from '@/app/store';
import { useLeaderboardState } from '../hooks/useLeaderboardState';
import { useGetPersonaQuery, useGetLabQuery, exportLeaderboard } from '../api';
import { LeaderboardPodium } from '../components/charts/LeaderboardPodium';
import { exportLeaderboardExcel } from '../utils/exportExcel';
import { PersonaTable } from '../components/tables/PersonaTable';
import { LabTable } from '../components/tables/LabTable';
import { LeaderboardDetailModal } from '../components/modals/LeaderboardDetailModal';
import type { RankedPersonaItem, RankedLabItem } from '../types';
import { PageHeader } from '@/components/layout/PageHeader';
import { LoadError } from '@/shared/components/LoadError';
import styles from './Leaderboard.module.css';

const EMPTY_ROWS: never[] = [];

function rankItems<T>(data: T[]): (T & { rank: number })[] {
  return data.map((item, i) => ({ ...item, rank: i + 1 }));
}

// Pins current user to top for visibility while preserving their original rank badge.
function pinCurrentUserToTop(data: RankedPersonaItem[], currentUserId: number | null): RankedPersonaItem[] {
  if (!currentUserId) return data;
  const idx = data.findIndex((x) => x.id === currentUserId);
  if (idx <= 0) return data;
  const selected = data[idx];
  return [selected, ...data.slice(0, idx), ...data.slice(idx + 1)];
}

export default function Leaderboard() {
  const {
    activeTab, setActiveTab,
    rangePreset, setRangePreset,
    filter,
    detailOpen, detailType,
    selectedPersona, selectedLab,
    openPersonaDetail, openLabDetail, closeDetail,
  } = useLeaderboardState();

  const currentUserId = useAppSelector((s) => s.me.id);
  const [exportLoading, setExportLoading] = useState(false);

  // `currentData`: after a period change fails, never show the previous period's ranking as the new one.
  const personaQuery = useGetPersonaQuery(filter);
  const labQuery = useGetLabQuery(filter);
  const personaData = personaQuery.currentData ?? EMPTY_ROWS;
  const labData = labQuery.currentData ?? EMPTY_ROWS;
  const personaLoading = personaQuery.isFetching && !personaQuery.currentData;
  const labLoading = labQuery.isFetching && !labQuery.currentData;

  const rankedPersona = useMemo(() => rankItems(personaData) as RankedPersonaItem[], [personaData]);
  const rankedLab     = useMemo(() => rankItems(labData)     as RankedLabItem[],     [labData]);
  const personaTableData = useMemo(
    () => pinCurrentUserToTop(rankedPersona, currentUserId),
    [rankedPersona, currentUserId],
  );

  async function handleExport() {
    setExportLoading(true);
    try {
      // Export the ranking that is on screen: users on the persona tab, labs on the lab tab.
      const type = activeTab === 'lab' ? 'lab' : 'persona';
      const rows = await exportLeaderboard(filter, type);
      await exportLeaderboardExcel(rows, type, `Leaderboard_${type}_${new Date().toISOString().slice(0, 10)}`);
      notify.success('Leaderboard exported', {
        description: `Exported ${rows.length} ${rows.length === 1 ? 'row' : 'rows'} to Excel.`,
      });
    } catch (err) {
      notify.error('Unable to export leaderboard', {
        description: getApiErrorMessage(err, 'Please try again.'),
      });
    } finally {
      setExportLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Leaderboard"
        description="Who uses the lab most, by person and by lab, for the period you pick."
        controls={
          <Segmented
            value={rangePreset}
            onChange={(v) => setRangePreset(v as typeof rangePreset)}
            options={[
              { label: 'Weekly',   value: 'weekly'   },
              { label: 'Monthly',  value: 'monthly'  },
              { label: 'All time', value: 'all-time' },
            ]}
          />
        }
      />

      <Tabs
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k as 'persona' | 'lab')}
        tabBarExtraContent={{
          right: (
            <Button
              type="primary"
              icon={<ExportOutlined />}
              loading={exportLoading}
              onClick={() => void handleExport()}
              className={styles.exportButton}
            >
              Export
            </Button>
          ),
        }}
        items={[
          {
            key: 'persona',
            label: <span className="lm-tab-label"><TeamOutlined />Members</span>,
            children: (
              <Card variant="borderless" className={styles.card} styles={{ body: { padding: 0 } }}>
                {!personaLoading && personaQuery.error && rankedPersona.length === 0 ? (
                  <LoadError what="the leaderboard" error={personaQuery.error} onRetry={() => void personaQuery.refetch()} />
                ) : !personaLoading && rankedPersona.length === 0 ? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No data for the selected period" style={{ padding: 48 }} />
                ) : (
                  <>
                    <LeaderboardPodium items={rankedPersona.slice(0, 3)} type="persona" loading={personaLoading} />
                    <div className={styles.tableWrap}>
                      <PersonaTable
                        data={personaTableData}
                        loading={personaLoading}
                        currentUserId={currentUserId}
                        onRowClick={openPersonaDetail}
                      />
                    </div>
                  </>
                )}
              </Card>
            ),
          },
          {
            key: 'lab',
            label: <span className="lm-tab-label"><DesktopOutlined />Benches</span>,
            children: (
              <Card variant="borderless" className={styles.card} styles={{ body: { padding: 0 } }}>
                {!labLoading && labQuery.error && rankedLab.length === 0 ? (
                  <LoadError what="the leaderboard" error={labQuery.error} onRetry={() => void labQuery.refetch()} />
                ) : !labLoading && rankedLab.length === 0 ? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No data for the selected period" style={{ padding: 48 }} />
                ) : (
                  <>
                    <LeaderboardPodium items={rankedLab.slice(0, 3)} type="lab" loading={labLoading} />
                    <div className={styles.tableWrap}>
                      <LabTable
                        data={rankedLab}
                        loading={labLoading}
                        onRowClick={openLabDetail}
                      />
                    </div>
                  </>
                )}
              </Card>
            ),
          },
        ]}
      />

      <LeaderboardDetailModal
        open={detailOpen}
        type={detailType}
        userRow={selectedPersona}
        labRow={selectedLab}
        filter={filter}
        onClose={closeDetail}
      />
    </div>
  );
}
