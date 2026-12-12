import { useEffect, useRef, useState } from 'react';
import { Button, Modal, Select, Space, Switch, Tooltip } from 'antd';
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
  onClose: () => void;
  onDetected: (rawValue: string, options: { keepOpen: boolean }) => void;
}

const SUPPORTED_FORMATS = ['QR Code', 'Code 128', 'Code 39', 'Data Matrix', 'EAN-13'] as const;
const CONTINUOUS_DUPLICATE_COOLDOWN_MS = 1600;

export function CameraQrModal({
  open,
  rapidPassMode = false,
  onClose,
  onDetected,
}: CameraQrModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const onDetectedRef = useRef(onDetected);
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
  }, [onDetected]);

  useEffect(() => {
    continuousRef.current = continuousMode;
  }, [continuousMode]);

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
        setCapturedCount(0);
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

        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!cancelled) {
          const videoInputs = devices
            .filter((device) => device.kind === 'videoinput')
            .map((device, index) => ({
              deviceId: device.deviceId,
              label: device.label || `Camera ${index + 1}`,
            }));
          setCameras(videoInputs);
          setStatusText('Align QR code or barcode inside frame');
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

                if (!isCoolingDown) {
                  lastReadRef.current = { value, at: now };
                  setDetectedFlash(true);
                  setCapturedCount((prev) => prev + 1);
                  setStatusText(`Captured: ${value.slice(0, 32)}${value.length > 32 ? '…' : ''}`);

                  if (!continuousRef.current) {
                    stopStream();
                    onDetectedRef.current(value, { keepOpen: false });
                    return;
                  }

                  onDetectedRef.current(value, { keepOpen: true });
                  if (flashTimerRef.current !== null) {
                    window.clearTimeout(flashTimerRef.current);
                  }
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
          rafId = requestAnimationFrame((nextTs) => {
            void scanFrame(nextTs);
          });
        };

        rafId = requestAnimationFrame((ts) => {
          void scanFrame(ts);
        });
      } catch (err) {
        if (cancelled) return;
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
          <span>Camera QR &amp; Barcode Scanner</span>
        </Space>
      )}
      open={open}
      onCancel={onClose}
      footer={(
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ fontSize: 12, color: 'var(--lm-text-tertiary)' }}>
            {rapidPassMode
              ? 'Rapid-Pass active: new scans auto-record PASS'
              : 'Standard mode: scanned asset opens for inspection'}
          </span>
          <Button onClick={onClose}>
            {capturedCount > 0 ? `Done (${capturedCount} scanned)` : 'Close'}
          </Button>
        </div>
      )}
      destroyOnHidden
      width={580}
    >
      {!supported ? (
        <InlineAlert
          variant="info"
          title="Native camera barcode decoding is unavailable in this browser"
          description="Live camera decoding uses the browser's BarcodeDetector API (supported in Chrome and Edge). Your USB barcode/QR scanner and manual SKU/UID lookup work in every browser."
        />
      ) : (
        <div className={styles.cameraContainer}>
          <div className={styles.cameraControlsBar}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 220px' }}>
              {cameras.length > 1 && (
                <Select
                  size="small"
                  style={{ flex: 1, minWidth: 160 }}
                  value={selectedDeviceId ?? cameras[0]?.deviceId}
                  onChange={setSelectedDeviceId}
                  options={cameras.map((cam) => ({ value: cam.deviceId, label: cam.label }))}
                  aria-label="Select camera"
                />
              )}

              {torchSupported && (
                <Tooltip title={torchEnabled ? 'Turn off flashlight' : 'Turn on flashlight'}>
                  <Button
                    size="small"
                    type={torchEnabled ? 'primary' : 'default'}
                    icon={torchEnabled ? <Flashlight size={13} /> : <FlashlightOff size={13} />}
                    onClick={() => void handleToggleTorch()}
                  >
                    Torch
                  </Button>
                </Tooltip>
              )}

              <Tooltip title="Restart video feed">
                <Button
                  size="small"
                  icon={<RefreshCw size={13} />}
                  onClick={() => setRestartTick((n) => n + 1)}
                  aria-label="Restart camera"
                />
              </Tooltip>
            </div>

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                fontSize: 12,
                color: 'var(--lm-text-secondary)',
                cursor: 'pointer',
              }}
            >
              <Switch
                size="small"
                checked={continuousMode}
                onChange={setContinuousMode}
                aria-label="Keep camera open for continuous scanning"
              />
              <span>Continuous scan</span>
            </label>
          </div>

          {errorMessage ? (
            <InlineAlert
              variant="error"
              title="Camera unavailable"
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
                  {!detectedFlash && <span className={styles.cameraSweepLine} />}
                </div>
                <div className={styles.cameraHudBottom}>
                  <span className={styles.cameraStatusBadge}>
                    {detectedFlash ? (
                      <CheckCircle2 size={13} aria-hidden="true" style={{ color: '#4ade80' }} />
                    ) : (
                      <ScanLine size={13} aria-hidden="true" />
                    )}
                    <span>{statusText}</span>
                  </span>
                  {capturedCount > 0 && (
                    <span className={styles.cameraStatusBadge}>
                      {capturedCount} captured
                    </span>
                  )}
                </div>
              </div>

              <div className={styles.cameraFormatStrip}>
                <span>Supported symbologies</span>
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
