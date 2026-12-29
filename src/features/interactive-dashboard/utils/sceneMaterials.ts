import {
  BoxGeometry, CylinderGeometry, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry,
  type Material,
} from "three";

/**
 * Geometry and materials that repeat from station to station. Meshes that share both are drawn in one call
 * (`InstanceBatcher`), so the marks around a station scale one of these shapes and never make their own.
 */
export const UNIT_PLANE = new PlaneGeometry(1, 1);
export const UNIT_BOX = new BoxGeometry(1, 1, 1);
/** Radius 1, height 1. */
export const UNIT_CYLINDER = new CylinderGeometry(1, 1, 1, 24);
/** Radius 1; a status light is a few pixels wide, so it needs few faces. */
export const UNIT_SPHERE = new SphereGeometry(1, 14, 10);

const cache = new Map<string, Material>();

function cached<T extends Material>(key: string, create: () => T): T {
  let material = cache.get(key) as T | undefined;
  if (!material) cache.set(key, (material = create()));
  return material;
}

/** An unlit see-through tint, for marks on the floor. */
export function tintMaterial(color: string, opacity: number) {
  return cached(`tint:${color}:${opacity}`, () =>
    new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}

/** An unlit solid colour, for meters and screens. */
export function flatMaterial(color: string) {
  return cached(`flat:${color}`, () => new MeshBasicMaterial({ color, toneMapped: false }));
}

interface Surface {
  color: string;
  metalness: number;
  roughness: number;
  emissive?: string;
  emissiveIntensity?: number;
  /** Below 1 the surface is faded back. */
  opacity?: number;
  /** False for a surface that glows, so that it blooms. */
  toneMapped?: boolean;
}

/** Painted or bare metal of a cabinet, tray or busway. */
export function surfaceMaterial(surface: Surface) {
  const { opacity = 1, emissive = "#000000", emissiveIntensity = 0, toneMapped = true, ...look } = surface;
  const key = [look.color, look.metalness, look.roughness, emissive, emissiveIntensity, opacity, toneMapped].join(":");
  return cached(`surface:${key}`, () =>
    new MeshStandardMaterial({
      ...look, emissive, emissiveIntensity, toneMapped, opacity, transparent: opacity < 1, depthWrite: opacity >= 1,
    }));
}

/** A solid that glows in its own colour; above 1 it also blooms. */
export function glowMaterial(color: string, intensity: number) {
  return cached(`glow:${color}:${intensity}`, () =>
    new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, toneMapped: false }));
}

/** The see-through body of an X-ray shell. */
export function shellMaterial(color: string, opacity: number, intensity: number) {
  return cached(`shell:${color}:${opacity}:${intensity}`, () =>
    new MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: intensity, transparent: true, opacity, depthWrite: false, toneMapped: false,
    }));
}

/** The edges of an X-ray shell. */
export function shellEdgeMaterial(color: string, opacity: number) {
  return cached(`edge:${color}:${opacity}`, () =>
    new MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity, depthWrite: false, toneMapped: false }));
}

export const COLUMN_BASE_MATERIAL = new MeshStandardMaterial({ color: "#1e293b", metalness: 0.6, roughness: 0.3 });

const COLOR_STEPS = 32;

/** A level (0–1) in steps too fine to see, so that stations with close readings share a colour. */
export function colorStep(level: number) {
  return Math.round(Math.min(1, Math.max(0, level)) * COLOR_STEPS) / COLOR_STEPS;
}

interface AlertLight {
  core: MeshStandardMaterial;
  halo: MeshStandardMaterial;
}

const alertLights = new Map<string, AlertLight>();

/** Materials of a pulsing status light. All lights of a colour pulse together, so they share these. */
export function alertLight(color: string): AlertLight {
  let light = alertLights.get(color);
  if (!light) {
    light = {
      core: new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2, toneMapped: false }),
      halo: new MeshStandardMaterial({
        color, emissive: color, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false,
      }),
    };
    alertLights.set(color, light);
  }
  return light;
}
