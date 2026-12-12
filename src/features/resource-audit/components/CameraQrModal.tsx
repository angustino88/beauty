import { useEffect, useRef, useState } from 'react';
import { Button, Modal, Select, Space } from 'antd';
import { Camera, RefreshCw } from 'lucide-react';
import { InlineAlert } from '@/shared/notifications';
import {
  getBarcodeDetectorCtor,
  isNativeCameraScannerSupported,
} from '../utils/cameraSupport';
import styles from '../pages/ResourceAuditPage.module.css';

interface CameraQrModalProps {
  open: boolean;
  onClose: () => void;
  onDetected: (rawValue: string) => void;
}

export function CameraQrModal({ open, onClose, onDetected }: CameraQrModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const onDetectedRef = useRef(onDetected);

  const [cameras, setCameras] = useState<Array<{ deviceId: string; label: string }>>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(undefined);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string>('Starting camera...');
  const [restartTick, setRestartTick] = useState(0);

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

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
        setStatusText('Requesting camera permission...');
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
          setStatusText('Point the camera at a Lab Mango QR sticker or barcode');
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
                stopStream();
                onDetectedRef.current(hit.rawValue);
                return;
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
      footer={[
        <Button key="close" onClick={onClose}>
          Close
        </Button>,
      ]}
      destroyOnHidden
      width={560}
    >
      {!supported ? (
        <InlineAlert
          variant="info"
          title="Native camera barcode decoding is unavailable in this browser"
          description="Live camera decoding uses the browser's BarcodeDetector API (supported in Chrome and Edge). Your USB barcode/QR scanner and manual SKU/UID lookup work in every browser."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {cameras.length > 1 && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <Select
                style={{ flex: 1 }}
                value={selectedDeviceId ?? cameras[0]?.deviceId}
                onChange={setSelectedDeviceId}
                options={cameras.map((cam) => ({ value: cam.deviceId, label: cam.label }))}
                aria-label="Select camera"
              />
              <Button
                icon={<RefreshCw size={14} />}
                onClick={() => setRestartTick((n) => n + 1)}
              >
                Restart
              </Button>
            </div>
          )}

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
                <div className={styles.cameraReticle} aria-hidden="true" />
              </div>
              <div style={{ fontSize: 12, color: 'var(--lm-text-tertiary)', textAlign: 'center' }}>
                {statusText}
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
