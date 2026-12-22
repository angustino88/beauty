import { useState } from 'react';
import { Camera } from 'lucide-react';
import { Input } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import { CameraQrModal } from '@/features/resource-audit/components/CameraQrModal';
import { useLazyLookupAuditResourcesQuery } from '@/features/resource-audit/api';
import { parseScanPayload } from '@/features/resource-audit/utils/parseScanPayload';
import { InlineAlert, getApiErrorMessage } from '@/shared/notifications';
import { PLACE_TYPES, placeFromLookup, type ScannedPlace } from '../utils/scannedPlace';

const LABEL_MAX_LENGTH = 100;

interface ScanPlaceFieldProps {
  /** The place the label names; null as soon as a new label is read, so a failed scan never keeps the last place. */
  onScanned: (place: ScannedPlace | null) => void;
}

/** Finds the place from its QR label: with the camera, a handheld scanner (it types and presses Enter) or by hand. */
export function ScanPlaceField({ onScanned }: ScanPlaceFieldProps) {
  const [text, setText] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [lookup, { isFetching }] = useLazyLookupAuditResourcesQuery();

  const find = async (raw: string): Promise<undefined> => {
    const label = parseScanPayload(raw);
    if (label.kind === 'empty') return;
    setMessage(null);
    onScanned(null);
    if (label.value.length > LABEL_MAX_LENGTH) {
      setMessage('This is not a Lab Mango label. Pick the place from the list below.');
      return;
    }
    try {
      const result = placeFromLookup(await lookup({ q: label.value, types: PLACE_TYPES }).unwrap(), label.value);
      if ('place' in result) {
        setText('');
        onScanned(result.place);
      } else {
        setMessage(result.message);
      }
    } catch (failure) {
      setMessage(getApiErrorMessage(failure, 'The label could not be looked up. Pick the place from the list below.'));
    }
  };

  return (
    <div className="tw:flex tw:flex-col tw:gap-1.5">
      <label htmlFor="five-s-scan-label" className="tw:text-xs tw:font-medium tw:text-text-secondary">
        Scan or type the label
      </label>
      <div className="tw:flex tw:gap-2">
        <Input
          id="five-s-scan-label"
          className="tw:min-w-0 tw:flex-1"
          value={text}
          autoComplete="off"
          placeholder="SKU on the QR label, then Enter"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            void find(event.currentTarget.value);
          }}
        />
        <Button variant="outline" disabled={isFetching} onClick={() => setCameraOpen(true)}>
          <Camera />
          Scan
        </Button>
      </div>
      {message && <InlineAlert variant="warning" title={message} />}
      <CameraQrModal
        open={cameraOpen}
        hint="Point the camera at the label of a room, station or bench."
        onClose={() => setCameraOpen(false)}
        onDetected={find}
      />
    </div>
  );
}
