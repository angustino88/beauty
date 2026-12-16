import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, type Material, type Mesh, type Object3D, type Texture, type WebGLRenderer } from "three";
import { DRACO_DECODER_PATH, withKtx2 } from "./decoders";
import type { VisualModel } from "./resolve";
import { detailAnisotropy, nextNearState, releaseDetail, retainDetail } from "./detailPolicy";

/** Whether models below should load their close-up file. Off in the room, on in the inspectors. */
export const DetailContext = createContext(false);


export function useModelDetail() {
  return useContext(DetailContext);
}

/** True while the camera is near the object; checked only on frames the scene renders anyway. */
export function useNearCamera(target: { current: Object3D | null }, enabled = true) {
  const [near, setNear] = useState(false);
  const nearRef = useRef(false);
  const position = useRef(new Vector3());
  useFrame(({ camera }) => {
    const object = target.current;
    if (!enabled || !object) return;
    object.getWorldPosition(position.current);
    const next = nextNearState(nearRef.current, camera.position.distanceTo(position.current));
    if (next !== nearRef.current) {
      nearRef.current = next;
      setNear(next);
    }
  });
  return enabled && near;
}

/** Sharper textures at grazing angles for close-up files. */
export function applyAnisotropy(scene: Object3D, gl: WebGLRenderer) {
  const anisotropy = detailAnisotropy(gl.capabilities.getMaxAnisotropy());
  forEachTexture(scene, (texture) => {
    if (texture.anisotropy !== anisotropy) {
      texture.anisotropy = anisotropy;
      texture.needsUpdate = true;
    }
  });
}

function forEachMaterial(scene: Object3D, visit: (material: Material) => void) {
  scene.traverse((node) => {
    const material = (node as Mesh).material;
    if (!material) return;
    for (const item of Array.isArray(material) ? material : [material]) visit(item);
  });
}

function forEachTexture(scene: Object3D, visit: (texture: Texture) => void) {
  forEachMaterial(scene, (material) => {
    for (const value of Object.values(material)) {
      if (value && typeof value === "object" && (value as Texture).isTexture) visit(value as Texture);
    }
  });
}

/** Free a loaded scene's GPU memory: geometries, materials and their textures. */
export function disposeScene(scene: Object3D) {
  forEachTexture(scene, (texture) => texture.dispose());
  forEachMaterial(scene, (material) => material.dispose());
  scene.traverse((node) => (node as Mesh).geometry?.dispose());
}

/** Keep a close-up file while mounted; free it once no model has shown it for a while. */
export function useDetailLifetime(url: string, scene: Object3D, level: "room" | "detail") {
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    if (level !== "detail") return;
    applyAnisotropy(scene, gl);
    retainDetail(url);
    return () =>
      releaseDetail(url, () => {
        useGLTF.clear(url);
        disposeScene(scene);
      });
  }, [url, scene, level, gl]);
}

/** Start loading a station's close-up file, e.g. on hover, so opening the inspector is instant. */
export function usePreloadDetail(model: VisualModel | undefined, when: boolean) {
  const gl = useThree((state) => state.gl);
  const url = model?.detailUrl;
  useEffect(() => {
    if (when && url) useGLTF.preload(url, DRACO_DECODER_PATH, true, withKtx2(gl));
  }, [when, url, gl]);
}
