type FeedbackTone = 'scan' | 'success' | 'duplicate' | 'error';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

function scheduleTone(
  ctx: AudioContext,
  frequency: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType,
  gainPeak: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + startOffsetSec;
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.01);
}

/**
 * Plays subtle, zero-asset laboratory scanner audio cues using the Web Audio API.
 * Safe no-op when muted or unsupported.
 */
export function playAuditFeedbackTone(tone: FeedbackTone, enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    switch (tone) {
      case 'scan':
        scheduleTone(ctx, 1046, 0, 0.06, 'sine', 0.08);
        break;
      case 'success':
        scheduleTone(ctx, 880, 0, 0.07, 'sine', 0.09);
        scheduleTone(ctx, 1175, 0.075, 0.11, 'sine', 0.09);
        break;
      case 'duplicate':
        scheduleTone(ctx, 523, 0, 0.08, 'triangle', 0.09);
        scheduleTone(ctx, 523, 0.11, 0.08, 'triangle', 0.09);
        break;
      case 'error':
        scheduleTone(ctx, 220, 0, 0.18, 'sawtooth', 0.06);
        break;
    }
  } catch {
    // Audio feedback must never interfere with audit recording.
  }
}
