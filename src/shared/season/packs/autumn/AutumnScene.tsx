import type { CSSProperties } from 'react';
import type { SeasonSceneProps } from '../../types';
import stage from '../shared/StagePrimitives.module.css';
import styles from './AutumnScene.module.css';

interface LeafParticle {
  x: string;
  size: number;
  duration: string;
  delay: string;
  swayX: string;
  swayEnd: string;
  opacity: number;
  restY: string;
  kind: 'maple' | 'ginkgo';
  color: string;
}

const LEAVES: readonly LeafParticle[] = [
  { x: '7%', size: 14, duration: '8.2s', delay: '-1.3s', swayX: '24px', swayEnd: '50px', opacity: 0.88, restY: '16px', kind: 'maple', color: '#e65c2e' },
  { x: '19%', size: 12, duration: '7.5s', delay: '-4.4s', swayX: '20px', swayEnd: '42px', opacity: 0.82, restY: '32px', kind: 'ginkgo', color: '#eab349' },
  { x: '32%', size: 13, duration: '9.0s', delay: '-2.1s', swayX: '26px', swayEnd: '54px', opacity: 0.85, restY: '14px', kind: 'maple', color: '#dc2626' },
  { x: '46%', size: 11, duration: '7.8s', delay: '-5.7s', swayX: '18px', swayEnd: '38px', opacity: 0.78, restY: '34px', kind: 'ginkgo', color: '#f59e0b' },
  { x: '59%', size: 14, duration: '8.8s', delay: '-0.9s', swayX: '22px', swayEnd: '48px', opacity: 0.84, restY: '20px', kind: 'maple', color: '#ea580c' },
  { x: '73%', size: 12, duration: '7.6s', delay: '-3.6s', swayX: '20px', swayEnd: '44px', opacity: 0.8, restY: '30px', kind: 'ginkgo', color: '#eab349' },
  { x: '86%', size: 13, duration: '9.1s', delay: '-6.2s', swayX: '18px', swayEnd: '36px', opacity: 0.78, restY: '16px', kind: 'maple', color: '#dc2626' },
];

function LeafGlyph({ kind, color }: { kind: 'maple' | 'ginkgo'; color: string }) {
  if (kind === 'ginkgo') {
    return (
      <g>
        <path d="M12 20v-4c-4.5-.5-8-4-7.5-9.5C7 8 9.8 9.2 12 7c2.2 2.2 5 1 7.5-.5C20 12 16.5 15.5 12 16v4Z" fill={color} />
        <path d="M12 16V9" stroke="#fef3c7" strokeWidth="0.9" opacity="0.55" />
      </g>
    );
  }
  return (
    <g>
      <path
        d="M12 2.5l1.6 4.4 4.2-1.4-1.8 4.2 4.5 1.5-4.3 2.5 1.4 3.5-4.6-1.4-.4 4.7h-1.2l-.4-4.7-4.6 1.4 1.4-3.5-4.3-2.5 4.5-1.5-1.8-4.2 4.2 1.4Z"
        fill={color}
      />
      <path d="M12 6v10" stroke="#fef3c7" strokeWidth="0.8" opacity="0.45" />
    </g>
  );
}

/**
 * Editorial Golden Autumn motif: a sleek bounding Red Fox (Cáo Đỏ) leaping
 * gracefully through swirling copper wind currents and maple/ginkgo leaves.
 */
function AutumnRedFoxIllustration() {
  return (
    <svg
      className={styles.foxSvg}
      viewBox="0 0 204 52"
      width="172"
      height="44"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lmAutumnWind" x1="4" y1="26" x2="100" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#eab349" stopOpacity="0" />
          <stop offset="55%" stopColor="#e67640" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#eab349" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="lmFoxCoat" x1="60" y1="12" x2="174" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fb923c" />
          <stop offset="55%" stopColor="#ea580c" />
          <stop offset="100%" stopColor="#c2410c" />
        </linearGradient>
      </defs>

      {/* Copper breeze ribbon & swirling slipstream leaves */}
      <path className={stage.flowRibbon} d="M4 32C28 21 52 38 82 28" stroke="url(#lmAutumnWind)" strokeWidth="1.5" strokeLinecap="round" />
      <g className={styles.slipLeaf}>
        <path d="M22 18l1 2.6 2.6-.8-1.1 2.4 2.6.9-2.5 1.4.8 2-2.7-.8-.3 2.5h-.8l-.3-2.5-2.7.8.8-2-2.5-1.4 2.6-.9-1.1-2.4 2.6.8Z" fill="#dc2626" />
      </g>
      <g className={styles.slipLeaf} style={{ animationDelay: '-1.1s' }}>
        <path d="M46 37c-2.6-.3-4.6-2.4-4.2-5.4 1.4.9 3 1.5 4.2.3 1.2 1.2 2.8.6 4.2-.3.4 3-1.6 5.1-4.2 5.4Z" fill="#d99923" />
      </g>

      {/* Bounding Red Fox */}
      <g className={styles.foxBound}>
        {/* Plush bushy fox tail with iconic cream-white tip */}
        <g className={styles.foxTail}>
          <path
            d="M96 27c-12-5-27-4-39 3 8 6 22 6 37 1l2-4Z"
            fill="url(#lmFoxCoat)"
            stroke="#7c2d12"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <path
            d="M71.5 25.1c-5.5 1-10.5 2.7-14.5 4.9 4.5 3.4 9.5 4.5 15.2 3.8-2.4-2.6-2.8-5.6-.7-8.7Z"
            fill="#fffbeb"
            stroke="#b45309"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
        </g>

        {/* Swept-back hind legs with dark espresso fox paws */}
        <g className={styles.foxHindLegs}>
          <path
            d="M93 27.5c-6.5 4.5-12.5 8.5-18.5 11.5l5 1.8c6.8-2.6 13.5-7 19-11.2"
            fill="url(#lmFoxCoat)"
            stroke="#7c2d12"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />
          <path d="M74.5 39l6.8-3.4 2.2 2.4-4 2.8-5-1.8Z" fill="#292524" />
        </g>

        {/* Sleek arched fox torso & white chest ruff */}
        <path
          d="M93 26.8c9-8.5 26-9.8 44-6.8 6.8 1.1 12.5 3.2 15.5 6.2-5.8 5-16.5 6.8-30 5.6-12.5-1-22.5-.5-29.5-5Z"
          fill="url(#lmFoxCoat)"
          stroke="#7c2d12"
          strokeWidth="0.95"
          strokeLinejoin="round"
        />
        <path d="M130 29.8c9 .6 17.5-1.4 22.8-4.5-2.6-2.5-7-3.4-11-2.6 1 3.5-4.8 6-11.8 7.1Z" fill="#fffbeb" />
        <path d="M104 22.5c8-3.5 18-3.8 28-2" stroke="#fed7aa" strokeWidth="0.95" strokeLinecap="round" opacity="0.65" />

        {/* Outstretched front legs leaping forward with dark fox socks */}
        <g className={styles.foxFrontLegs}>
          <path
            d="M141 26.5c8 3 15 6.8 21.5 11l-4.8 2c-6.8-3.5-13.5-7-20.2-9.8"
            fill="url(#lmFoxCoat)"
            stroke="#7c2d12"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />
          <path d="M153.5 32.2l9 5.3-4.8 2-6.8-4.2 2.6-3.1Z" fill="#292524" />
          <path
            d="M145 25c8 1.8 16 3.8 23 6.2l-3.4 2.5c-7.5-2.4-14.5-4.4-21.6-6"
            fill="url(#lmFoxCoat)"
            stroke="#7c2d12"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />
          <path d="M159.5 28.5l8.5 2.7-3.4 2.5-7.4-2.4 2.3-2.8Z" fill="#292524" />
        </g>

        {/* Sculpted Fox Head with pointed dark-tipped ears & cream cheeks */}
        <g className={styles.foxHead}>
          {/* Back pointed ear */}
          <path d="M147.5 18.2l3.4-8.4 4.8 7" fill="#c2410c" stroke="#7c2d12" strokeWidth="0.8" strokeLinejoin="round" />
          <path d="M149.4 13.5l1.5-3.7 2.2 3.2-3.7.5Z" fill="#292524" />
          {/* Front pointed ear */}
          <path d="M151.8 17.6l5.4-8.6 3.8 8.2" fill="#ea580c" stroke="#7c2d12" strokeWidth="0.85" strokeLinejoin="round" />
          <path d="M154.5 16.5l2.5-4.2 1.8 4" fill="#fef3c7" opacity="0.85" />
          <path d="M155.3 12l1.9-3 1.5 3.2-3.4-.2Z" fill="#292524" />
          {/* Wedge-shaped fox head & tapered snout */}
          <path
            d="M147.5 19.2c4-4.2 12-4.6 19.2-1.8l8.8 3c-4.5 2.6-12.5 3.6-20.5 3.2-5-.3-8-1.8-7.5-4.4Z"
            fill="url(#lmFoxCoat)"
            stroke="#7c2d12"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          {/* White fox cheek fur */}
          <path d="M152.5 21.6c5-1.2 12.8-1 19.8-.2-4 2.8-12.8 3.6-19.8 2.1v-1.9Z" fill="#fffbeb" />
          {/* Alert eye & crisp charcoal nose */}
          <circle cx="163.2" cy="18.8" r="1.1" fill="#1c1917" />
          <circle cx="163.6" cy="18.4" r="0.32" fill="#ffffff" />
          <circle cx="175.6" cy="20.4" r="1.35" fill="#1c1917" />
        </g>
      </g>
    </svg>
  );
}

export default function AutumnScene({ paused }: SeasonSceneProps) {
  return (
    <div className={stage.scene} data-paused={paused || undefined} aria-hidden="true">
      {/* Layer 1: Warm golden-hour wash, flowing breeze curves & rolling autumn hills */}
      <div className={stage.backdropLayer}>
        <div className={styles.autumnWash} />

        <svg className={styles.windSvg} viewBox="0 0 960 56" preserveAspectRatio="none">
          <path className={stage.flowRibbon} d="M20 22C180 42 340 12 520 30S780 14 940 32" stroke="var(--lm-season-2)" strokeWidth="1.2" fill="none" />
          <path className={stage.flowRibbon} style={{ '--ribbon-duration': '4.4s' } as CSSProperties} d="M60 40C240 24 410 46 610 26S820 40 930 24" stroke="var(--lm-season-1)" strokeWidth="0.9" fill="none" opacity="0.65" />
        </svg>

        <svg className={styles.hills} viewBox="0 0 960 22" preserveAspectRatio="none">
          <path
            d="M0 22v-7c75-8 155-7 235 0 85 7 165-9 250-5 85 4 170 9 255 0 75-8 145-5 220 2v10H0Z"
            fill="var(--lm-season-border)"
          />
        </svg>
      </div>

      {/* Layer 2: 3D-tumbling Maple & Ginkgo leaves */}
      <div className={stage.ambientLayer}>
        {LEAVES.map((leaf, index) => (
          <svg
            key={index}
            className={stage.flutterParticle}
            viewBox="0 0 24 24"
            width={leaf.size}
            height={leaf.size}
            style={
              {
                '--x': leaf.x,
                '--fall-duration': leaf.duration,
                '--fall-delay': leaf.delay,
                '--sway-x': leaf.swayX,
                '--sway-end': leaf.swayEnd,
                '--p-opacity': leaf.opacity,
                '--rest-y': leaf.restY,
              } as CSSProperties
            }
          >
            <LeafGlyph kind={leaf.kind} color={leaf.color} />
          </svg>
        ))}
      </div>

      {/* Layer 3: Hero Bounding Red Fox leaping across autumn leaves */}
      <div className={stage.heroLayer}>
        <div
          className={stage.glideCarrier}
          style={
            {
              '--glide-duration': '16s',
              '--glide-delay': '-3.1s',
            } as CSSProperties
          }
        >
          <div className={stage.glideActor}>
            <div className={stage.bobbing} style={{ '--bob-duration': '3.0s' } as CSSProperties}>
              <AutumnRedFoxIllustration />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
