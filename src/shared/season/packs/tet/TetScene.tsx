import type { CSSProperties } from 'react';
import type { SeasonSceneProps } from '../../types';
import stage from '../shared/StagePrimitives.module.css';
import styles from './TetScene.module.css';

interface BlossomParticle {
  x: string;
  size: number;
  duration: string;
  delay: string;
  swayX: string;
  swayEnd: string;
  opacity: number;
  restY: string;
  kind: 'mai' | 'dao';
}

const BLOSSOMS: readonly BlossomParticle[] = [
  { x: '9%', size: 12, duration: '8.4s', delay: '-1.5s', swayX: '12px', swayEnd: '-6px', opacity: 0.85, restY: '16px', kind: 'mai' },
  { x: '23%', size: 10, duration: '7.5s', delay: '-4.8s', swayX: '-10px', swayEnd: '8px', opacity: 0.72, restY: '34px', kind: 'dao' },
  { x: '38%', size: 13, duration: '9.2s', delay: '-2.6s', swayX: '14px', swayEnd: '-8px', opacity: 0.82, restY: '14px', kind: 'mai' },
  { x: '52%', size: 10, duration: '7.0s', delay: '-5.4s', swayX: '-8px', swayEnd: '9px', opacity: 0.68, restY: '36px', kind: 'dao' },
  { x: '67%', size: 12, duration: '8.7s', delay: '-0.9s', swayX: '11px', swayEnd: '-5px', opacity: 0.78, restY: '20px', kind: 'mai' },
  { x: '80%', size: 10, duration: '7.9s', delay: '-3.7s', swayX: '-11px', swayEnd: '6px', opacity: 0.7, restY: '30px', kind: 'dao' },
  { x: '91%', size: 11, duration: '8.9s', delay: '-6.1s', swayX: '9px', swayEnd: '-7px', opacity: 0.74, restY: '16px', kind: 'mai' },
];

const LANTERNS = [
  { x: '13%', height: 26, duration: '4.4s', delay: '-0.6s' },
  { x: '55%', height: 22, duration: '3.9s', delay: '-2.1s' },
  { x: '85%', height: 25, duration: '4.7s', delay: '-1.3s' },
] as const;

const FIREWORKS = [
  { x: '29%', y: '10px', size: 20, duration: '4.8s', delay: '-0.8s', color: '#f4c864' },
  { x: '73%', y: '8px', size: 18, duration: '5.4s', delay: '-2.9s', color: '#eb5861' },
] as const;

function BlossomGlyph({ kind }: { kind: 'mai' | 'dao' }) {
  const petal = kind === 'mai' ? '#f4c430' : '#f28aa0';
  const center = kind === 'mai' ? '#d9483b' : '#f7cf66';
  return (
    <>
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse
          key={angle}
          cx="12"
          cy="6.2"
          rx="3.2"
          ry="4.3"
          fill={petal}
          transform={`rotate(${angle} 12 12)`}
        />
      ))}
      <circle cx="12" cy="12" r="2" fill={center} />
    </>
  );
}

function PalaceLantern({ height }: { height: number }) {
  return (
    <svg viewBox="0 0 24 34" width={Math.round((height * 24) / 34)} height={height} fill="none" aria-hidden="true">
      <path d="M12 0v4.5" stroke="#e2a416" strokeWidth="1.3" />
      <rect x="8.5" y="4.2" width="7" height="2.2" rx="0.9" fill="#e2a416" />
      <ellipse cx="12" cy="13.5" rx="7.2" ry="7.4" fill="#d9383e" />
      <path d="M12 6.2v14.6M8.5 7.2c-1.7 3.8-1.7 8.8 0 12.6M15.5 7.2c1.7 3.8 1.7 8.8 0 12.6" stroke="#f7cf66" strokeWidth="0.85" opacity="0.85" />
      <rect x="8.8" y="20.4" width="6.4" height="2" rx="0.9" fill="#e2a416" />
      <path d="M12 22.4v7.6M10.5 23.4l-.7 5.2M13.5 23.4l.7 5.2" stroke="#f0b63a" strokeWidth="1.05" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Editorial Golden-Crimson Celestial Dragon (Rồng Vàng vờn châu) gliding over
 * auspicious clouds in pursuit of a luminous golden pearl.
 */
function CelestialDragonIllustration() {
  return (
    <svg
      className={styles.dragonSvg}
      viewBox="0 0 220 56"
      width="178"
      height="45"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lmDragonRed" x1="28" y1="14" x2="176" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f97316" />
          <stop offset="35%" stopColor="#e11d48" />
          <stop offset="80%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#b91c1c" />
        </linearGradient>
        <linearGradient id="lmDragonGold" x1="20" y1="10" x2="195" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <radialGradient id="lmDragonPearl" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fffbeb" />
          <stop offset="42%" stopColor="#fbbf24" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Shimmering golden stardust trail & silk ribbon */}
      <g>
        <path className={stage.flowRibbon} d="M2 31C14 23 26 36 38 30" stroke="#fde68a" strokeWidth="1.4" strokeLinecap="round" opacity="0.78" />
        <path className={styles.spark} d="M9 28l1.4 2.6 2.6 1.4-2.6 1.4-1.4 2.6-1.4-2.6-2.6-1.4 2.6-1.4Z" fill="#fde047" />
        <circle className={styles.sparkDelay} cx="20" cy="21" r="1.4" fill="#fbbf24" />
        <circle className={styles.spark} cx="23" cy="39" r="1.2" fill="#fda4af" />
      </g>

      {/* Subtle golden auspicious cloud wisps cradling the dragon */}
      <g fill="url(#lmDragonGold)" opacity="0.26">
        <path d="M56 41c2-4 7-5 11-3 3-3 8-3 11 0 3-1 6 1 6 3H56Z" />
        <path d="M114 42c2-3.5 6-4.5 9.5-2.5 2.5-2.5 7-2.5 9.5 0 2.5-1 5 .8 5 2.5h-24Z" />
      </g>

      {/* Flowing golden silk tail fin */}
      <g className={styles.dragonTail}>
        <path d="M38 30c-9-6-17-6-23-1 5 1.5 7 4 4 7 7 .5 14-1.5 19-6Z" fill="url(#lmDragonGold)" />
        <path d="M36 31c-6-2-12-2-17 .5" stroke="#fffbeb" strokeWidth="1" strokeLinecap="round" opacity="0.7" />
      </g>

      {/* Sweeping S-curved imperial serpentine body */}
      <g className={styles.dragonBody}>
        {/* Main crimson-gold tapered silhouette */}
        <path
          d="M36 30.5C48 16 64 15 78 26.5c12 10 25 10.5 38-1.5 12-11 25-11 38-1.5l-3 7.5c-11-7-21-6.5-31 2.8-15 14-32 14-46 1.5-11-9.5-22-9-33 1.2l-5-6Z"
          fill="url(#lmDragonRed)"
        />
        {/* Golden underbelly highlight curve */}
        <path
          d="M40 34.2C51 24.5 62 24.2 73 33.8c13.5 12 29.5 12 44.5-1.6 10-9 19.5-9.5 30-2.8"
          stroke="url(#lmDragonGold)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Ornamental dorsal crest ridges along the upper back */}
        <path
          d="M47 21.5l3-3.5 2.5 2.5 3.5-3.2 2.5 3 3.5-2.5 2 3.2m36 7.5l3.5-3.2 2.5 2.8 3.5-3.4 2.6 2.8 3.6-3.2 2.4 2.8 3.6-2.8 2.2 3"
          stroke="#fde68a"
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Delicate golden scale shimmer arcs */}
        <path
          d="M54 25c2.2-1.8 4.8-1.6 6.5.2m17 7.5c2.2-1.8 4.8-1.6 6.5.2m20-1.5c2.2-1.8 4.8-1.6 6.5.2m17-9c2.2-1.8 4.8-1.6 6.5.2"
          stroke="#fef3c7"
          strokeWidth="1.15"
          strokeLinecap="round"
          opacity="0.78"
        />
      </g>

      {/* Sculpted Imperial Dragon Head (facing right) */}
      <g className={styles.dragonHead}>
        {/* Sweeping golden antlers/horns */}
        <path
          d="M155 18.5c-3.5-5.5-8.5-8.5-14-9.5m7.5 3.5l-2.8-3.8m10.8 8.8c-1.8-4.8-4.8-7.8-9-9.5"
          stroke="url(#lmDragonGold)"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        {/* Fiery golden mane plumes behind head */}
        <path
          d="M151 20.5c-5-2.2-9-1.5-12.5 1.2 4.2.5 7.5 2 9.5 4.2-4 .5-7.5 2.5-9.5 5.2 4.5-.5 8.5-.2 12 1.2"
          fill="url(#lmDragonGold)"
          opacity="0.92"
        />
        {/* Upper head & proud upturned snout */}
        <path
          d="M150 22c4-5 12-6.5 19-3.8 4.2 1.6 7.8 2.4 11.2 1.8.8 2.4-.2 4.8-3 5.8-4.5 1.6-10 1.4-15.2 2.4-4.5.8-8.8 0-12-2.6V22Z"
          fill="url(#lmDragonRed)"
        />
        {/* Golden snout crest & lower jaw */}
        <path d="M161 17.5c4.5-.5 9.2.6 13.8 2.2 2.2.8 4.2.6 5.5-.2" stroke="#fde68a" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M155 29.2c5.5 2.4 13.5 2.4 19.5-.8-2.8 4.2-9.5 6-16.2 4.2-1.5-.4-2.6-1.8-3.3-3.4Z" fill="#d97706" />
        {/* Bright expressive eye */}
        <ellipse cx="163.5" cy="22.4" rx="2.6" ry="1.8" fill="#fef9c3" transform="rotate(-10 163.5 22.4)" />
        <circle cx="164.2" cy="22.3" r="1.05" fill="#18181b" />
        <circle cx="164.6" cy="21.9" r="0.35" fill="#ffffff" />
        {/* Flowing calligraphic golden whiskers */}
        <path
          d="M175.5 24.8c4.2 3.2 2.5 8.5-4.5 10.5M173.5 23.2c6.5-1.2 9.5 2.2 7.5 6.4"
          stroke="#fde68a"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </g>

      {/* Luminous Flaming Pearl (Ngọc Châu) ahead of the dragon */}
      <g className={styles.pearlOrb}>
        <circle cx="201" cy="23" r="10.5" fill="url(#lmDragonPearl)" />
        <circle cx="201" cy="23" r="4.3" fill="#fbbf24" stroke="#fffbeb" strokeWidth="1.2" />
        <circle cx="199.6" cy="21.6" r="1.2" fill="#ffffff" opacity="0.85" />
        <path d="M196 26.5c-3.5 2.2-6.5 2.8-9.5 1.8" stroke="#f59e0b" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
      </g>
    </svg>
  );
}

export default function TetScene({ paused }: SeasonSceneProps) {
  return (
    <div className={stage.scene} data-paused={paused || undefined} aria-hidden="true">
      {/* Layer 1: Warm imperial glow, subtle cloud scroll & firework glints */}
      <div className={stage.backdropLayer}>
        <div className={styles.warmGlow} />

        {FIREWORKS.map((fw, index) => (
          <svg
            key={index}
            className={styles.firework}
            viewBox="0 0 28 28"
            width={fw.size}
            height={fw.size}
            style={
              {
                '--x': fw.x,
                '--y': fw.y,
                '--fw-duration': fw.duration,
                '--fw-delay': fw.delay,
              } as CSSProperties
            }
          >
            <g stroke={fw.color} strokeWidth="1.35" strokeLinecap="round">
              {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
                <path key={angle} d="M14 5V2.5M14 9V7.5" transform={`rotate(${angle} 14 14)`} />
              ))}
            </g>
          </svg>
        ))}

        <svg className={styles.cloudRibbon} viewBox="0 0 960 22" preserveAspectRatio="none">
          <path
            d="M0 22v-6c40-8 82-8 122 0 42-9 88-9 130 0 44-8 88-8 132 0 46-9 92-9 138 0 44-8 90-8 134 0 42-9 86-9 128 0 42-8 88-8 136 0 14-3 28-4 40-2v8H0Z"
            fill="var(--lm-season-border)"
          />
        </svg>
      </div>

      {/* Layer 2: Swaying palace lanterns & drifting Hoa Mai / Hoa Đào blossoms */}
      <div className={stage.ambientLayer}>
        {LANTERNS.map((lantern, index) => (
          <div
            key={index}
            className={stage.pendulum}
            style={
              {
                '--x': lantern.x,
                '--sway-duration': lantern.duration,
                '--sway-delay': lantern.delay,
              } as CSSProperties
            }
          >
            <PalaceLantern height={lantern.height} />
          </div>
        ))}

        {BLOSSOMS.map((blossom, index) => (
          <svg
            key={index}
            className={stage.particle}
            viewBox="0 0 24 24"
            width={blossom.size}
            height={blossom.size}
            style={
              {
                '--x': blossom.x,
                '--fall-duration': blossom.duration,
                '--fall-delay': blossom.delay,
                '--sway-x': blossom.swayX,
                '--sway-end': blossom.swayEnd,
                '--p-opacity': blossom.opacity,
                '--rest-y': blossom.restY,
              } as CSSProperties
            }
          >
            <BlossomGlyph kind={blossom.kind} />
          </svg>
        ))}
      </div>

      {/* Layer 3: Hero Golden-Crimson Celestial Dragon gliding across */}
      <div className={stage.heroLayer}>
        <div
          className={stage.glideCarrier}
          style={
            {
              '--glide-duration': '17.5s',
              '--glide-delay': '-3.2s',
            } as CSSProperties
          }
        >
          <div className={stage.glideActor}>
            <div className={stage.bobbing} style={{ '--bob-duration': '3.0s' } as CSSProperties}>
              <CelestialDragonIllustration />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
