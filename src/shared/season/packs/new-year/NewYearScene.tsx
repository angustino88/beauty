import type { CSSProperties } from 'react';
import type { SeasonSceneProps } from '../../types';
import stage from '../shared/StagePrimitives.module.css';
import styles from './NewYearScene.module.css';

const FIREWORKS = [
  { x: '16%', y: '6px', size: 30, duration: '4.4s', delay: '-0.6s', primary: 'var(--ny-gold)', secondary: 'var(--ny-gold-light)' },
  { x: '42%', y: '10px', size: 26, duration: '5.1s', delay: '-2.3s', primary: 'var(--ny-blue)', secondary: 'var(--ny-blue-light)' },
  { x: '68%', y: '5px', size: 32, duration: '4.7s', delay: '-1.4s', primary: 'var(--ny-gold)', secondary: '#e11d48' },
  { x: '86%', y: '12px', size: 24, duration: '5.4s', delay: '-3.5s', primary: 'var(--ny-gold)', secondary: 'var(--ny-blue)' },
] as const;

const CONFETTI = [
  { x: '11%', size: 8, duration: '7.4s', delay: '-1.1s', swayX: '10px', swayEnd: '-6px', opacity: 0.85, restY: '18px', color: 'var(--ny-gold)' },
  { x: '28%', size: 7, duration: '8.2s', delay: '-3.9s', swayX: '-9px', swayEnd: '8px', opacity: 0.78, restY: '32px', color: 'var(--ny-blue)' },
  { x: '53%', size: 9, duration: '7.8s', delay: '-2.0s', swayX: '11px', swayEnd: '-7px', opacity: 0.86, restY: '14px', color: 'var(--ny-gold-light)' },
  { x: '75%', size: 7, duration: '8.6s', delay: '-5.2s', swayX: '-10px', swayEnd: '6px', opacity: 0.76, restY: '30px', color: '#e11d48' },
  { x: '91%', size: 8, duration: '7.2s', delay: '-0.5s', swayX: '8px', swayEnd: '-5px', opacity: 0.8, restY: '20px', color: 'var(--ny-gold)' },
] as const;

function FireworkBurst({ primary, secondary }: { primary: string; secondary: string }) {
  return (
    <>
      <circle className={styles.burstRing} cx="20" cy="20" r="12" stroke={primary} strokeWidth="0.7" strokeDasharray="2 4" opacity="0.55" />
      <g stroke={primary} strokeWidth="1.4" strokeLinecap="round">
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((angle) => (
          <path key={angle} d="M20 4.5V9.5" transform={`rotate(${angle} 20 20)`} />
        ))}
      </g>
      <g stroke={secondary} strokeWidth="1.15" strokeLinecap="round" opacity="0.9">
        {[15, 45, 75, 105, 135, 165, 195, 225, 255, 285, 315, 345].map((angle) => (
          <path key={angle} d="M20 9V12.5" transform={`rotate(${angle} 20 20)`} />
        ))}
      </g>
      <circle cx="20" cy="20" r="2.2" fill={secondary} />
    </>
  );
}

/**
 * Editorial Golden Celebration Comet streaking across the midnight skyline
 * with layered silk stardust ribbons and shimmering champagne bokeh.
 */
function ChampagneComet() {
  return (
    <svg
      className={styles.cometSvg}
      viewBox="0 0 210 46"
      width="174"
      height="38"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lmCometTailA" x1="6" y1="26" x2="180" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--ny-gold)" stopOpacity="0" />
          <stop offset="45%" stopColor="var(--ny-gold)" stopOpacity="0.7" />
          <stop offset="100%" stopColor="var(--ny-star-fill)" stopOpacity="0.98" />
        </linearGradient>
        <linearGradient id="lmCometTailB" x1="22" y1="18" x2="176" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--ny-blue)" stopOpacity="0" />
          <stop offset="55%" stopColor="var(--ny-blue)" stopOpacity="0.65" />
          <stop offset="100%" stopColor="var(--ny-gold)" stopOpacity="0.9" />
        </linearGradient>
        <radialGradient id="lmCometHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--ny-gold-light)" stopOpacity="0.95" />
          <stop offset="45%" stopColor="var(--ny-gold)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="var(--ny-gold)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Dual sweeping champagne & sapphire light ribbons */}
      <path d="M8 29C48 16 112 34 182 21" stroke="url(#lmCometTailA)" strokeWidth="2.4" strokeLinecap="round" />
      <path className={stage.flowRibbon} d="M20 20C64 34 120 12 180 21" stroke="url(#lmCometTailB)" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M36 33C86 24 134 29 178 22" stroke="url(#lmCometTailA)" strokeWidth="1" strokeLinecap="round" opacity="0.6" />

      {/* Cascading golden bokeh & diamond sparkles */}
      <path className={styles.bokeh} d="M62 17l1.3 2.6 2.6 1.3-2.6 1.3-1.3 2.6-1.3-2.6-2.6-1.3 2.6-1.3Z" fill="var(--ny-gold)" />
      <path className={styles.bokehDelay} d="M116 28l1.1 2.2 2.2 1.1-2.2 1.1-1.1 2.2-1.1-2.2-2.2-1.1 2.2-1.1Z" fill="var(--ny-blue)" />
      <path className={styles.bokeh} d="M148 12l1.2 2.4 2.4 1.2-2.4 1.2-1.2 2.4-1.2-2.4-2.4-1.2 2.4-1.2Z" fill="var(--ny-gold)" />
      <circle className={styles.bokehDelay} cx="90" cy="21" r="1.6" fill="var(--ny-gold)" />
      <circle className={styles.bokeh} cx="132" cy="25" r="1.4" fill="var(--ny-gold-light)" />
      <circle className={styles.bokehDelay} cx="161" cy="28" r="1.5" fill="var(--ny-blue)" />

      {/* Luminous 4-point celebration star head */}
      <g className={styles.cometStar}>
        <circle cx="184" cy="21" r="13" fill="url(#lmCometHalo)" />
        <path
          d="M184 9.5l2.7 8.8 8.8 2.7-8.8 2.7-2.7 8.8-2.7-8.8-8.8-2.7 8.8-2.7Z"
          fill="var(--ny-star-fill)"
          stroke="var(--ny-star-stroke)"
          strokeWidth="0.95"
        />
        <circle cx="184" cy="21" r="2.4" fill="#ffffff" />
      </g>
    </svg>
  );
}

export default function NewYearScene({ paused }: SeasonSceneProps) {
  return (
    <div className={`${stage.scene} ${styles.themeVars}`} data-paused={paused || undefined} aria-hidden="true">
      {/* Layer 1: Midnight champagne wash, minimalist skyline & multi-ring fireworks */}
      <div className={stage.backdropLayer}>
        <div className={styles.nightWash} />

        {FIREWORKS.map((fw, index) => (
          <svg
            key={index}
            className={styles.burst}
            viewBox="0 0 40 40"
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
            <FireworkBurst primary={fw.primary} secondary={fw.secondary} />
          </svg>
        ))}

        {/* Architectural minimalist city skyline */}
        <svg className={styles.skyline} viewBox="0 0 960 22" preserveAspectRatio="none">
          <path
            d="M0 22v-6h26v-5h14v5h22v-9h12v-4h6v4h8v9h34v-6h18v6h44v-11h16v-3h8v14h32v-7h18v7h56v-12h12v-5h5v5h9v12h38v-6h20v6h48v-10h14v10h30v-8h16v8h54v-13h10v-4h6v4h10v13h44v-7h22v7h46v-11h16v11h42v-6h18v6h48v-9h14v9h32v-6h20v6h24v6H0Z"
            fill="var(--lm-season-border)"
          />
        </svg>
      </div>

      {/* Layer 2: Floating golden/sapphire diamond confetti */}
      <div className={stage.ambientLayer}>
        {CONFETTI.map((item, index) => (
          <svg
            key={index}
            className={stage.flutterParticle}
            viewBox="0 0 12 12"
            width={item.size}
            height={item.size}
            style={
              {
                '--x': item.x,
                '--fall-duration': item.duration,
                '--fall-delay': item.delay,
                '--sway-x': item.swayX,
                '--sway-end': item.swayEnd,
                '--p-opacity': item.opacity,
                '--rest-y': item.restY,
              } as CSSProperties
            }
          >
            <path d="M6 1 10.5 6 6 11 1.5 6Z" fill={item.color} />
          </svg>
        ))}
      </div>

      {/* Layer 3: Hero Champagne Shooting Star Ribbon */}
      <div className={stage.heroLayer}>
        <div
          className={stage.glideCarrier}
          style={
            {
              '--glide-duration': '15.5s',
              '--glide-delay': '-2.6s',
            } as CSSProperties
          }
        >
          <div className={stage.glideActor}>
            <div className={stage.bobbing} style={{ '--bob-duration': '2.9s' } as CSSProperties}>
              <ChampagneComet />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
