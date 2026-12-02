import type { CSSProperties } from 'react';
import type { SeasonSceneProps } from '../../types';
import stage from '../shared/StagePrimitives.module.css';
import styles from './ChristmasScene.module.css';

interface SnowParticle {
  x: string;
  size: number;
  duration: string;
  delay: string;
  swayX: string;
  swayEnd: string;
  opacity: number;
  restY: string;
  variant: 'flake' | 'dot';
  color: string;
}

const SNOW_PARTICLES: readonly SnowParticle[] = [
  { x: '7%', size: 12, duration: '8.5s', delay: '-1.2s', swayX: '10px', swayEnd: '-6px', opacity: 0.78, restY: '14px', variant: 'flake', color: 'var(--lm-season-1)' },
  { x: '15%', size: 6, duration: '6.8s', delay: '-4.1s', swayX: '-8px', swayEnd: '8px', opacity: 0.55, restY: '32px', variant: 'dot', color: 'var(--lm-season-fg)' },
  { x: '24%', size: 14, duration: '9.4s', delay: '-6.3s', swayX: '14px', swayEnd: '-4px', opacity: 0.72, restY: '18px', variant: 'flake', color: 'var(--lm-season-fg)' },
  { x: '34%', size: 10, duration: '7.6s', delay: '-2.5s', swayX: '-10px', swayEnd: '6px', opacity: 0.62, restY: '34px', variant: 'flake', color: 'var(--lm-season-2)' },
  { x: '43%', size: 5, duration: '6.2s', delay: '-5.0s', swayX: '9px', swayEnd: '-7px', opacity: 0.5, restY: '12px', variant: 'dot', color: 'var(--lm-season-1)' },
  { x: '53%', size: 13, duration: '8.9s', delay: '-0.8s', swayX: '-12px', swayEnd: '10px', opacity: 0.74, restY: '24px', variant: 'flake', color: 'var(--lm-season-1)' },
  { x: '62%', size: 6, duration: '7.1s', delay: '-3.6s', swayX: '8px', swayEnd: '-6px', opacity: 0.52, restY: '38px', variant: 'dot', color: 'var(--lm-season-fg)' },
  { x: '71%', size: 11, duration: '8.2s', delay: '-5.8s', swayX: '-9px', swayEnd: '8px', opacity: 0.65, restY: '14px', variant: 'flake', color: 'var(--lm-season-2)' },
  { x: '80%', size: 14, duration: '9.6s', delay: '-2.1s', swayX: '12px', swayEnd: '-8px', opacity: 0.68, restY: '28px', variant: 'flake', color: 'var(--lm-season-fg)' },
  { x: '89%', size: 6, duration: '6.5s', delay: '-4.7s', swayX: '-7px', swayEnd: '5px', opacity: 0.48, restY: '18px', variant: 'dot', color: 'var(--lm-season-1)' },
];

const STARS = [
  { x: '11%', y: '18%', size: 7, duration: '3.2s', delay: '-0.4s' },
  { x: '29%', y: '14%', size: 6, duration: '2.8s', delay: '-1.5s' },
  { x: '48%', y: '20%', size: 8, duration: '3.8s', delay: '-2.2s' },
  { x: '67%', y: '15%', size: 6, duration: '3.1s', delay: '-0.9s' },
  { x: '84%', y: '22%', size: 7, duration: '3.5s', delay: '-1.8s' },
] as const;

function SnowflakeGlyph({ color }: { color: string }) {
  return (
    <g stroke={color} strokeWidth="1.6" strokeLinecap="round" fill="none">
      <path d="M12 3v18M12 6.5l-2.2-1.8M12 6.5l2.2-1.8M12 17.5l-2.2 1.8M12 17.5l2.2 1.8" />
      <path d="M12 3v18M12 6.5l-2.2-1.8M12 6.5l2.2-1.8M12 17.5l-2.2 1.8M12 17.5l2.2 1.8" transform="rotate(60 12 12)" />
      <path d="M12 3v18M12 6.5l-2.2-1.8M12 6.5l2.2-1.8M12 17.5l-2.2 1.8M12 17.5l2.2 1.8" transform="rotate(120 12 12)" />
    </g>
  );
}

/**
 * Handcrafted lightweight Santa sleigh + tandem galloping reindeer illustration.
 * Uses articulated leg & body groups for smooth 60fps CSS gallop motion.
 */
function SantaSleighIllustration() {
  return (
    <svg
      className={styles.sleighSvg}
      viewBox="0 0 218 56"
      width="174"
      height="45"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lmSleighBody" x1="36" y1="22" x2="96" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e03a45" />
          <stop offset="100%" stopColor="#9e1925" />
        </linearGradient>
        <linearGradient id="lmSleighGold" x1="30" y1="20" x2="108" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde08d" />
          <stop offset="55%" stopColor="#e6ac32" />
          <stop offset="100%" stopColor="#c48216" />
        </linearGradient>
        <radialGradient id="lmRudolphHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ff4757" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#ff4757" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#ff4757" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Magic stardust ribbon & sparkles trailing behind the sleigh */}
      <g>
        <path className={stage.flowRibbon} d="M2 31C14 24 24 36 37 29" stroke="#fde08d" strokeWidth="1.45" strokeLinecap="round" opacity="0.82" />
        <path className={styles.trailSparkleA} d="M8 28l1.6 3.2L13 32.8l-3.4 1.6L8 37.6l-1.6-3.2L3 32.8l3.4-1.6Z" fill="#f7cf66" />
        <path className={styles.trailSparkleB} d="M22 18l1.2 2.4 2.4 1.2-2.4 1.2L22 25.2l-1.2-2.4-2.4-1.2 2.4-1.2Z" fill="#fde69e" />
        <path className={styles.trailSparkleC} d="M26 36l1 2 2 1-2 1-1 2-1-2-2-1 2-1Z" fill="#f7cf66" />
        <circle className={styles.trailSparkleB} cx="15" cy="23" r="1.4" fill="#fde69e" />
        <circle className={styles.trailSparkleC} cx="17" cy="40" r="1.1" fill="#f5b841" />
        <circle className={styles.trailSparkleA} cx="31" cy="27" r="1.2" fill="#fff2c2" />
      </g>

      {/* Sleigh + Santa + Gift Sack */}
      <g>
        {/* Gift sack & wrapped presents tucked in the back */}
        <path d="M44 26c-3-6 0-12 7-13 5-1 10 2 11 8l1 6H45l-1-1Z" fill="#9c6b3b" />
        <path d="M47 15c2-1 5-1 8 0" stroke="#c89259" strokeWidth="1.2" strokeLinecap="round" />
        <rect x="52" y="12" width="8" height="8" rx="1.4" fill="#239e5c" transform="rotate(-12 56 16)" />
        <path d="M56 12v8M52 16h8" stroke="#f7cf66" strokeWidth="1.2" transform="rotate(-12 56 16)" />
        <rect x="44" y="16" width="6.5" height="6.5" rx="1.2" fill="#e6ac32" transform="rotate(10 47 19)" />
        <path d="M47.2 16v6.5" stroke="#c82333" strokeWidth="1.1" transform="rotate(10 47 19)" />

        {/* Santa Claus */}
        <g className={styles.santaBob}>
          {/* Coat torso */}
          <path d="M67 28c0-6 4-10 9.5-10 4.5 0 7.5 3.5 8 9l-1 4H67v-3Z" fill="#d62839" />
          {/* White fur trim & arm reaching for reins */}
          <path d="M77 22l9 2" stroke="#d62839" strokeWidth="3.4" strokeLinecap="round" />
          <circle cx="86.5" cy="24.2" r="2" fill="#2b2d36" />
          <path d="M84 23.2l1.6.4" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" />
          {/* Head & rosy cheek */}
          <circle cx="76.5" cy="14.2" r="4.3" fill="#ffd4b8" />
          <circle cx="78.8" cy="14.8" r="1" fill="#f28482" opacity="0.7" />
          <circle cx="78.4" cy="13.4" r="0.7" fill="#1f2430" />
          {/* Lush white beard */}
          <path d="M73 16c1 4.5 4.8 6.4 8 4.4 1.2-.8 1.5-2.3.5-3.4-1.8.8-5 .6-8.5-1Z" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.6" />
          {/* Santa hat + white pom-pom */}
          <path d="M71.5 11.8c1.5-4.4 7.5-5.6 10.2-1.4-2.8-1-6.5-.2-10.2 1.4Z" fill="#d62839" />
          <path d="M71.4 11.4c-2.6.2-4.6 1.6-5.2 3.2" stroke="#d62839" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="65.8" cy="14.9" r="1.7" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.55" />
          <path d="M71.4 12.2c3.2-1.2 6.8-1 9.6.4" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        </g>

        {/* Sleigh body */}
        <path
          d="M39 24c4 1 6 5 9 5h23c6 0 11-4 17-4 5 0 9 3 10 8-1 6-6 9-14 9H50c-8 0-12-5-13-13 0-3 .7-5 2-5Z"
          fill="url(#lmSleighBody)"
        />
        {/* Golden trim along sleigh top edge */}
        <path
          d="M40 24.5c3.5 1.2 5.6 4.8 8.8 4.8h22.5c5.8 0 10.6-3.8 16.5-3.8 4.4 0 8.1 2.2 9.4 6.2"
          stroke="url(#lmSleighGold)"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {/* Decorative golden swirl on sleigh side */}
        <path d="M54 35.5c5 2 14 2 22-.5 4-1.3 8-1.2 11 .4" stroke="#fde08d" strokeWidth="1.3" strokeLinecap="round" opacity="0.85" />

        {/* Sleigh runners & struts */}
        <path d="M51 42l-2 5.5M81 42l2 5.5" stroke="url(#lmSleighGold)" strokeWidth="2" strokeLinecap="round" />
        <path
          d="M36 47.5h56c7 0 11.5-2.6 12.5-6.6.5-2-1.2-3.4-2.8-2.6-1.4.7-1.6 2.2-.6 3.1"
          stroke="url(#lmSleighGold)"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      </g>

      {/* Golden reins linking Santa to both reindeer */}
      <path d="M87 24.4c14 3.4 26 2.8 48-2.2M137 22.2c12 2.4 25 2.4 42-1.8" stroke="#f4c864" strokeWidth="1.25" strokeLinecap="round" opacity="0.92" />
      <circle cx="114" cy="25.6" r="1.2" fill="#fde08d" />
      <circle cx="160" cy="22.8" r="1.2" fill="#fde08d" />

      {/* Rear Reindeer */}
      <g className={styles.reindeerRear}>
        <g className={styles.backLegs}>
          <path d="M123 32l-6 10.5M126 32.5l-2.5 11" stroke="#854f2a" strokeWidth="2.3" strokeLinecap="round" />
        </g>
        <g className={styles.frontLegs}>
          <path d="M139 30.5l7 9.2M136 31.5l3.5 10.5" stroke="#854f2a" strokeWidth="2.3" strokeLinecap="round" />
        </g>
        {/* Body & neck */}
        <path d="M120 30c1-5 6-7 13-6.8 5 .2 8.5 1.8 11 4.2 1 3.4-1.5 6.4-7 6.8h-12c-3.5 0-5.4-1.8-5-4.2Z" fill="#a6683c" />
        <path d="M119 28.6l-3.2-2.2" stroke="#f6e4cf" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M138 26.5l4-7.2 4.5 1.4-2.8 8.2" fill="#a6683c" />
        {/* Head & snout */}
        <ellipse cx="145.8" cy="19.8" rx="4.4" ry="2.8" fill="#b87749" transform="rotate(-12 145.8 19.8)" />
        <circle cx="147.2" cy="18.8" r="0.8" fill="#1e1b18" />
        <circle cx="150.2" cy="19.3" r="1.1" fill="#3a2315" />
        {/* Red harness collar + golden bell */}
        <path d="M137.5 24.4l6 2.4" stroke="#d62839" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="143.2" cy="27.4" r="1.4" fill="#f7cf66" />
        {/* Antlers */}
        <path d="M142.5 17.2l-2.5-6.2m1.4 3.4l-2.8-1.4m3.8 1.2l1.6-4.2" stroke="#d8b082" strokeWidth="1.35" strokeLinecap="round" />
      </g>

      {/* Lead Reindeer (Rudolph with glowing red nose!) */}
      <g className={styles.reindeerLead}>
        <g className={styles.leadBackLegs}>
          <path d="M168 30.5l-6 10.5M171 31l-2.5 11" stroke="#8c542d" strokeWidth="2.3" strokeLinecap="round" />
        </g>
        <g className={styles.leadFrontLegs}>
          <path d="M184 29l7.5 8.8M181 30l3.8 10.4" stroke="#8c542d" strokeWidth="2.3" strokeLinecap="round" />
        </g>
        {/* Body & cream chest */}
        <path d="M165 28.5c1-5 6-7 13-6.8 5 .2 8.5 1.8 11 4.2 1 3.4-1.5 6.4-7 6.8h-12c-3.5 0-5.4-1.8-5-4.2Z" fill="#b87647" />
        <path d="M164 27.1l-3.2-2.2" stroke="#f6e4cf" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M183 25l4-7.2 4.5 1.4-2.8 8.2" fill="#b87647" />
        {/* Head */}
        <ellipse cx="191.2" cy="18.3" rx="4.6" ry="2.9" fill="#c78556" transform="rotate(-10 191.2 18.3)" />
        <circle cx="192.4" cy="17.3" r="0.85" fill="#1e1b18" />
        {/* Collar & bell */}
        <path d="M182.5 22.9l6 2.4" stroke="#d62839" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="188.3" cy="25.9" r="1.45" fill="#f7cf66" />
        {/* Antlers */}
        <path d="M187.8 15.6l-2.4-6.4m1.3 3.5l-3-1.4m4 1.3l1.8-4.4" stroke="#e2be94" strokeWidth="1.4" strokeLinecap="round" />
        {/* Rudolph's glowing red nose */}
        <circle className={styles.rudolphGlow} cx="196.2" cy="17.8" r="5.5" fill="url(#lmRudolphHalo)" />
        <circle cx="196.2" cy="17.8" r="1.75" fill="#ff3b47" />
        <circle cx="195.8" cy="17.3" r="0.55" fill="#ffd6da" />
      </g>
    </svg>
  );
}

export default function ChristmasScene({ paused }: SeasonSceneProps) {
  return (
    <div className={stage.scene} data-paused={paused || undefined} aria-hidden="true">
      {/* Layer 1: Subtle polar aurora glow, stars, and frosted pine silhouette horizon */}
      <div className={stage.backdropLayer}>
        <div className={styles.aurora} />
        <svg className={styles.auroraRibbon} viewBox="0 0 960 40" preserveAspectRatio="none">
          <defs>
            <linearGradient id="lmAuroraFill" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--lm-season-1)" stopOpacity="0" />
              <stop offset="30%" stopColor="var(--lm-season-1)" stopOpacity="0.45" />
              <stop offset="65%" stopColor="#38bdf8" stopOpacity="0.32" />
              <stop offset="100%" stopColor="var(--lm-season-1)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 18C160 4 320 28 490 12S780 26 960 10v16C780 34 620 18 460 28S160 16 0 28Z" fill="url(#lmAuroraFill)" />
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
            <path d="M6 0.5 7.4 4.6 11.5 6 7.4 7.4 6 11.5 4.6 7.4 0.5 6 4.6 4.6Z" fill="var(--lm-season-fg)" />
          </svg>
        ))}

        <svg className={styles.horizon} viewBox="0 0 960 28" preserveAspectRatio="none">
          <path
            d="M0 28V20c65-9 125-7 190 1 70 8 145-10 230-7 82 3 155 11 240 2 78-8 150-6 225 2 28 3 52 2 75 0v10H0Z"
            fill="var(--lm-season-border)"
            opacity="0.55"
          />
          {/* Minimalist evergreen pine clusters */}
          <g fill="var(--lm-season-1)" opacity="0.45">
            <path d="M74 26l6-12 6 12H74Zm14 0l4.5-9 4.5 9h-9Z" />
            <path d="M312 26l5.5-11 5.5 11h-11Zm12 0l7-14 7 14h-14Z" />
            <path d="M640 26l6-12 6 12h-12Zm14 0l4.5-9 4.5 9h-9Z" />
            <path d="M846 26l5.5-11 5.5 11h-11Z" />
          </g>
        </svg>
      </div>

      {/* Layer 2: Multi-depth falling snowflakes */}
      <div className={stage.ambientLayer}>
        {SNOW_PARTICLES.map((particle, index) => (
          <svg
            key={index}
            className={stage.particle}
            viewBox="0 0 24 24"
            width={particle.size}
            height={particle.size}
            style={
              {
                '--x': particle.x,
                '--fall-duration': particle.duration,
                '--fall-delay': particle.delay,
                '--sway-x': particle.swayX,
                '--sway-end': particle.swayEnd,
                '--p-opacity': particle.opacity,
                '--rest-y': particle.restY,
              } as CSSProperties
            }
          >
            {particle.variant === 'flake' ? (
              <SnowflakeGlyph color={particle.color} />
            ) : (
              <circle cx="12" cy="12" r="5" fill={particle.color} />
            )}
          </svg>
        ))}
      </div>

      {/* Layer 3: Hero flying reindeer + Santa sleigh gliding across the header */}
      <div className={stage.heroLayer}>
        <div
          className={stage.glideCarrier}
          style={
            {
              '--glide-duration': '17s',
              '--glide-delay': '-2.8s',
            } as CSSProperties
          }
        >
          <div className={stage.glideActor}>
            <div className={stage.bobbing} style={{ '--bob-duration': '3.4s' } as CSSProperties}>
              <SantaSleighIllustration />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
