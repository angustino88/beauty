import type { CSSProperties } from 'react';
import type { SeasonSceneProps } from '../../types';
import stage from '../shared/StagePrimitives.module.css';
import styles from './SpringScene.module.css';

interface SakuraParticle {
  x: string;
  size: number;
  duration: string;
  delay: string;
  swayX: string;
  swayEnd: string;
  opacity: number;
  restY: string;
  kind: 'petal' | 'blossom';
  color: string;
}

const PETALS: readonly SakuraParticle[] = [
  { x: '8%', size: 11, duration: '7.8s', delay: '-1.1s', swayX: '22px', swayEnd: '46px', opacity: 0.85, restY: '16px', kind: 'petal', color: '#f9a8d4' },
  { x: '18%', size: 13, duration: '9.2s', delay: '-4.2s', swayX: '18px', swayEnd: '40px', opacity: 0.8, restY: '32px', kind: 'blossom', color: '#f472b6' },
  { x: '31%', size: 10, duration: '7.2s', delay: '-2.4s', swayX: '24px', swayEnd: '52px', opacity: 0.78, restY: '14px', kind: 'petal', color: '#fbcfe8' },
  { x: '44%', size: 12, duration: '8.6s', delay: '-5.6s', swayX: '20px', swayEnd: '42px', opacity: 0.84, restY: '28px', kind: 'petal', color: '#f9a8d4' },
  { x: '57%', size: 13, duration: '9.5s', delay: '-0.8s', swayX: '16px', swayEnd: '38px', opacity: 0.76, restY: '18px', kind: 'blossom', color: '#f472b6' },
  { x: '69%', size: 10, duration: '7.5s', delay: '-3.5s', swayX: '22px', swayEnd: '48px', opacity: 0.8, restY: '34px', kind: 'petal', color: '#fbcfe8' },
  { x: '82%', size: 11, duration: '8.4s', delay: '-6.0s', swayX: '19px', swayEnd: '40px', opacity: 0.78, restY: '16px', kind: 'petal', color: '#f9a8d4' },
  { x: '91%', size: 12, duration: '8.9s', delay: '-2.9s', swayX: '15px', swayEnd: '34px', opacity: 0.72, restY: '26px', kind: 'blossom', color: '#f472b6' },
];

function SakuraGlyph({ kind, color }: { kind: 'petal' | 'blossom'; color: string }) {
  if (kind === 'petal') {
    return (
      <path
        d="M12 3c4 3 6.5 8 4 13.5-1.5 3-3 4.2-4 4.5-1-.3-2.5-1.5-4-4.5C5.5 11 8 6 12 3Zm0 3c-.8 1.5-1 3.5 0 6"
        fill={color}
      />
    );
  }
  return (
    <>
      {[0, 72, 144, 216, 288].map((angle) => (
        <path
          key={angle}
          d="M12 11c-2.5-2.5-3.2-6-1.2-7.8L12 4.8l1.2-1.6c2 1.8 1.3 5.3-1.2 7.8Z"
          fill={color}
          transform={`rotate(${angle} 12 12)`}
        />
      ))}
      <circle cx="12" cy="12" r="1.8" fill="#fef08a" />
    </>
  );
}

/**
 * Editorial pair of Spring Swallows (Chim Én) gliding through cherry blossoms
 * with articulated wingbeats and trailing silk wind ribbons.
 */
function SpringSwallowsIllustration() {
  return (
    <svg
      className={styles.swallowSvg}
      viewBox="0 0 198 52"
      width="164"
      height="43"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lmSwallowWing" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="55%" stopColor="#1e3a5f" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id="lmSpringRibbon" x1="8" y1="26" x2="156" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f472b6" stopOpacity="0" />
          <stop offset="50%" stopColor="#f9a8d4" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#58c796" stopOpacity="0.2" />
        </linearGradient>
      </defs>

      {/* Delicate breeze stream & drifting sakura petals */}
      <path className={stage.flowRibbon} d="M6 31C42 20 82 37 128 24" stroke="url(#lmSpringRibbon)" strokeWidth="1.4" strokeLinecap="round" />
      <path className={styles.petalTrail} d="M26 20c2.2 1.4 3.2 3.8 1.6 6-1.8-.4-3.4-2.2-1.6-6Z" fill="#f9a8d4" />
      <path className={styles.petalTrail} style={{ animationDelay: '-0.8s' }} d="M66 36c2 1.2 2.8 3.2 1.4 5-1.6-.4-2.8-1.8-1.4-5Z" fill="#fbcfe8" />

      {/* Trailing Swallow (smaller, slightly lower) */}
      <g transform="translate(52, 22) scale(0.78)">
        {/* Back wing */}
        <path className={styles.wingUpperB} d="M26 11C19 2 8-2 0 1c7 4 14 9 20 13" fill="#475569" />
        {/* Forked tail */}
        <path d="M10 17L-8 14l14 6-12 6 18-5" fill="url(#lmSwallowWing)" />
        {/* Sleek body & warm cream belly */}
        <path d="M8 16c8-6 20-7 31-2 2.5 1.2 4.5 2.5 6.5 2.6-2 2.4-6 4.4-13 4.8-9 .6-17-.8-24.5-5.4Z" fill="url(#lmSwallowWing)" />
        <path d="M18 19c6 1.8 13.5 1.6 19.5-.8-3.8 2.4-11 3.4-19.5.8Z" fill="#fef3c7" opacity="0.92" />
        {/* Warm rust throat accent & eye */}
        <path d="M36 16c2.5.4 4.2 1.4 5.2 2.4-1.8.8-3.8.8-5.4.2" fill="#fb7185" opacity="0.85" />
        <circle cx="40.2" cy="15.1" r="0.85" fill="#ffffff" />
        {/* Front sweeping wing */}
        <path className={styles.wingLowerB} d="M28 15c-6 7-13 13-22 16 11-1 22-5 30-12" fill="url(#lmSwallowWing)" />
      </g>

      {/* Lead Swallow (hero size, soaring upward-right) */}
      <g transform="translate(122, 8)">
        <path className={styles.wingUpperA} d="M30 13C22 2 10-3 0 0c8 5 16 10.5 23 15.5" fill="#334155" />
        <path d="M12 19.5L-9 16l16 7-14 7 21-6" fill="url(#lmSwallowWing)" />
        <path d="M10 18.5c9-7 23-8.2 35.5-2.4 2.8 1.3 5.2 2.6 7.5 2.8-2.4 2.8-7 5.2-15 5.6-10.5.7-19.5-1-28-6Z" fill="url(#lmSwallowWing)" />
        <path d="M21 22c7 2 15.5 1.8 22.5-1-4.5 2.8-12.5 4-22.5 1Z" fill="#fffbeb" opacity="0.94" />
        <path d="M41.5 18.5c2.8.5 4.8 1.6 6 2.8-2.2 1-4.5 1-6.2.2" fill="#f472b6" opacity="0.9" />
        <circle cx="46.2" cy="17.3" r="0.95" fill="#ffffff" />
        <path className={styles.wingLowerA} d="M32 17.5c-7 8-15 15-26 18.5 13-1.2 26-5.8 35-14" fill="url(#lmSwallowWing)" />
      </g>
    </svg>
  );
}

export default function SpringScene({ paused }: SeasonSceneProps) {
  return (
    <div className={stage.scene} data-paused={paused || undefined} aria-hidden="true">
      {/* Layer 1: Soft sakura wash, framing blossom branches & subtle breeze */}
      <div className={stage.backdropLayer}>
        <div className={styles.springWash} />

        {/* Left corner cherry blossom branch */}
        <svg className={styles.branchLeft} viewBox="0 0 130 44" fill="none">
          <path d="M-4 6c28 2 52 9 78 20m-42-10c14-3 26-8 38-13m-18 14c12 4 22 9 34 11" stroke="#6b4454" strokeWidth="1.8" strokeLinecap="round" opacity="0.72" />
          <g fill="#f9a8d4">
            <circle cx="32" cy="11" r="4" /><circle cx="52" cy="16" r="4.8" /><circle cx="72" cy="24" r="3.6" />
            <circle cx="64" cy="7" r="3.2" /><circle cx="84" cy="28" r="3" />
          </g>
          <g fill="#fbcfe8" opacity="0.9">
            <circle cx="32" cy="11" r="1.8" /><circle cx="52" cy="16" r="2.2" /><circle cx="72" cy="24" r="1.5" />
          </g>
        </svg>

        {/* Right corner cherry blossom branch */}
        <svg className={styles.branchRight} viewBox="0 0 120 40" fill="none">
          <path d="M124 4c-24 4-46 11-70 21m38-11c-12-3-22-7-32-11" stroke="#6b4454" strokeWidth="1.7" strokeLinecap="round" opacity="0.68" />
          <g fill="#f9a8d4">
            <circle cx="94" cy="10" r="4.2" /><circle cx="74" cy="16" r="4.6" /><circle cx="56" cy="24" r="3.4" />
            <circle cx="66" cy="6" r="3" />
          </g>
          <g fill="#fde68a" opacity="0.85">
            <circle cx="94" cy="10" r="1.2" /><circle cx="74" cy="16" r="1.3" /><circle cx="56" cy="24" r="1" />
          </g>
        </svg>

        <svg className={styles.breezeSvg} viewBox="0 0 960 56" preserveAspectRatio="none">
          <path className={stage.flowRibbon} d="M40 36C210 18 360 48 540 28S790 42 930 22" stroke="var(--lm-season-1)" strokeWidth="1.1" fill="none" />
        </svg>
      </div>

      {/* Layer 2: 3D-tumbling sakura petals & blossoms */}
      <div className={stage.ambientLayer}>
        {PETALS.map((petal, index) => (
          <svg
            key={index}
            className={stage.flutterParticle}
            viewBox="0 0 24 24"
            width={petal.size}
            height={petal.size}
            style={
              {
                '--x': petal.x,
                '--fall-duration': petal.duration,
                '--fall-delay': petal.delay,
                '--sway-x': petal.swayX,
                '--sway-end': petal.swayEnd,
                '--p-opacity': petal.opacity,
                '--rest-y': petal.restY,
              } as CSSProperties
            }
          >
            <SakuraGlyph kind={petal.kind} color={petal.color} />
          </svg>
        ))}
      </div>

      {/* Layer 3: Hero Spring Swallows gliding in tandem */}
      <div className={stage.heroLayer}>
        <div
          className={stage.glideCarrier}
          style={
            {
              '--glide-duration': '15.5s',
              '--glide-delay': '-2.8s',
            } as CSSProperties
          }
        >
          <div className={stage.glideActor}>
            <div className={stage.bobbing} style={{ '--bob-duration': '3.0s' } as CSSProperties}>
              <SpringSwallowsIllustration />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
