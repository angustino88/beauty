/** Eases a value toward its target with the same time constant as `ArticulatedModel`, so doors move alike. */
export function easeToward(current: number, target: number, deltaSeconds: number): number {
  const alpha = 1 - Math.exp(-Math.min(deltaSeconds, 0.1) * 11);
  const next = current + (target - current) * alpha;
  return Math.abs(target - next) < 1e-4 ? target : next;
}
