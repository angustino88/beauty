import type { CSSProperties } from 'react';
import type { SeasonSceneProps } from '../../types';
import stage from '../shared/StagePrimitives.module.css';
import styles from './MidAutumnScene.module.css';

const SKY_LANTERNS = [
  { x: '22%', size: 15, duration: '9.8s', delay: '-1.8s', swayX: '7px', swayEnd: '-4px', opacity: 0.88, restY: '18px' },
  { x: '44%', size: 12, duration: '11.2s', delay: '-5.6s', swayX: '-8px', swayEnd: '6px', opacity: 0.78, restY: '28px' },
  { x: '66%', size: 14, duration: '10.4s', delay: '-3.1s', swayX: '9px', swayEnd: '-5px', opacity: 0.84, restY: '14px' },
  { x: '84%', size: 11, duration: '9.2s', delay: '-6.8s', swayX: '-6px', swayEnd: '5px', opacity: 0.76, restY: '26px' },
] as const;

const STARS = [
  { x: '31%', y: '18%', size: 7, duration: '3.0s', delay: '-0.5s' },
  { x: '54%', y: '15%', size: 6, duration: '3.6s', delay: '-1.7s' },
  { x: '75%', y: '20%', size: 7, duration: '2.9s', delay: '-2.3s' },
  { x: '91%', y: '16%', size: 6, duration: '3.4s', delay: '-1.1s' },
] as const;

function SkyLanternGlyph() {
  return (
    <g>
      <path d="M7 5c0-2 2.2-3 5-3s5 1 5 3l-1.4 13c-.3 1.2-1.7 2-3.6 2s-3.3-.8-3.6-2L7 5Z" fill="#ea580c" />
      <ellipse cx="12" cy="13.5" rx="2.7" ry="3.4" fill="#fef3c7" opacity="0.94" />
      <path d="M9 19h6" stroke="#9a3412" strokeWidth="1.2" strokeLinecap="round" />
    </g>
  );
}

/**
 * Editorial Mid-Autumn motif: a sculpted Golden Jade Rabbit (Thỏ Ngọc) leaping
 * gracefully over moonlit clouds alongside an ornate Vietnamese Star Lantern (Đèn Ông Sao).
 * Uses theme-aware contrast tokens so both light and dark headers remain razor-sharp.
 */
function JadeRabbitAndLantern() {
  return (
    <svg
      className={styles.paradeSvg}
      viewBox="0 0 186 52"
      width="156"
      height="44"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lmJadeRabbit" x1="48" y1="10" x2="118" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--ma-rabbit-top)" />
          <stop offset="55%" stopColor="var(--ma-rabbit-mid)" />
          <stop offset="100%" stopColor="var(--ma-rabbit-bot)" />
        </linearGradient>
        <radialGradient id="lmStarHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.65" />
          <stop offset="55%" stopColor="#ea580c" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="lmStarFill" x1="142" y1="10" x2="164" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="52%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#dc2626" />
        </linearGradient>
      </defs>

      {/* Moonlit golden stardust trail */}
      <g>
        <path className={styles.amberSpark} d="M12 24l1.3 2.5 2.5 1.3-2.5 1.3-1.3 2.5-1.3-2.5-2.5-1.3 2.5-1.3Z" fill="var(--ma-spark)" />
        <circle className={styles.amberSparkDelay} cx="26" cy="18" r="1.4" fill="#ea580c" />
        <circle className={styles.amberSpark} cx="31" cy="35" r="1.2" fill="var(--ma-spark)" />
        <path className={stage.flowRibbon} d="M10 31c12-4 22 4 36-3" stroke="var(--ma-ribbon)" strokeWidth="1.45" strokeLinecap="round" opacity="0.82" />
      </g>

      {/* Stylized cloud ribbon under the leaping rabbit */}
      <path
        d="M52 40c2.5-4 8-5 13-3 4-3.5 11-3.5 15 0 4-1.5 9 0 11 3H52Z"
        fill="var(--ma-cloud)"
      />

      {/* Graceful Leaping Jade Rabbit (Thỏ Ngọc) with crisp contrast contour */}
      <g className={styles.rabbitLeap}>
        {/* Fluffy round tail */}
        <circle cx="51.5" cy="27.5" r="3.4" fill="var(--ma-rabbit-top)" stroke="var(--ma-rabbit-stroke)" strokeWidth="0.9" />
        {/* Swept-back hind legs in mid-leap */}
        <path
          d="M58 29c-5.5 2.8-10 6.2-13.5 8.8 4.8.6 9.5-1.4 14.5-4.4 2.2-1.3 4.5-1.8 6.8-1.4"
          fill="url(#lmJadeRabbit)"
          stroke="var(--ma-rabbit-stroke)"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        {/* Sleek arched rabbit torso & haunch */}
        <path
          d="M54 27.5c4-8.5 14-12.5 24-11 7.5 1.1 13.5 4.2 18 8.2-3.5 4.8-10.5 7.5-18.5 7.2-8.2-.3-16.5-1.5-23.5-4.4Z"
          fill="url(#lmJadeRabbit)"
          stroke="var(--ma-rabbit-stroke)"
          strokeWidth="0.95"
          strokeLinejoin="round"
        />
        {/* Outstretched graceful front paws */}
        <path
          d="M91 23.5c5.8 2 10.6 5.2 14.2 8.2-3.8.5-7.6-.8-11.8-3.2l-4-2.2"
          fill="url(#lmJadeRabbit)"
          stroke="var(--ma-rabbit-stroke)"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        {/* Swept-back long ears */}
        <g className={styles.rabbitEars}>
          <path d="M90.5 16.5c-4.8-5.5-11.8-8.8-17.8-9 3.6 3.5 8.4 7.5 13.8 10.2" fill="var(--ma-rabbit-ear-back)" stroke="var(--ma-rabbit-stroke)" strokeWidth="0.85" strokeLinejoin="round" />
          <path d="M92.5 15.8c-3.8-5.8-9.2-9.6-14.6-10.4 2.8 4 6.5 8.2 11.2 11.4" fill="var(--ma-rabbit-ear-front)" stroke="var(--ma-rabbit-stroke)" strokeWidth="0.85" strokeLinejoin="round" />
        </g>
        {/* Sculpted rabbit head facing right */}
        <ellipse cx="97.5" cy="18.2" rx="6.4" ry="4.6" fill="var(--ma-rabbit-top)" stroke="var(--ma-rabbit-stroke)" strokeWidth="0.95" transform="rotate(-12 97.5 18.2)" />
        <circle cx="99.6" cy="17.2" r="1.05" fill="var(--ma-rabbit-eye)" />
        <circle cx="103.6" cy="17.5" r="0.85" fill="#ea580c" />
        {/* Delicate highlight curve along back */}
        <path d="M60 22c6-4.5 14-5.5 22-3.5" stroke="#ffffff" strokeWidth="1" strokeLinecap="round" opacity="0.55" />
      </g>

      {/* Ornate Vietnamese 5-Point Star Lantern (Đèn Ông Sao) */}
      <g className={styles.starLantern}>
        <circle className={styles.starHalo} cx="152" cy="24" r="16.5" fill="url(#lmStarHalo)" />
        {/* Outer bamboo ring & decorative corner beads */}
        <circle cx="152" cy="24" r="13.2" stroke="var(--ma-star-ring)" strokeWidth="1.45" opacity="0.92" />
        <circle cx="152" cy="10.8" r="1.35" fill="#dc2626" />
        <circle cx="164.6" cy="19.9" r="1.35" fill="#dc2626" />
        <circle cx="159.8" cy="34.6" r="1.35" fill="#dc2626" />
        <circle cx="144.2" cy="34.6" r="1.35" fill="#dc2626" />
        <circle cx="139.4" cy="19.9" r="1.35" fill="#dc2626" />
        {/* Glowing 5-point star */}
        <path
          d="M152 11.4l3.1 7.4 8 .7-6 5.2 1.8 7.9-6.9-4.1-6.9 4.1 1.8-7.9-6-5.2 8-.7Z"
          fill="url(#lmStarFill)"
          stroke="#b45309"
          strokeWidth="0.85"
          strokeLinejoin="round"
        />
        {/* Inner candle glow */}
        <circle cx="152" cy="23.5" r="2.8" fill="#fffbeb" opacity="0.92" />
        {/* Golden hanging tassel below ring */}
        <path d="M152 37.2v6.8M150.5 39l-.8 4.2M153.5 39l.8 4.2" stroke="#d97706" strokeWidth="1.2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export default function MidAutumnScene({ paused }: SeasonSceneProps) {
  return (
    <div className={`${stage.scene} ${styles.themeVars}`} data-paused={paused || undefined} aria-hidden="true">
      {/* Layer 1: Harvest full moon, drifting night cloud, and twinkling stars */}
      <div className={stage.backdropLayer}>
        <div className={styles.moonGlow} />

        <svg className={styles.fullMoon} viewBox="0 0 44 44" fill="none">
          <circle className={styles.moonHalo} cx="22" cy="22" r="19" fill="var(--lm-season-2)" opacity="0.3" />
          <circle cx="22" cy="22" r="11.5" fill="var(--lm-season-2)" />
          <circle cx="18.5" cy="18.5" r="2.4" fill="var(--lm-surface)" opacity="0.28" />
          <circle cx="26" cy="24.5" r="1.7" fill="var(--lm-surface)" opacity="0.25" />
          <circle cx="23.5" cy="16.5" r="1.1" fill="var(--lm-surface)" opacity="0.22" />
        </svg>

        <svg className={styles.cloudWisp} viewBox="0 0 68 18" width="58" height="16" fill="none">
          <path d="M8 14h50a5 5 0 0 0 .5-9.9A8 8 0 0 0 43 3a7 7 0 0 0-12 2.5A6 6 0 0 0 18 6a4.5 4.5 0 0 0-10 8Z" fill="var(--lm-season-border)" />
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
            <path d="M6 0.8 7.3 4.7 11.2 6 7.3 7.3 6 11.2 4.7 7.3 0.8 6 4.7 4.7Z" fill="var(--lm-season-1)" />
          </svg>
        ))}
      </div>

      {/* Layer 2: Floating sky lanterns gently rising */}
      <div className={stage.ambientLayer}>
        {SKY_LANTERNS.map((lantern, index) => (
          <svg
            key={index}
            className={stage.riser}
            viewBox="0 0 24 24"
            width={lantern.size}
            height={lantern.size}
            style={
              {
                '--x': lantern.x,
                '--rise-duration': lantern.duration,
                '--rise-delay': lantern.delay,
                '--sway-x': lantern.swayX,
                '--sway-end': lantern.swayEnd,
                '--p-opacity': lantern.opacity,
                '--rest-y': lantern.restY,
              } as CSSProperties
            }
          >
            <SkyLanternGlyph />
          </svg>
        ))}
      </div>

      {/* Layer 3: Hero Jade Rabbit & Star Lantern gliding across the moonlit sky */}
      <div className={stage.heroLayer}>
        <div
          className={stage.glideCarrier}
          style={
            {
              '--glide-duration': '18.5s',
              '--glide-delay': '-3s',
            } as CSSProperties
          }
        >
          <div className={stage.glideActor}>
            <div className={stage.bobbing} style={{ '--bob-duration': '3.5s' } as CSSProperties}>
              <JadeRabbitAndLantern />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
