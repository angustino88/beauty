import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { CablePreview } from '../../types';

const PREVIEW_COLOR = '#f8fafc';

function PreviewPath({ points }: { points: [number, number, number][] }) {
  const geometry = useMemo(() => {
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < points.length - 1; i++) {
      path.add(new THREE.LineCurve3(new THREE.Vector3(...points[i]), new THREE.Vector3(...points[i + 1])));
    }
    // Sampled finely, so that the corners stay where the bends are.
    return new THREE.TubeGeometry(path, 240, 0.045, 6, false);
  }, [points]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  // Drawn over everything else: a route behind a rack still has to be seen while it is edited.
  return (
    <>
      <mesh geometry={geometry} renderOrder={20}>
        <meshBasicMaterial color={PREVIEW_COLOR} transparent opacity={0.9} depthTest={false} toneMapped={false} />
      </mesh>
      {points.slice(1, -1).map((point, index) => (
        <mesh key={index} position={point} renderOrder={21}>
          <sphereGeometry args={[0.11, 12, 12]} />
          <meshBasicMaterial color={PREVIEW_COLOR} transparent depthTest={false} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

/** The route of the cable whose form is open, with a dot on every bend. */
export function CablePreviewLayer({ preview }: { preview: CablePreview }) {
  return (
    <group name="dcim-cable-preview">
      {preview.paths.map((points, index) => (
        <PreviewPath key={index} points={points} />
      ))}
    </group>
  );
}
