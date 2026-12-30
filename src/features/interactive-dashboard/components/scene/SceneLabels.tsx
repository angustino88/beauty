import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Matrix4, type Camera } from "three";
import { LabelContext } from "../../hooks/useSceneLabel";
import { LabelRegistry } from "../../utils/labelRegistry";

/** Labels are placed at most this often while the camera moves; they follow it in between. */
const LAYOUT_EVERY_MS = 150;

/**
 * Name tags of the room. Where two would cover each other only the more important one is shown, so a full hall stays
 * readable; the rest appear as the camera comes closer.
 */
export function SceneLabels({ children }: { children: ReactNode }) {
  const invalidate = useThree((state) => state.invalidate);
  const [registry] = useState(() => new LabelRegistry(() => invalidate()));
  return (
    <LabelContext value={registry}>
      {children}
      <LabelLayout registry={registry} />
    </LabelContext>
  );
}

function LabelLayout({ registry }: { registry: LabelRegistry }) {
  const last = useRef({ at: -Infinity, view: new Matrix4(), width: 0, height: 0 });
  const trailing = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (trailing.current) clearTimeout(trailing.current);
  }, []);

  useFrame(({ camera, size, invalidate }) => {
    const view = viewMatrix(camera);
    const { current } = last;
    const moved = !view.equals(current.view) || size.width !== current.width || size.height !== current.height;
    if (!moved && !registry.changed) return;
    const now = performance.now();
    const wait = current.at + LAYOUT_EVERY_MS - now;
    if (wait > 0) {
      // The camera may stop before the time is up, and a still room draws no frames of its own.
      trailing.current ??= setTimeout(() => {
        trailing.current = null;
        invalidate();
      }, wait);
      return;
    }
    last.current = { at: now, view, width: size.width, height: size.height };
    registry.layout(camera, size);
  });
  return null;
}

function viewMatrix(camera: Camera) {
  return new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
}
