import { useEffect, useRef, useState } from 'react';
import { Button, Modal, Select, Space, Switch, Tooltip } from '@/components/ui/controls';
import { Camera, CheckCircle2, Flashlight, FlashlightOff, RefreshCw, ScanLine } from 'lucide-react';
import { InlineAlert } from '@/shared/notifications';
import {
  getBarcodeDetectorCtor,
  isNativeCameraScannerSupported,
} from '../utils/cameraSupport';
import styles from '../pages/ResourceAuditPage.module.css';

interface CameraQrModalProps {
  open: boolean;
  rapidPassMode?: boolean;
  /** Footer line for a page that does something else with the label. */
  hint?: string;
  onClose: () => void;
  onDetected: (rawValue: string) => Promise<'queued' | 'recorded' | undefined>;
}

const SUPPORTED_FORMATS = ['QR Code', 'Code 128', 'Code 39', 'Data Matrix', 'EAN-13'] as const;
const CONTINUOUS_DUPLICATE_COOLDOWN_MS = 1600;

export function CameraQrModal({
  open,
  rapidPassMode = false,
  hint = 'Review the resource before saving.',
  onClose,
  onDetected,
}: CameraQrModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const onDetectedRef = useRef(onDetected);
  const closeRef = useRef(onClose);
  const [processing, setProcessing] = useState(false);
  const [activeDeviceId, setActiveDeviceId] = useState<string>();
  const continuousRef = useRef(false);
  const lastReadRef = useRef<{ value: string; at: number }>({ value: '', at: 0 });
  const flashTimerRef = useRef<number | null>(null);

  const [cameras, setCameras] = useState<Array<{ deviceId: string; label: string }>>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(undefined);
  const [continuousMode, setContinuousMode] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [detectedFlash, setDetectedFlash] = useState(false);
  const [capturedCount, setCapturedCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string>('Starting camera…');
  const [restartTick, setRestartTick] = useState(0);

  useEffect(() => {
    onDetectedRef.current = onDetected;
    closeRef.current = onClose;
  }, [onClose, onDetected]);

  useEffect(() => {
    continuousRef.current = rapidPassMode && continuousMode;
  }, [continuousMode, rapidPassMode]);

  useEffect(() => {
    if (!open) return () => undefined;

    const Detector = getBarcodeDetectorCtor();
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      return () => undefined;
    }

    let cancelled = false;
    let rafId: number | null = null;
    let lastDetectAt = 0;

    const stopStream = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = null;
      }
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    const start = async () => {
      try {
        setErrorMessage(null);
        setTorchEnabled(false);
        setTorchSupported(false);
        setDetectedFlash(false);
        setStatusText('Requesting camera permission…');

        const constraints: MediaStreamConstraints = {
          audio: false,
          video: selectedDeviceId
            ? { deviceId: { exact: selectedDeviceId } }
            : { facingMode: { ideal: 'environment' } },
        };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        const primaryTrack = stream.getVideoTracks()[0];
        setActiveDeviceId(primaryTrack?.getSettings?.().deviceId);
        if (primaryTrack && typeof primaryTrack.getCapabilities === 'function') {
          const caps = primaryTrack.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
          if (!cancelled) {
            setTorchSupported(Boolean(caps.torch));
          }
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        if (cancelled) return;
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        if (cancelled) return;
        if (!cancelled) {
          const videoInputs = devices
            .filter((device) => device.kind === 'videoinput')
            .map((device, index) => ({
              deviceId: device.deviceId,
              label: device.label || `Camera ${index + 1}`,
            }));
          setCameras(videoInputs);
          setStatusText('Center one code in the frame');
        }

        const detector = new Detector({
          formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'data_matrix'],
        });

        const scanFrame = async (timestamp: number) => {
          if (cancelled) return;
          if (timestamp - lastDetectAt >= 180 && videoRef.current && videoRef.current.readyState >= 2) {
            lastDetectAt = timestamp;
            try {
              const results = await detector.detect(videoRef.current);
              const hit = results.find((item) => item.rawValue && item.rawValue.trim().length > 0);
              if (hit?.rawValue && !cancelled) {
                const value = hit.rawValue.trim();
                const now = Date.now();
                const isCoolingDown =
                  lastReadRef.current.value === value
                  && now - lastReadRef.current.at < CONTINUOUS_DUPLICATE_COOLDOWN_MS;

                // Keep a stationary label suppressed while it remains in view.
                lastReadRef.current = { value, at: now };
                if (!isCoolingDown) {
                  setProcessing(true);
                  setStatusText('Checking label…');
                  setDetectedFlash(false);
                  if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
                  let result;
                  try {
                    result = await onDetectedRef.current(value);
                  } catch {
                    if (cancelled) return;
                    setProcessing(false);
                    stopStream();
                    setErrorMessage('Could not finish this scan. Check the audit log before retrying.');
                    return;
                  }
                  if (cancelled) return;
                  setProcessing(false);
                  // Inspection, ambiguous matches and errors need the page underneath.
                  if (!continuousRef.current || !result) {
                    stopStream();
                    closeRef.current();
                    return;
                  }

                  lastReadRef.current = { value, at: Date.now() };
                  setCapturedCount((prev) => prev + 1);
                  setDetectedFlash(true);
                  setStatusText(result === 'queued' ? 'PASS queued offline' : 'PASS saved');
                  flashTimerRef.current = window.setTimeout(() => {
                    setDetectedFlash(false);
                    setStatusText('Ready for next label…');
                  }, 900);
                }
              }
            } catch {
              // Ignore transient frame decoding errors and continue scanning.
            }
          }
          if (cancelled) return;
          rafId = requestAnimationFrame((nextTs) => {
            void scanFrame(nextTs);
          });
        };

        rafId = requestAnimationFrame((ts) => {
          void scanFrame(ts);
        });
      } catch (err) {
        if (cancelled) return;
        stopStream();
        const message =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Camera access was denied. Allow camera permissions in your browser or use your USB barcode scanner.'
            : 'Unable to access a camera on this device. Your USB barcode scanner and manual SKU search remain ready.';
        setErrorMessage(message);
      }
    };

    void start();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open, selectedDeviceId, restartTick]);

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    const next = !torchEnabled;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchEnabled(next);
    } catch {
      // Hardware refused torch toggle; keep UI accurate
    }
  };

  const supported = isNativeCameraScannerSupported();

  return (
    <Modal
      title={(
        <Space size={8}>
          <Camera size={16} aria-hidden="true" />
          <span>Scan QR or barcode</span>
        </Space>
      )}
      centered
      open={open}
      onCancel={onClose}
      afterClose={() => {
        setCapturedCount(0);
        setContinuousMode(false);
        setProcessing(false);
        lastReadRef.current = { value: '', at: 0 };
      }}
      footer={(
        <div className={styles.cameraFooter}>
          <span>
            {supported && !errorMessage && (rapidPassMode
              ? 'Rapid-Pass automatically passes eligible matches.'
              : hint)}
          </span>
          <Button size="large" onClick={onClose}>
            {!supported || errorMessage ? 'Back to search' : capturedCount ? 'Done' : 'Close'}
          </Button>
        </div>
      )}
      destroyOnHidden
      width={580}
    >
      {!supported ? (
        <InlineAlert
          variant="info"
          title="Camera scanning is unavailable"
          description="Use a USB scanner or search by SKU, serial number or name. Camera scanning requires a secure connection and a browser with barcode detection."
        />
      ) : (
        <div className={styles.cameraContainer}>
          <div className={styles.cameraControlsBar}>
            {cameras.length > 1 && (
              <Select
                size="large"
                className={styles.cameraSelect}
                disabled={processing}
                value={activeDeviceId ?? selectedDeviceId}
                placeholder="Select camera"
                onChange={setSelectedDeviceId}
                options={cameras.map((cam) => ({ value: cam.deviceId, label: cam.label }))}
                aria-label="Select camera"
              />
            )}
            {torchSupported && !errorMessage && (
              <Tooltip title="Flashlight">
                <Button
                  size="large"
                  type={torchEnabled ? 'primary' : 'default'}
                  icon={torchEnabled ? <Flashlight size={20} /> : <FlashlightOff size={20} />}
                  onClick={() => void handleToggleTorch()}
                  aria-label="Flashlight"
                  aria-pressed={torchEnabled}
                />
              </Tooltip>
            )}
            {!errorMessage && (
              <Tooltip title="Restart camera">
                <Button
                  size="large"
                  disabled={processing}
                  icon={<RefreshCw size={16} />}
                  onClick={() => setRestartTick((n) => n + 1)}
                  aria-label="Restart camera"
                />
              </Tooltip>
            )}
          </div>

          {errorMessage ? (
            <InlineAlert
              variant="error"
              title="Scanning paused"
              description={errorMessage}
              onRetry={() => setRestartTick((n) => n + 1)}
            />
          ) : (
            <>
              <div className={styles.cameraViewport}>
                <video
                  ref={videoRef}
                  className={styles.cameraVideo}
                  muted
                  playsInline
                  autoPlay
                />
                <div className={styles.cameraScrim} aria-hidden="true" />
                <div className={styles.cameraReticleFrame} aria-hidden="true">
                  <span
                    className={`${styles.cameraCorner} ${styles.cameraCornerTL} ${detectedFlash ? styles.cameraCornerDetected : ''}`}
                  />
                  <span
                    className={`${styles.cameraCorner} ${styles.cameraCornerTR} ${detectedFlash ? styles.cameraCornerDetected : ''}`}
                  />
                  <span
                    className={`${styles.cameraCorner} ${styles.cameraCornerBL} ${detectedFlash ? styles.cameraCornerDetected : ''}`}
                  />
                  <span
                    className={`${styles.cameraCorner} ${styles.cameraCornerBR} ${detectedFlash ? styles.cameraCornerDetected : ''}`}
                  />
                  {!processing && !detectedFlash && <span className={styles.cameraSweepLine} />}
                </div>
                <div className={styles.cameraHudBottom} role="status" aria-atomic="true">
                  <span className={styles.cameraStatusBadge}>
                    {detectedFlash ? (
                      <CheckCircle2 size={14} aria-hidden="true" style={{ color: '#4ade80' }} />
                    ) : (
                      <ScanLine size={14} aria-hidden="true" />
                    )}
                    <span>{statusText}</span>
                  </span>
                  {capturedCount > 0 && (
                    <span className={styles.cameraStatusBadge}>
                      {capturedCount} passed
                    </span>
                  )}
                </div>
              </div>

              {rapidPassMode && (
                <label className={styles.cameraContinuous}>
                  <span>
                    <strong>Continuous scan</strong>
                    <span>Keep scanning until a label needs review.</span>
                  </span>
                  <Switch
                    checked={continuousMode}
                    disabled={processing}
                    onChange={setContinuousMode}
                    aria-label="Continuous scan"
                  />
                </label>
              )}
              <div className={styles.cameraFormatStrip}>
                <span>Formats</span>
                <div className={styles.formatChips}>
                  {SUPPORTED_FORMATS.map((fmt) => (
                    <span key={fmt} className={styles.formatChip}>
                      {fmt}
                    </span>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
