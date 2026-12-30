// src/features/dashboard/components/BenchTable.columns.tsx
import {
  CalendarOutlined,
  LaptopOutlined,
  StarFilled,
  StarOutlined,
} from '@/shared/icons';
import type { ColumnsType } from '@/components/ui/controls';
import type { NavigateFunction } from 'react-router-dom';
import type { MouseEvent, ReactNode } from 'react';
import dayjs from 'dayjs';
import { AvatarRenderer } from '@/components/display/AvatarRenderer';
import { LabStatus } from '@/components/display/LabStatus';
import { MultipleTagCell } from '@/components/display/MultipleTagCell';
import { TooltipButton } from '@/components/layout/TooltipButton';
import { isCurrentlyBooked } from '../types';
import { BENCH_ACTIVITY_META } from '@/shared/status/statusTone';
import type { DashboardState } from '../hooks/useDashboardState';
import { SUMMARY_STATUS_VALUES } from '../types';
import type { DashboardBench, DashboardComputer, BenchFilterOptions } from '../types';

const STATUS_FILTER_OPTIONS = SUMMARY_STATUS_VALUES.map((s) => ({
  value: s,
  text: BENCH_ACTIVITY_META[s]?.label ?? s,
}));

/** One look for "nothing here" in every cell. */
const EMPTY = <span style={{ color: 'var(--lm-text-tertiary)' }} aria-label="None">–</span>;
const benchLabel = (bench: DashboardBench) => bench.name || bench.sku || `bench #${bench.id}`;

/**
 * A cell about the computers on a bench: one line each, in the same order in every such cell, so the lines read
 * across the row. A bench with one computer (or none) keeps the plain cell.
 */
function perComputer(bench: DashboardBench, render: (computer: DashboardComputer | null) => ReactNode) {
  if (bench.computers.length < 2) return render(bench.computing);
  return (
    <div className="computerLines">
      {bench.computers.map((computer) => (
        <div key={computer.id} role="group" aria-label={computer.name || computer.sku}>
          {render(computer)}
        </div>
      ))}
    </div>
  );
}

/** `perComputer` for plain text: a line can't wrap, so a long value is cut off and shown in full on hover. */
function textPerComputer(bench: DashboardBench, pick: (computer: DashboardComputer | null) => string | null | undefined) {
  return perComputer(bench, (computer) => {
    const text = pick(computer);
    if (!text) return EMPTY;
    return bench.computers.length < 2 ? text : <span className="computerText" title={text}>{text}</span>;
  });
}

export interface BuildColumnsParams {
  state: DashboardState;
  filterOptions?: BenchFilterOptions;
  sampleFilters: Array<{ value: string; text: string }>;
  licenseFilters: Array<{ value: string; text: string }>;
  filterHandlers: Record<string, (visible: boolean) => void>;
  handleFavoriteClick: (benchId: number, isFavorite: boolean, e: MouseEvent) => void;
  openModal: (id: number) => void;
  pinActions: boolean;
  navigate: NavigateFunction;
  styles: { favoriteActiveBtn: string };
}

export function buildColumns({
  state,
  filterOptions,
  sampleFilters,
  licenseFilters,
  filterHandlers,
  handleFavoriteClick,
  openModal,
  pinActions,
  navigate,
  styles,
}: BuildColumnsParams): ColumnsType<DashboardBench> {
  const { columnFilters, summaryStatus } = state;

  const groupsList = Array.isArray(filterOptions?.bench_groups) ? filterOptions.bench_groups : [];
  const benchGroupFilters = groupsList.map((g) => ({
    value: g.id,
    text: g.name ?? `Group ${g.id}`,
  }));

  return [
    {
      title: 'Bench group',
      dataIndex: 'bench_group',
      key: 'bench_group',
      align: 'left' as const,
      width: 166,
      render: (g: DashboardBench['bench_group']) => g?.name ? (
        <span className="benchGroup" title={g.name}>{g.name}</span>
      ) : EMPTY,
      filters: benchGroupFilters,
      filterSearch: true,
      filterMultiple: true,
      filteredValue: columnFilters.lab_group_ids.length ? columnFilters.lab_group_ids : null,
      filterOnClose: false,
      filterDropdownProps: { onOpenChange: filterHandlers['bench_group'] },
    },
    {
      title: 'Status',
      key: 'status',
      align: 'left' as const,
      width: 140,
      filters: STATUS_FILTER_OPTIONS,
      filterSearch: true,
      filterMultiple: true,
      filteredValue: !summaryStatus && columnFilters.status.length ? columnFilters.status : null,
      filterOnClose: false,
      filterDropdownProps: { onOpenChange: filterHandlers['status'] },
      render: (_: unknown, record: DashboardBench) => {
        const isBooked = isCurrentlyBooked(record.current_booking);
        const booking = record.current_booking;
        const bookingDetail = isBooked && booking
          ? [
              booking.ends_at ? `until ${dayjs(booking.ends_at).format('HH:mm')}` : '',
              booking.user?.display_name || booking.user?.username || '',
            ].filter(Boolean).join(' · ')
          : undefined;
        return perComputer(record, (computer) => (
          <LabStatus labStatus={computer?.activity_status || 'unknown'} isBooked={isBooked} bookingDetail={bookingDetail} />
        ));
      },
    },
    {
      title: 'Bench name',
      dataIndex: 'name',
      key: 'name',
      align: 'left' as const,
      width: 150,
      render: (_: unknown, record: DashboardBench) => (
        <button type="button" className="benchName" title={benchLabel(record)} onClick={() => openModal(record.id)}>
          {benchLabel(record)}
        </button>
      ),
    },
    {
      title: 'Computer name',
      key: 'comp_name',
      align: 'left' as const,
      width: 150,
      render: (_: unknown, record: DashboardBench) =>
        textPerComputer(record, (computer) => computer?.name),
    },
    {
      title: 'Computer IP',
      key: 'comp_ip',
      align: 'left' as const,
      width: 130,
      render: (_: unknown, record: DashboardBench) =>
        textPerComputer(record, (computer) => computer?.ip_address),
    },
    {
      title: 'Remote user',
      key: 'remote_user',
      align: 'center' as const,
      width: 118,
      render: (_: unknown, record: DashboardBench) => perComputer(record, (computer) => {
        const username = computer?.remote_user;
        const displayName = computer?.remote_user_display_name || username;
        return username ? (
          <AvatarRenderer username={username} displayname={displayName} />
        ) : EMPTY;
      }),
    },
    {
      title: 'Sample',
      key: 'samples',
      align: 'center' as const,
      width: 120,
      render: (_: unknown, record: DashboardBench) => {
        const samples = record.samples;
        return samples.length ? (
          <div className="resourceTags">
            <MultipleTagCell
              val={samples as unknown as Record<string, unknown>[]}
              displayKey="name"
              kind="sample"
            />
          </div>
        ) : EMPTY;
      },
      filters: sampleFilters,
      filterSearch: true,
      filterMultiple: true,
      filteredValue: columnFilters.sample_filter_values.length ? columnFilters.sample_filter_values : null,
      filterOnClose: false,
      filterDropdownProps: { onOpenChange: filterHandlers['samples'] },
    },
    {
      title: 'License',
      key: 'licenses',
      align: 'center' as const,
      width: 132,
      render: (_: unknown, record: DashboardBench) => {
        const licenses = record.licenses;
        return licenses.length ? (
          <div className="resourceTags">
            <MultipleTagCell
              val={licenses as unknown as Record<string, unknown>[]}
              displayKey="name"
              kind="license"
            />
          </div>
        ) : EMPTY;
      },
      filters: licenseFilters,
      filterSearch: true,
      filterMultiple: true,
      filteredValue: columnFilters.license_filter_values.length ? columnFilters.license_filter_values : null,
      filterOnClose: false,
      filterDropdownProps: { onOpenChange: filterHandlers['licenses'] },
    },
    {
      title: 'RDP',
      key: 'rdpFile',
      align: 'center' as const,
      width: 80,
      render: (_: unknown, record: DashboardBench) => perComputer(record, (computer) => {
        const rdpFilePath = computer?.rdp_file_url;
        const href = rdpFilePath
          ? /^https?:\/\//i.test(rdpFilePath)
            ? rdpFilePath
            : `${import.meta.env.VITE_APP_URL || ''}${rdpFilePath.startsWith('/') ? rdpFilePath.slice(1) : rdpFilePath}`
          : undefined;

        const computerName = computer?.name || computer?.sku;
        return (
          <TooltipButton
            tooltip={`Download the remote desktop (.rdp) file for ${computerName || benchLabel(record)}`}
            disabledReason={computerName ? `No remote desktop file for ${computerName}` : 'No computer is mapped to this bench'}
            icon={<LaptopOutlined />}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            disabled={!rdpFilePath}
          />
        );
      }),
    },
    {
      title: 'Actions',
      key: 'action',
      fixed: pinActions ? 'right' : undefined,
      align: 'center' as const,
      width: 116,
      render: (_: unknown, bench: DashboardBench) => (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          <TooltipButton
            placement="top"
            tooltip={bench.is_favorite ? `Remove ${benchLabel(bench)} from favorites` : `Add ${benchLabel(bench)} to favorites`}
            type="text"
            size="small"
            icon={
              bench.is_favorite ? (
                <StarFilled style={{ color: 'var(--lm-warning-solid)', fontSize: 16 }} />
              ) : (
                <StarOutlined style={{ fontSize: 16 }} />
              )
            }
            className={bench.is_favorite ? styles.favoriteActiveBtn : undefined}
            onClick={(e) => handleFavoriteClick(bench.id, !!bench.is_favorite, e)}
            style={{ padding: 0, border: 'none', alignSelf: 'center' }}
          />
          <TooltipButton
            placement="top"
            tooltip={`Book ${benchLabel(bench)}`}
            disabledReason="Can't book: no computer is mapped to this bench"
            disabled={!bench.computing}
            icon={<CalendarOutlined />}
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/booking-calendar?action=create&bench_ids=${bench.id}`);
            }}
          />
        </div>
      ),
    },
  ];
}
