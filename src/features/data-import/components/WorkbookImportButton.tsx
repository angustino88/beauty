import { useState } from 'react';
import { Button as ImportButton } from '@/components/ui/controls';
import { UploadOutlined } from '@/shared/icons';
import { FileSpreadsheet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePermission } from '@/features/auth/hooks/useCan';
import WorkbookImportModal from './WorkbookImportModal';

/** Excel import / export (workbook covers every resource, licenses included) for holders of workbook.import (Lab Administrators); renders nothing for everyone else (the API enforces it too). */
export default function WorkbookImportButton({ variant = 'professional' }: { variant?: 'professional' | 'shared' }) {
  const canImport = usePermission('workbook.import');
  const [open, setOpen] = useState(false);
  if (!canImport) return null;
  return (
    <>
      <span className="tw:contents" data-tour="workbook-import">
      {variant === 'shared' ? (
        <ImportButton icon={<UploadOutlined />} onClick={() => setOpen(true)}>Excel import / export</ImportButton>
      ) : (
        // Same control as the neighbouring "View options" button (outline, 36px high).
        <Button variant="outline" onClick={() => setOpen(true)}><FileSpreadsheet />Excel import / export</Button>
      )}
      </span>
      {open && <WorkbookImportModal open={open} onClose={() => setOpen(false)} />}
    </>
  );
}
