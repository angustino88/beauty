import type { CSSProperties } from 'react';
import type { SeasonSceneProps } from '../../types';
import stage from '../shared/StagePrimitives.module.css';
import styles from './SummerScene.module.css';

const SUN_GLINTS = [
  { x: '18%', y: '74%', size: 7, duration: '2.6s', delay: '-0.3s' },
  { x: '37%', y: '78%', size: 6, duration: '3.2s', delay: '-1.4s' },
  { x: '58%', y: '75%', size: 7, duration: '2.9s', delay: '-2.1s' },
  { x: '77%', y: '78%', size: 6, duration: '3.4s', delay: '-0.8s' },
] as const;

function SailboatAndDolphin() {
  return (
    <svg
      className={styles.boatSvg}
      viewBox="0 0 184 52"
      width="156"
      height="44"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lmSailMain" x1="56" y1="8" x2="88" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#e2f4fb" />
        </linearGradient>
        <linearGradient id="lmSailAccent" x1="88" y1="12" x2="108" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fb923c" />
          <stop offset="100%" stopColor="#f97316" />
        </linearGradient>
        <linearGradient id="lmBoatHull" x1="48" y1="36" x2="108" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0e7490" />
          <stop offset="100%" stopColor="#0891b2" />
        </linearGradient>
        <linearGradient id="lmDolphin" x1="136" y1="22" x2="174" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>

      {/* Shimmering seafoam wake behind the boat */}
      <g className={styles.wakeGlint} stroke="var(--lm-season-1)" strokeLinecap="round">
        <path className={stage.flowRibbon} d="M4 42.5C18 40 32 45 48 42" strokeWidth="1.5" opacity="0.72" />
        <path d="M18 45.5h26" strokeWidth="1.2" opacity="0.55" />
      </g>

      {/* Sailboat */}
      <g className={styles.boatRock}>
        {/* Mast & fluttering pennant */}
        <path d="M84 8v29" stroke="#64748b" strokeWidth="1.7" strokeLinecap="round" />
        <path className={styles.flagFlutter} d="M84 8l9.5 2.4-9.5 2.4Z" fill="#f59e0b" />

        {/* Rear jib sail (crisp white with subtle shadow fold) */}
        <path d="M82 10.5L55 34.5c9 1 18 .6 27-.8V10.5Z" fill="url(#lmSailMain)" stroke="#cbd5e1" strokeWidth="0.7" />
        <path d="M82 13L64 34" stroke="#bae6fd" strokeWidth="0.9" opacity="0.55" />
        {/* Front genoa sail (warm coral-gold with highlight) */}
        <path d="M86 13c10.5 5.6 16.5 13 19 21-6.5.8-12.8.6-19-.3V13Z" fill="url(#lmSailAccent)" />
        <path d="M88 15.5c7 4.2 11.5 9.8 13.5 16" stroke="#fed7aa" strokeWidth="0.9" strokeLinecap="round" opacity="0.55" />

        {/* Sleek yacht hull + cabin window + golden trim */}
        <path d="M48 36.5h63c-2.6 5.2-8.4 7.5-17.5 7.5H61c-7.5 0-11.5-2.6-13-7.5Z" fill="url(#lmBoatHull)" />
        <path d="M51.5 38.8h56" stroke="#fde68a" strokeWidth="1.35" strokeLinecap="round" />
        <circle cx="72" cy="41.3" r="1" fill="#e0f2fe" opacity="0.85" />
        <circle cx="80" cy="41.3" r="1" fill="#e0f2fe" opacity="0.85" />
        <circle cx="88" cy="41.3" r="1" fill="#e0f2fe" opacity="0.85" />
      </g>

      {/* Playful leaping dolphin ahead of the sailboat */}
      <g className={styles.dolphinLeap}>
        <path
          d="M137 36c4-9 14-14 23-10 4 1.8 6.5 4.4 9 6.6 1.5.5 2.8.8 3.6 1.4-.9.8-2.4 1.1-4.2.9-3.8 1.2-8 .4-12.5-1.4-4.5-1.8-9.2-1.2-12.6 2.8l-3 3.4c-2.2-.2-3.4-1.5-3.3-3.7Z"
          fill="url(#lmDolphin)"
        />
        <path d="M150 25.2c1.4-2.8 3.6-4.2 5.4-4-1.2 1.8-1 3.3-.2 4.6" fill="#0284c7" />
        <path d="M148 31.8c4.4-1.2 9.4-.4 14 1.4" stroke="#e0f2fe" strokeWidth="1.3" strokeLinecap="round" opacity="0.85" />
        <circle cx="164.5" cy="30.6" r="0.8" fill="#0f172a" />
        {/* Water splash droplets */}
        <path d="M134 33c1.5-4 4.5-7 8-8.5" stroke="#bae6fd" strokeWidth="1" strokeLinecap="round" strokeDasharray="2 3" opacity="0.75" />
        <circle cx="135" cy="28" r="1.2" fill="#7dd3fc" opacity="0.85" />
        <circle cx="141" cy="24" r="0.9" fill="#e0f2fe" opacity="0.8" />
      </g>
    </svg>
  );
}

function SeagullPair() {
  return (
    <svg viewBox="0 0 64 24" width="54" height="20" fill="none" aria-hidden="true">
      {/* Lead seagull */}
      <g stroke="var(--lm-season-fg)" strokeWidth="1.6" strokeLinecap="round" opacity="0.82">
        <path className={styles.gullWingLeft} d="M40 10c-3.5-4.2-8-4.5-11.5-1" />
        <path className={styles.gullWingRight} d="M40 10c3.5-4.2 8-4.5 11.5-1" />
      </g>
      {/* Trailing smaller seagull */}
      <g stroke="var(--lm-season-fg)" strokeWidth="1.35" strokeLinecap="round" opacity="0.58">
        <path className={styles.gullWingLeft} d="M16 15c-2.8-3.2-6.2-3.4-9-0.8" />
        <path className={styles.gullWingRight} d="M16 15c2.8-3.2 6.2-3.4 9-0.8" />
      </g>
    </svg>
  );
}

export default function SummerScene({ paused }: SeasonSceneProps) {
  return (
    <div className={stage.scene} data-paused={paused || undefined} aria-hidden="true">
      {/* Layer 1: Sunlit wash, warm spinning sun, soft drifting clouds, ocean waves */}
      <div className={stage.backdropLayer}>
        <div className={styles.skyWash} />

        {/* Warm Sun */}
        <svg className={styles.sunWrap} viewBox="0 0 40 40" fill="none">
          <circle className={styles.sunHalo} cx="20" cy="20" r="15" fill="var(--lm-season-2)" opacity="0.24" />
          <g className={styles.sunRays} stroke="var(--lm-season-2)" strokeWidth="1.7" strokeLinecap="round" opacity="0.85">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
              <path key={angle} d="M20 4.5V8" transform={`rotate(${angle} 20 20)`} />
            ))}
          </g>
          <circle cx="20" cy="20" r="7.5" fill="var(--lm-season-2)" />
          <circle cx="18" cy="18" r="2.2" fill="#fffbeb" opacity="0.55" />
        </svg>

        {/* Soft clouds */}
        <svg className={styles.cloudTrackA} viewBox="0 0 60 22" width="52" height="19" fill="none">
          <path d="M12 18h36a7 7 0 0 0 1-13.9A10 10 0 0 0 30 3a8 8 0 0 0-14 4.2A6 6 0 0 0 12 18Z" fill="var(--lm-season-border)" />
        </svg>
        <svg className={styles.cloudTrackB} viewBox="0 0 54 20" width="46" height="17" fill="none">
          <path d="M10 16h32a6 6 0 0 0 .8-11.9A8.5 8.5 0 0 0 26 3a7 7 0 0 0-12 3.8A5 5 0 0 0 10 16Z" fill="var(--lm-season-border)" />
        </svg>

        {/* Dual-layer ocean waves */}
        <svg className={styles.waveBack} viewBox="0 0 960 24" preserveAspectRatio="none">
          <path
            d="M0 14c48-8 96 8 144 0s96 8 144 0 96 8 144 0 96 8 144 0 96 8 144 0 96 8 144 0 64 6 96 0v10H0Z"
            fill="var(--lm-season-1)"
          />
        </svg>
        <svg className={styles.waveFront} viewBox="0 0 960 24" preserveAspectRatio="none">
          <path
            d="M0 16c40 6 80-8 120 0s80-8 120 0 80-8 120 0 80-8 120 0 80-8 120 0 80-8 120 0 80-8 120 0 80-8 120 0v8H0Z"
            fill="var(--lm-season-1)"
          />
        </svg>
      </div>

      {/* Layer 2: Sunlit ocean sparkles + soaring seagulls */}
      <div className={stage.ambientLayer}>
        {SUN_GLINTS.map((glint, index) => (
          <svg
            key={index}
            className={stage.twinkle}
            viewBox="0 0 12 12"
            width={glint.size}
            height={glint.size}
            style={
              {
                '--x': glint.x,
                '--y': glint.y,
                '--twinkle-duration': glint.duration,
                '--twinkle-delay': glint.delay,
              } as CSSProperties
            }
          >
            <path d="M6 1 7.2 4.8 11 6 7.2 7.2 6 11 4.8 7.2 1 6 4.8 4.8Z" fill="var(--lm-season-2)" />
          </svg>
        ))}

        <div
          className={stage.glideCarrier}
          style={
            {
              '--glide-duration': '14s',
              '--glide-delay': '-7.5s',
            } as CSSProperties
          }
        >
          <div className={stage.glideActor} style={{ top: '30%' }}>
            <SeagullPair />
          </div>
        </div>
      </div>

      {/* Layer 3: Hero Sailboat & Leaping Dolphin cruising across the waves */}
      <div className={stage.heroLayer}>
        <div
          className={stage.glideCarrier}
          style={
            {
              '--glide-duration': '19s',
              '--glide-delay': '-3.4s',
            } as CSSProperties
          }
        >
          <div className={stage.glideActor} style={{ top: '53%' }}>
            <SailboatAndDolphin />
          </div>
        </div>
      </div>
    </div>
  );
}
