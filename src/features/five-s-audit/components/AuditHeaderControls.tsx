import { useNavigate } from 'react-router-dom';
import { FileText, MoreHorizontal, Printer, Repeat } from 'lucide-react';
import { Dropdown, type MenuProps } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import type { FiveSAuditDetailRead } from '@/shared/api/generated/api';
import { confirmAction, getApiErrorMessage, notify } from '@/shared/notifications';
import { useCancelFiveSAuditMutation } from '../api';
import { useAuditActions } from '../hooks/useAuditActions';
import { auditPath, FIVE_S_HOME } from '../utils/paths';

/** Header buttons of an audit in progress: print the sheet, switch entry mode, cancel. */
export function AuditHeaderControls({ audit }: { audit: FiveSAuditDetailRead }) {
  const navigate = useNavigate();
  const { setEntryMode } = useAuditActions(audit);
  const [cancel] = useCancelFiveSAuditMutation();
  const isPaper = audit.entry_mode.value === 'paper';
  const items: MenuProps['items'] = [
    {
      key: 'switch',
      icon: <Repeat />,
      label: isPaper ? 'Switch to direct entry' : 'Switch to paper entry',
      disabled: !audit.capabilities.can_enter,
    },
    { key: 'report', icon: <FileText />, label: 'Preview report' },
    { type: 'divider' },
    { key: 'cancel', label: 'Cancel audit', danger: true, disabled: !audit.capabilities.can_cancel },
  ];
  const onMenu: MenuProps['onClick'] = async ({ key }) => {
    if (key === 'switch') {
      if (await setEntryMode(isPaper ? 'live' : 'paper')) navigate(auditPath(audit.id, isPaper ? 'run' : 'enter'));
    } else if (key === 'report') {
      navigate(auditPath(audit.id, 'report'));
    } else if (key === 'cancel') {
      confirmAction({
        title: 'Cancel this audit?',
        description: 'Answers and photos are kept for the record, its open fixes are cancelled too, and the target can be audited again.',
        confirmText: 'Cancel audit',
        variant: 'danger',
        onConfirm: async () => {
          try {
            await cancel({ id: audit.id, body: { reason: '' } }).unwrap();
            notify.success('Audit cancelled');
            navigate(FIVE_S_HOME);
          } catch (error) {
            notify.error('The audit was not cancelled', { description: getApiErrorMessage(error, 'Please try again.') });
          }
        },
      });
    }
  };
  return (
    <>
      <Button variant="outline" onClick={() => navigate(auditPath(audit.id, 'sheet'))}>
        <Printer />
        Print sheet
      </Button>
      <Dropdown menu={{ items, onClick: onMenu }}>
        <Button variant="outline" size="icon" aria-label="More actions">
          <MoreHorizontal />
        </Button>
      </Dropdown>
    </>
  );
}
