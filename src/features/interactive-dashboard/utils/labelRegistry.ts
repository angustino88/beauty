import { type Camera, Vector3 } from "three";
import { placeLabels, type LabelBox } from "./labelLayout.ts";

export interface SceneLabel {
  /** Where the label is attached, in the room's coordinates. */
  anchor: readonly [number, number, number];
  width: number;
  height: number;
  priority: number;
}

/** Labels just outside the view are placed too, so they are there when the camera pans to them. */
const MARGIN = 60;

/** Every label the room could show, and which of them it shows now. */
export class LabelRegistry {
  private readonly labels = new Map<string, SceneLabel>();
  private readonly listeners = new Set<() => void>();
  private shown: ReadonlySet<string> = new Set();
  /** Labels came, went or changed since the last layout. */
  changed = false;
  private readonly requestFrame: () => void;

  /** `requestFrame` asks the scene for a frame, in which it lays the labels out. */
  constructor(requestFrame: () => void) {
    this.requestFrame = requestFrame;
  }

  set(id: string, label: SceneLabel) {
    this.labels.set(id, label);
    this.touch();
  }

  delete(id: string) {
    if (this.labels.delete(id)) this.touch();
  }

  isShown = (id: string) => this.shown.has(id);

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private touch() {
    this.changed = true;
    this.requestFrame();
  }

  layout(camera: Camera, viewport: { width: number; height: number }) {
    this.changed = false;
    const boxes: LabelBox[] = [];
    const point = new Vector3();
    for (const [id, label] of this.labels) {
      point.set(...label.anchor);
      const distance = point.distanceTo(camera.position);
      point.project(camera);
      // Beyond 1 it lies behind the camera or past what the camera draws.
      if (point.z > 1) continue;
      const x = ((point.x + 1) / 2) * viewport.width;
      const y = ((1 - point.y) / 2) * viewport.height;
      if (x < -MARGIN || x > viewport.width + MARGIN || y < -MARGIN || y > viewport.height + MARGIN) continue;
      boxes.push({ id, x, y, width: label.width, height: label.height, priority: label.priority, distance });
    }
    const next = placeLabels(boxes, this.shown);
    if (next.size === this.shown.size && [...next].every((id) => this.shown.has(id))) return;
    this.shown = next;
    this.listeners.forEach((listener) => listener());
  }
}
