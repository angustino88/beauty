import type { CSSProperties } from 'react';
import type { SeasonSceneProps } from '../../types';
import stage from '../shared/StagePrimitives.module.css';
import styles from './WinterScene.module.css';

const CRYSTALS = [
  { x: '9%', size: 12, duration: '8.6s', delay: '-1.4s', swayX: '10px', swayEnd: '-6px', opacity: 0.78, restY: '16px', color: 'var(--lm-season-1)' },
  { x: '22%', size: 10, duration: '7.4s', delay: '-4.2s', swayX: '-8px', swayEnd: '8px', opacity: 0.66, restY: '32px', color: 'var(--lm-season-fg)' },
  { x: '37%', size: 13, duration: '9.2s', delay: '-2.3s', swayX: '12px', swayEnd: '-5px', opacity: 0.74, restY: '14px', color: 'var(--lm-season-2)' },
  { x: '54%', size: 11, duration: '8.0s', delay: '-5.5s', swayX: '-9px', swayEnd: '7px', opacity: 0.7, restY: '28px', color: 'var(--lm-season-1)' },
  { x: '70%', size: 13, duration: '9.0s', delay: '-0.9s', swayX: '11px', swayEnd: '-6px', opacity: 0.76, restY: '18px', color: 'var(--lm-season-fg)' },
  { x: '85%', size: 10, duration: '7.6s', delay: '-3.8s', swayX: '-8px', swayEnd: '6px', opacity: 0.64, restY: '30px', color: 'var(--lm-season-2)' },
] as const;

const STARS = [
  { x: '15%', y: '18%', size: 7, duration: '3.3s', delay: '-0.5s' },
  { x: '46%', y: '15%', size: 6, duration: '2.9s', delay: '-1.8s' },
  { x: '78%', y: '19%', size: 7, duration: '3.6s', delay: '-1.1s' },
] as const;

function CrystalGlyph({ color }: { color: string }) {
  return (
    <g stroke={color} strokeWidth="1.5" strokeLinecap="round" fill="none">
      {[0, 60, 120].map((angle) => (
        <path key={angle} d="M12 3v18M12 6.5l-2-1.6M12 6.5l2-1.6M12 17.5l-2 1.6M12 17.5l2 1.6" transform={`rotate(${angle} 12 12)`} />
      ))}
    </g>
  );
}

/**
 * Editorial Nordic Winter motif: a majestic Arctic Polar Bear and cub voyaging
 * across a faceted crystal ice floe beneath northern lights and drifting snow.
 * Uses theme-aware contrast tokens so white fur stays razor-sharp in Light & Dark mode.
 */
function PolarBearIceFloeIllustration() {
  return (
    <svg
      className={styles.polarSvg}
      viewBox="0 0 212 52"
      width="178"
      height="44"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lmPolarFur" x1="112" y1="12" x2="176" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--win-bear-light)" />
          <stop offset="65%" stopColor="var(--win-bear-mid)" />
          <stop offset="100%" stopColor="var(--win-bear-shadow)" />
        </linearGradient>
        <linearGradient id="lmIceDeck" x1="46" y1="34" x2="194" y2="43" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--win-ice-top)" />
          <stop offset="65%" stopColor="var(--win-ice-mid)" />
          <stop offset="100%" stopColor="var(--win-ice-top)" />
        </linearGradient>
        <linearGradient id="lmIceKeel" x1="50" y1="40" x2="188" y2="49" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--win-ice-side)" />
          <stop offset="55%" stopColor="var(--win-ice-deep)" />
          <stop offset="100%" stopColor="var(--win-ice-side)" />
        </linearGradient>
      </defs>

      {/* Glacier water wake & twinkling frost crystals */}
      <path className={stage.flowRibbon} d="M4 39C18 35 30 43 46 39" stroke="var(--win-ribbon)" strokeWidth="1.45" strokeLinecap="round" opacity="0.78" />
      <path className={styles.frostSpark} d="M16 22l1.2 2.4 2.4 1.2-2.4 1.2-1.2 2.4-1.2-2.4-2.4-1.2 2.4-1.2Z" fill="var(--win-ribbon)" />
      <circle className={styles.frostSpark} style={{ animationDelay: '-0.85s' }} cx="34" cy="30" r="1.35" fill="var(--win-ribbon)" />

      {/* Buoyant glacier ice floe + Polar Bear family */}
      <g className={styles.floeRock}>
        {/* Multi-faceted Crystal Ice Floe */}
        <path d="M50 40h138l-12 7-44 2-40-3-32 1-10-7Z" fill="url(#lmIceKeel)" opacity="0.92" />
        <path d="M54 41h38l-6 5-26 1-6-6Zm72 0h58l-8 6-44 2-6-8Z" fill="var(--win-ice-mid)" opacity="0.45" />
        <path
          d="M46 39l12-5h120l16 5-10 3H54l-8-3Z"
          fill="url(#lmIceDeck)"
          stroke="var(--win-ice-stroke)"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />

        {/* Polar Bear Cub trotting behind mother */}
        <g className={styles.cubBounce}>
          <circle cx="65.5" cy="29.5" r="1.8" fill="var(--win-bear-light)" stroke="var(--win-bear-stroke)" strokeWidth="0.8" />
          {/* Cub far legs */}
          <path d="M71 32l-1 4.8h3.4l1-4.5m10.5 0l1.2 4.5h3.2l-1-4.8" fill="var(--win-bear-shadow)" stroke="var(--win-bear-stroke)" strokeWidth="0.75" strokeLinejoin="round" />
          {/* Cub body */}
          <path
            d="M66.5 31c0-5.4 6.5-7.6 14.5-6.6 4.2.5 7.5 1.8 9.2 4 .8 1.2.4 4.2-1 5.2-6 1.2-15.5 1.2-21.5-.4-.8-.3-1.2-1.1-1.2-2.2Z"
            fill="url(#lmPolarFur)"
            stroke="var(--win-bear-stroke)"
            strokeWidth="0.85"
          />
          {/* Cub near legs */}
          <path d="M74 32v4.8h3.6V32m8.4 0v4.8h3.6V32" fill="var(--win-bear-light)" stroke="var(--win-bear-stroke)" strokeWidth="0.75" strokeLinejoin="round" />
          {/* Cub ear & sculpted head */}
          <circle cx="88.5" cy="23.5" r="1.65" fill="var(--win-bear-mid)" stroke="var(--win-bear-stroke)" strokeWidth="0.75" />
          <ellipse cx="92" cy="27.2" rx="4.8" ry="3.7" fill="var(--win-bear-light)" stroke="var(--win-bear-stroke)" strokeWidth="0.85" />
          <circle cx="93.6" cy="26.5" r="0.85" fill="#0f172a" />
          <circle cx="96.7" cy="27.4" r="1" fill="#0f172a" />
        </g>

        {/* Majestic Adult Arctic Polar Bear striding forward */}
        <g>
          {/* Short round arctic tail */}
          <circle cx="111.5" cy="24.2" r="2.3" fill="var(--win-bear-light)" stroke="var(--win-bear-stroke)" strokeWidth="0.85" />

          {/* Far legs (subtle stride) */}
          <g className={styles.bearLegBack}>
            <path d="M119 29l-3.5 8.5h6l2.5-8m22-.5l4 8.5h6l-3.5-8.5" fill="var(--win-bear-shadow)" stroke="var(--win-bear-stroke)" strokeWidth="0.85" strokeLinejoin="round" />
          </g>

          {/* Sculpted Polar Bear torso, sloped arctic neck & tapered snout */}
          <path
            d="M112 26.8c0-9.6 12-13.2 25.5-12.2 8.8.7 16.5.2 24.5-.3 5.8-.3 11 1 15 3.6 1.6 1 1.6 2.9-.5 3.8-3.6 1.4-10 1.4-14.8 2.8-4 2.2-8.2 5-16.2 5.6-10 .8-22.8.8-31.5-.8-1.3-.3-2-1.2-2-2.5Z"
            fill="url(#lmPolarFur)"
            stroke="var(--win-bear-stroke)"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />

          {/* Subtle shoulder fur highlight */}
          <path d="M122 18.2c7-2 15-2 23-.8" stroke="#ffffff" strokeWidth="1" strokeLinecap="round" opacity="0.65" />

          {/* Near legs (counter-stride) */}
          <g className={styles.bearLegFront}>
            <path d="M117 25.5c-.8 4.8 1.6 8.8 3.2 12h6.8c-.2-3.8-1-7.8-2-11.5" fill="var(--win-bear-light)" stroke="var(--win-bear-stroke)" strokeWidth="0.9" strokeLinejoin="round" />
            <path d="M142 25c1 4.8 3.6 8.8 6 12.5h6.8c-1.2-4.2-3.4-8.2-5-12" fill="var(--win-bear-light)" stroke="var(--win-bear-stroke)" strokeWidth="0.9" strokeLinejoin="round" />
          </g>

          {/* Woven Arctic Cobalt Scarf fluttering in the frost breeze */}
          <g className={styles.scarfFlutter}>
            <path d="M153 22c-5 2.5-10 3.2-15.5 2.2 4 3 9.5 3.6 15.5 1.4" fill="var(--win-scarf)" stroke="var(--win-scarf-stroke)" strokeWidth="0.7" strokeLinejoin="round" />
            <path d="M153 23.5c-4 3.4-8 5.2-12.5 5.4 4.2 1.4 8.6.5 13-2.6" fill="var(--win-scarf-light)" stroke="var(--win-scarf-stroke)" strokeWidth="0.65" strokeLinejoin="round" />
          </g>
          <path d="M154.5 15.2c1.8 3.5 2.4 6.8 1.5 9.8l4.2-.8c1-3.2.5-6.4-1.4-9.2l-4.3.2Z" fill="var(--win-scarf)" stroke="var(--win-scarf-stroke)" strokeWidth="0.75" strokeLinejoin="round" />

          {/* Small rounded arctic ear, dark eye & charcoal nose tip */}
          <ellipse cx="163" cy="14" rx="2.1" ry="1.9" fill="var(--win-bear-mid)" stroke="var(--win-bear-stroke)" strokeWidth="0.85" />
          <circle cx="170.4" cy="17.8" r="1.05" fill="#0f172a" />
          <circle cx="170.8" cy="17.4" r="0.32" fill="#ffffff" />
          <ellipse cx="178" cy="19.4" rx="1.5" ry="1.25" fill="#0f172a" />
        </g>
      </g>
    </svg>
  );
}

export default function WinterScene({ paused }: SeasonSceneProps) {
  return (
    <div className={`${stage.scene} ${styles.themeVars}`} data-paused={paused || undefined} aria-hidden="true">
      {/* Layer 1: Glacier frost wash, aurora veil, stars & alpine peaks */}
      <div className={stage.backdropLayer}>
        <div className={styles.frostWash} />
        <svg className={styles.auroraVeil} viewBox="0 0 960 40" preserveAspectRatio="none">
          <defs>
            <linearGradient id="lmWinterAurora" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--lm-season-1)" stopOpacity="0" />
              <stop offset="32%" stopColor="var(--lm-season-1)" stopOpacity="0.42" />
              <stop offset="68%" stopColor="var(--lm-season-2)" stopOpacity="0.34" />
              <stop offset="100%" stopColor="var(--lm-season-1)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 18C180 4 340 28 520 12S800 26 960 12v14C800 32 620 18 460 28S160 16 0 28Z" fill="url(#lmWinterAurora)" />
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

        {/* Crisp alpine ridge silhouette */}
        <svg className={styles.peaks} viewBox="0 0 960 24" preserveAspectRatio="none">
          <path
            d="M0 24L80 12l65 8 95-14 85 11 110-13 90 12 105-11 95 10 115-12 120 14v7H0Z"
            fill="var(--lm-season-border)"
          />
        </svg>
      </div>

      {/* Layer 2: Crystalline snowflakes */}
      <div className={stage.ambientLayer}>
        {CRYSTALS.map((crystal, index) => (
          <svg
            key={index}
            className={stage.particle}
            viewBox="0 0 24 24"
            width={crystal.size}
            height={crystal.size}
            style={
              {
                '--x': crystal.x,
                '--fall-duration': crystal.duration,
                '--fall-delay': crystal.delay,
                '--sway-x': crystal.swayX,
                '--sway-end': crystal.swayEnd,
                '--p-opacity': crystal.opacity,
                '--rest-y': crystal.restY,
              } as CSSProperties
            }
          >
            <CrystalGlyph color={crystal.color} />
          </svg>
        ))}
      </div>

      {/* Layer 3: Hero Arctic Polar Bear & Cub sailing on a crystal ice floe */}
      <div className={stage.heroLayer}>
        <div
          className={stage.glideCarrier}
          style={
            {
              '--glide-duration': '18s',
              '--glide-delay': '-3.0s',
            } as CSSProperties
          }
        >
          <div className={stage.glideActor} style={{ top: '53%' }}>
            <PolarBearIceFloeIllustration />
          </div>
        </div>
      </div>
    </div>
  );
}
