import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, Printer } from 'lucide-react';
import { Modal, Segmented, Select } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import { usePermission } from '@/features/auth/hooks/useCan';
import type { FiveSEntryModeEnum, FiveSTargetTypeEnum } from '@/shared/api/generated/api';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import { useListFiveSTargetOptionsQuery, useListFiveSTemplatesQuery, useStartFiveSAuditMutation } from '../api';
import { auditPath } from '../utils/paths';
import type { ScannedPlace } from '../utils/scannedPlace';
import { ScanPlaceField } from './ScanPlaceField';

const LAST_MODE_KEY = 'lm.fiveS.lastEntryMode';
const TARGET_TYPES: { value: FiveSTargetTypeEnum; label: string }[] = [
  { value: 'room', label: 'Room' },
  { value: 'station', label: 'Station' },
  { value: 'bench', label: 'Bench' },
];

interface StartFiveSAuditModalProps {
  open: boolean;
  onClose: () => void;
  /** Preselect a target, e.g. from a resource page. */
  initialTarget?: { type: FiveSTargetTypeEnum; id: number; name: string };
}

function readLastMode(): FiveSEntryModeEnum | null {
  try {
    const value = window.localStorage.getItem(LAST_MODE_KEY);
    return value === 'live' || value === 'paper' ? value : null;
  } catch {
    return null;
  }
}

/**
 * Start a 5S audit: pick the target and the checklist, then choose how to enter results. "Enter now" and
 * "Print sheet, enter later" are equal choices; the last one used on this device is marked.
 */
export function StartFiveSAuditModal({ open, onClose, initialTarget }: StartFiveSAuditModalProps) {
  const navigate = useNavigate();
  const canLookUp = usePermission('lab_operations.manage'); // who may use the label lookup
  const [targetType, setTargetType] = useState<FiveSTargetTypeEnum>(initialTarget?.type ?? 'room');
  const [targetId, setTargetId] = useState<number | undefined>(initialTarget?.id);
  const [scanned, setScanned] = useState<ScannedPlace | null>(null);
  const [search, setSearch] = useState('');
  const [pickedTemplateId, setTemplateId] = useState<number | undefined>();
  const [openAuditId, setOpenAuditId] = useState<number | null>(null);
  const lastMode = open ? readLastMode() : null;
  const templates = useListFiveSTemplatesQuery(undefined, { skip: !open });
  const targets = useListFiveSTargetOptionsQuery({ targetType, q: search }, { skip: !open || Boolean(initialTarget) });
  const [startAudit, { isLoading, error }] = useStartFiveSAuditMutation();

  const usable = useMemo(
    () => (templates.data ?? []).filter((t) => t.published_version && t.target_types.some((k) => k?.value === targetType)),
    [templates.data, targetType],
  );
  // The picked checklist, or the first one that fits this kind of target.
  const templateId = usable.some((t) => t.id === pickedTemplateId) ? pickedTemplateId : usable[0]?.id;
  const close = () => {
    setOpenAuditId(null);
    onClose();
  };

  const start = async (entryMode: FiveSEntryModeEnum) => {
    if (!targetId || !templateId) return;
    try {
      window.localStorage.setItem(LAST_MODE_KEY, entryMode);
    } catch {
      /* private mode: nothing to remember */
    }
    try {
      const audit = await startAudit({ templateId, entryMode, targetType, targetId }).unwrap();
      notify.success(entryMode === 'paper' ? 'Audit started. Print the sheet next.' : 'Audit started');
      close();
      navigate(entryMode === 'paper' ? auditPath(audit.id, 'sheet') : auditPath(audit.id));
    } catch (failure) {
      const body = (failure as { data?: { error?: { code?: string; details?: { field?: string; message?: string }[] } } }).data;
      if (body?.error?.code === 'five_s_audit_open') {
        const detail = body.error.details?.find((d) => d.field === 'open_audit_id');
        setOpenAuditId(detail?.message ? Number(detail.message) : null);
      }
    }
  };

  // The list holds one page of names, so a scanned place may not be on it yet.
  const listed = targets.data ?? [];
  const missing = scanned && scanned.type === targetType && !listed.some((t) => t.id === scanned.id) ? scanned : null;
  const targetOptions = initialTarget
    ? [{ value: initialTarget.id, label: initialTarget.name }]
    : listed.map((t) => ({ value: t.id, label: t.sku && t.sku !== t.name ? `${t.name} (${t.sku})` : t.name }));
  if (missing) targetOptions.unshift({ value: missing.id, label: missing.name });
  const ready = Boolean(targetId && templateId) && !isLoading;

  return (
    <Modal open={open} onCancel={close} title="Start a 5S audit" footer={null} width={520} destroyOnHidden>
      <div className="tw:flex tw:flex-col tw:gap-4">
        <p className="tw:m-0 tw:text-sm tw:text-text-secondary">
          Audit one room, station or bench against a checklist. Enter results on a company computer or tablet in
          the room, or print the sheet, walk the room and enter it later.
        </p>
        {!initialTarget && canLookUp && (
          <ScanPlaceField
            onScanned={(place) => {
              setScanned(place);
              setTargetId(place?.id);
              if (place) setTargetType(place.type);
              setSearch('');
              setOpenAuditId(null);
            }}
          />
        )}
        {!initialTarget && (
          <label className="tw:flex tw:flex-col tw:gap-1.5">
            <span className="tw:text-xs tw:font-medium tw:text-text-secondary">What to audit</span>
            <Segmented<FiveSTargetTypeEnum>
              block
              options={TARGET_TYPES}
              value={targetType}
              onChange={(value) => {
                setTargetType(value as FiveSTargetTypeEnum);
                setTargetId(undefined);
                setSearch('');
              }}
            />
          </label>
        )}
        <label className="tw:flex tw:flex-col tw:gap-1.5">
          <span className="tw:text-xs tw:font-medium tw:text-text-secondary">
            {TARGET_TYPES.find((t) => t.value === targetType)?.label}
          </span>
          <Select<number>
            showSearch
            filterOption={false}
            onSearch={setSearch}
            loading={targets.isFetching}
            placeholder="Search by name or SKU"
            value={targetId}
            onChange={(value) => setTargetId(value as number)}
            options={targetOptions}
            disabled={Boolean(initialTarget)}
          />
        </label>
        <label className="tw:flex tw:flex-col tw:gap-1.5">
          <span className="tw:text-xs tw:font-medium tw:text-text-secondary">Checklist</span>
          <Select<number>
            value={templateId}
            onChange={(value) => setTemplateId(value as number)}
            loading={templates.isFetching}
            placeholder="No checklist for this kind of target"
            options={usable.map((t) => ({
              value: t.id,
              label: `${t.name} · ${t.published_version?.check_count ?? 0} checks`,
            }))}
          />
        </label>
        {openAuditId ? (
          <InlineAlert
            variant="warning"
            title="This target already has an open audit"
            description={
              <Button variant="link" onClick={() => { close(); navigate(auditPath(openAuditId)); }}>
                Open it
              </Button>
            }
          />
        ) : error ? (
          <InlineAlert variant="error" title="Could not start the audit" description={getApiErrorMessage(error, 'Please try again.')} />
        ) : null}
        <div className="tw:grid tw:grid-cols-1 tw:gap-2 tw:sm:grid-cols-2">
          <Button variant="outline" size="lg" disabled={!ready} onClick={() => start('live')}>
            <ClipboardList />
            Enter now{lastMode === 'live' ? ' (last used)' : ''}
          </Button>
          <Button variant="outline" size="lg" disabled={!ready} onClick={() => start('paper')}>
            <Printer />
            Print sheet, enter later{lastMode === 'paper' ? ' (last used)' : ''}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
