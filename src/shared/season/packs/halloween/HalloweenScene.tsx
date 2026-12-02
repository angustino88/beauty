import type { CSSProperties } from 'react';
import type { SeasonSceneProps } from '../../types';
import stage from '../shared/StagePrimitives.module.css';
import styles from './HalloweenScene.module.css';

const EMBERS = [
  { x: '20%', size: 8, duration: '8.5s', delay: '-1.5s', swayX: '8px', swayEnd: '-6px', opacity: 0.8, restY: '18px', color: '#f58235' },
  { x: '42%', size: 7, duration: '9.8s', delay: '-4.9s', swayX: '-7px', swayEnd: '5px', opacity: 0.72, restY: '28px', color: '#a78bfa' },
  { x: '63%', size: 8, duration: '9.0s', delay: '-2.7s', swayX: '9px', swayEnd: '-5px', opacity: 0.78, restY: '14px', color: '#fbbf24' },
  { x: '84%', size: 7, duration: '8.2s', delay: '-6.1s', swayX: '-8px', swayEnd: '6px', opacity: 0.7, restY: '24px', color: '#f58235' },
] as const;

const STARS = [
  { x: '28%', y: '16%', size: 6, duration: '3.1s', delay: '-0.4s' },
  { x: '52%', y: '14%', size: 7, duration: '3.7s', delay: '-1.9s' },
  { x: '76%', y: '18%', size: 6, duration: '2.9s', delay: '-1.0s' },
  { x: '91%', y: '15%', size: 6, duration: '3.4s', delay: '-2.4s' },
] as const;

/**
 * Editorial Halloween silhouette: Witch gliding on a broomstick with flowing
 * violet-lined cloak, magic stardust stream, and companion flapping bats.
 */
function MoonlitWitchFlight() {
  return (
    <svg
      className={styles.witchSvg}
      viewBox="0 0 214 52"
      width="176"
      height="43"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lmMagicStream" x1="8" y1="30" x2="96" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9b72f2" stopOpacity="0" />
          <stop offset="50%" stopColor="#a78bfa" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#f58235" stopOpacity="0.92" />
        </linearGradient>
        <linearGradient id="lmWitchCloak" x1="80" y1="10" x2="124" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6d28d9" />
          <stop offset="100%" stopColor="#3b2178" />
        </linearGradient>
      </defs>

      {/* Violet-amber stardust trail */}
      <path className={stage.flowRibbon} d="M6 31C32 23 56 36 86 29" stroke="url(#lmMagicStream)" strokeWidth="1.9" strokeLinecap="round" />
      <path className={styles.magicSpark} d="M18 22l1.2 2.4 2.4 1.2-2.4 1.2-1.2 2.4-1.2-2.4-2.4-1.2 2.4-1.2Z" fill="#fbbf24" />
      <path className={styles.magicSparkDelay} d="M44 33l1.1 2.2 2.2 1.1-2.2 1.1-1.1 2.2-1.1-2.2-2.2-1.1 2.2-1.1Z" fill="#ddd6fe" />
      <circle className={styles.magicSpark} cx="62" cy="24" r="1.5" fill="#f58235" />

      {/* Broomstick + golden bristles */}
      <g>
        <path d="M84 31c-6-4-13-4.5-19-2.5 3 2.5 3 6.5 0 9 6 1.5 13 .5 19-3.5v-3Z" fill="#f59e0b" />
        <path d="M68 30.5h14M67 33.5h15M68 36h13" stroke="#fef3c7" strokeWidth="0.95" strokeLinecap="round" opacity="0.85" />
        <path d="M84 32.5l68-4.5" stroke="#b45309" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M84 31.8l68-4.5" stroke="#fde68a" strokeWidth="0.85" strokeLinecap="round" opacity="0.7" />
        {/* Perched black cat with moonlit violet rim highlight */}
        <path d="M135 28.5c0-4 2.5-6.5 5-6.5 1.8 0 3 1.2 3.2 3.2.8 1.2 1 2.4.5 3.3h-8.7Z" fill="#3b2178" stroke="#c4b5fd" strokeWidth="0.7" />
        <path d="M136.8 22.8l-.6-2.5 2 1.4m1.8 0l1.6-1.8.2 2.5" stroke="#c4b5fd" strokeWidth="1" strokeLinejoin="round" />
        <circle cx="140.4" cy="23.8" r="0.75" fill="#fbbf24" />
      </g>

      {/* Witch Silhouette with billowing luminous violet cloak & moonlit rim */}
      <g>
        <path className={styles.capeFlutter} d="M107 20c-10 2-19 7-26 11 9 1 18-1 26-4" fill="#8b5cf6" stroke="#ddd6fe" strokeWidth="0.65" opacity="0.92" />
        <path d="M105 18c4 0 8 4 9 11l-12 2c-1-6 0-11 3-13Z" fill="url(#lmWitchCloak)" stroke="#c4b5fd" strokeWidth="0.7" />
        {/* Arm holding broom */}
        <path d="M111 23l11 4.5" stroke="#5b21b6" strokeWidth="2.4" strokeLinecap="round" />
        {/* Head & iconic curved pointed witch hat */}
        <circle cx="111.5" cy="14.5" r="3.4" fill="#4c1d95" stroke="#ddd6fe" strokeWidth="0.65" />
        <path d="M102 13.8c6-2 13-2.2 19.5-.5-5 1.6-13 2-19.5.5Z" fill="#3b2178" stroke="#c4b5fd" strokeWidth="0.65" />
        <path d="M106 13c1.5-5 4.2-8.5 7.5-9.8-1 3.2-.6 6.2 2 9.4l-9.5.4Z" fill="#4c1d95" stroke="#c4b5fd" strokeWidth="0.7" />
        <path d="M106.5 12.6c3-.4 6-.4 9 .1" stroke="#fb923c" strokeWidth="1.5" strokeLinecap="round" />
      </g>

      {/* Companion Bat 1 (leading upper-right with moonlit violet wing edges) */}
      <g transform="translate(178, 12)">
        <path className={styles.batWingL} d="M0 4C-5-1-11-1-15 3c3 1 5 2.5 6 4.5 2.5-1.5 5.5-2 9-3.5Z" fill="#6d28d9" stroke="#ddd6fe" strokeWidth="0.65" />
        <path className={styles.batWingR} d="M2 4C7-1 13-1 17 3c-3 1-5 2.5-6 4.5-2.5-1.5-5.5-2-9-3.5Z" fill="#6d28d9" stroke="#ddd6fe" strokeWidth="0.65" />
        <ellipse cx="1" cy="4.5" rx="2.1" ry="2.6" fill="#4c1d95" />
        <circle cx="0.4" cy="3.8" r="0.55" fill="#fbbf24" />
        <circle cx="1.8" cy="3.8" r="0.55" fill="#fbbf24" />
      </g>

      {/* Companion Bat 2 (trailing slightly below) */}
      <g transform="translate(162, 26) scale(0.78)">
        <path className={styles.batWingL2} d="M0 4C-5-1-11-1-15 3c3 1 5 2.5 6 4.5 2.5-1.5 5.5-2 9-3.5Z" fill="#7c3aed" stroke="#c4b5fd" strokeWidth="0.65" />
        <path className={styles.batWingR2} d="M2 4C7-1 13-1 17 3c-3 1-5 2.5-6 4.5-2.5-1.5-5.5-2-9-3.5Z" fill="#7c3aed" stroke="#c4b5fd" strokeWidth="0.65" />
        <ellipse cx="1" cy="4.5" rx="2" ry="2.6" fill="#4c1d95" />
      </g>
    </svg>
  );
}

export default function HalloweenScene({ paused }: SeasonSceneProps) {
  return (
    <div className={stage.scene} data-paused={paused || undefined} aria-hidden="true">
      {/* Layer 1: Harvest orange full moon, drifting mist, stars & subtle Gothic skyline */}
      <div className={stage.backdropLayer}>
        <div className={styles.twilightWash} />

        <svg className={styles.harvestMoon} viewBox="0 0 44 44" fill="none">
          <circle className={styles.moonHalo} cx="22" cy="22" r="19" fill="var(--lm-season-1)" opacity="0.3" />
          <circle cx="22" cy="22" r="11.5" fill="#fb923c" />
          <circle cx="18.2" cy="18.2" r="2.2" fill="#ea580c" opacity="0.28" />
          <circle cx="25.8" cy="24.2" r="1.6" fill="#ea580c" opacity="0.25" />
        </svg>

        <svg className={styles.mistWisp} viewBox="0 0 72 16" width="64" height="15" fill="none">
          <path d="M6 12h58a4.5 4.5 0 0 0 .4-9 8 8 0 0 0-15-1 7 7 0 0 0-12 2A5.5 5.5 0 0 0 24 6a4 4 0 0 0-18 6Z" fill="var(--lm-season-border)" />
        </svg>

        {STARS.map((star, index) => (
          <svg
            key={index}
            className={stage.twinkle}
            viewBox="0 0 12 12"
            width={star.size}
            height={star.size}
            style={
              {
                '--x': star.x,
                '--y': star.y,
                '--twinkle-duration': star.duration,
                '--twinkle-delay': star.delay,
              } as CSSProperties
            }
          >
            <path d="M6 1 7.2 4.8 11 6 7.2 7.2 6 11 4.8 7.2 1 6 4.8 4.8Z" fill="var(--lm-season-fg)" />
          </svg>
        ))}

        {/* Misty Gothic ridge & pines */}
        <svg className={styles.spires} viewBox="0 0 960 22" preserveAspectRatio="none">
          <path
            d="M0 22v-6c80-5 150-6 230 0 75 5 160-7 240-3 85 4 170-6 255-1 78 4 155-5 235-2v12H0Z"
            fill="var(--lm-season-border)"
          />
          <g fill="var(--lm-season-2)" opacity="0.45">
            <path d="M180 20l5-12 5 12h-10Zm280 0l4-10 4 10h-8Zm12 0l6-14 6 14h-12Zm290 0l5-12 5 12h-10Z" />
          </g>
        </svg>
      </div>

      {/* Layer 2: Rising amber & violet twilight embers */}
      <div className={stage.ambientLayer}>
        {EMBERS.map((ember, index) => (
          <svg
            key={index}
            className={stage.riser}
            viewBox="0 0 12 12"
            width={ember.size}
            height={ember.size}
            style={
              {
                '--x': ember.x,
                '--rise-duration': ember.duration,
                '--rise-delay': ember.delay,
                '--sway-x': ember.swayX,
                '--sway-end': ember.swayEnd,
                '--p-opacity': ember.opacity,
                '--rest-y': ember.restY,
              } as CSSProperties
            }
          >
            <circle cx="6" cy="6" r="3" fill={ember.color} />
          </svg>
        ))}
      </div>

      {/* Layer 3: Hero Witch & Flapping Bats gliding across the moonlit sky */}
      <div className={stage.heroLayer}>
        <div
          className={stage.glideCarrier}
          style={
            {
              '--glide-duration': '16.5s',
              '--glide-delay': '-2.9s',
            } as CSSProperties
          }
        >
          <div className={stage.glideActor}>
            <div className={stage.bobbing} style={{ '--bob-duration': '3.1s' } as CSSProperties}>
              <MoonlitWitchFlight />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
