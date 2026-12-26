import React from 'react';
import type { SeasonId } from '@/shared/season';
import type { MangoPose } from '../mangoMoment';
import styles from './MangoCharacter.module.css';

/*
 * The logo's mango with a face: same outline, flat two-tone body and leaf. The colours are the artwork's own and stay
 * the same in both themes, like the logo's. Keep it simple: it is shown at about 60px, so one idea per pose and
 * one item per season is what still reads.
 */
const INK = '#31352e';
const LIGHT = '#f8be35';
const DEEP = '#fba313';

const outline = { stroke: INK, strokeWidth: 2.4, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/** An arm is a short rounded stroke with the outline showing around it. */
function Arm({ d, className }: { d: string; className?: string }) {
  return (
    <g className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={INK} strokeWidth="8.6" />
      <path d={d} stroke={DEEP} strokeWidth="4" />
    </g>
  );
}

function Leaf() {
  return (
    <g>
      <path d="M38 17c0-4 1-7 3-10" fill="none" {...outline} strokeWidth="3.4" />
      <path d="M40 14c4-7 15-9 23-1-6 8-17 9-23 1Z" fill="#5fac2e" {...outline} />
      <path d="M44 13.6c4-1.2 9-1.4 14-.6" fill="none" stroke="#417f1f" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  );
}

function Blossom({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse key={angle} cx="0" cy="-4.6" rx="3.3" ry="4.2" fill="#ffb3cd" stroke={INK} strokeWidth="1.5" transform={`rotate(${angle})`} />
      ))}
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse key={angle} cx="0" cy="-3.8" rx="2.4" ry="3.6" fill="#ffb3cd" transform={`rotate(${angle})`} />
      ))}
      <circle r="2.1" fill="#ffd35a" />
    </g>
  );
}

/** One item per header season, worn on top of the head. */
const SEASON_ITEMS: Readonly<Record<SeasonId, React.ReactNode>> = {
  spring: (
    <>
      <Leaf />
      <Blossom x={31} y={17} size={1.1} />
    </>
  ),
  summer: (
    <>
      <path d="M25 20C24 1 52 1 51 20Z" fill="#ffe08a" {...outline} />
      <path d="M26.3 13.5h23.4l.8 4H25.5z" fill="#ff6b5e" />
      <ellipse cx="38" cy="20.5" rx="25" ry="4.4" fill="#ffe08a" {...outline} />
    </>
  ),
  // The maple leaf of the autumn header, in place of the mango's own.
  autumn: (
    <g transform="rotate(9 38 17)">
      <path d="M38 18V9" fill="none" {...outline} strokeWidth="3.4" />
      <path
        d="M38 13.5 29 16l1.5-4L23 8.5l3.5-1.5L25 2l5.5 1.5L32 1l3 4-1-6.5 2.5 1L38-5l1.5 4.5 2.5-1L41 5l3-4 1.5 2.5L51 2l-1.5 5L53 8.5 45.5 12l1.5 4Z"
        fill="#e5402c"
        {...outline}
        strokeWidth="2"
      />
      <path d="M38 11.5V1M38 10l-7-3M38 10l7-3" fill="none" stroke="#ffb08a" strokeWidth="1.3" strokeLinecap="round" />
    </g>
  ),
  winter: (
    <>
      <path d="M23 20C22 3 54 3 53 20Z" fill="#5cb3f2" {...outline} />
      <path d="M32 9.5v7M38 8.5v8M44 9.5v7" stroke="#3587cc" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="20" y="16" width="36" height="7.5" rx="3.7" fill="#fff" {...outline} />
      <circle cx="38" cy="5.5" r="4" fill="#fff" {...outline} />
    </>
  ),
  'new-year': (
    <>
      <path d="M26 21 40-2l12 21c-7 4-18 5-26 2Z" fill="#3b5bb0" {...outline} />
      <path d="M31.5 14.5c5 1.5 11 1 16-1M36 7c3 .9 6 .6 8.5-.4" fill="none" stroke="#ffd35a" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="40" cy="-1" r="3.6" fill="#ffd35a" {...outline} strokeWidth="2" />
    </>
  ),
  // A khăn đóng, worn with an áo dài.
  tet: (
    <>
      <path d="M20 23C18 12 25 7.5 38 7.5S58 12 56 23c-9-5-27-5-36 0Z" fill="#d9383e" {...outline} />
      <ellipse cx="38" cy="9.5" rx="12" ry="2.7" fill="#a3232b" />
      <path d="M21.5 18.5c9-5 24-5 33 0" fill="none" stroke="#ffd35a" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="38" cy="15" r="2.7" fill="#ffd35a" stroke={INK} strokeWidth="1.3" />
    </>
  ),
  // The Jade Rabbit's ears.
  'mid-autumn': (
    <>
      <g transform="rotate(-14 29 18)">
        <ellipse cx="29" cy="11" rx="5" ry="9.5" fill="#fff" {...outline} />
        <ellipse cx="29" cy="12" rx="1.9" ry="5.5" fill="#ffb3c7" />
      </g>
      <g transform="rotate(14 47 18)">
        <ellipse cx="47" cy="11" rx="5" ry="9.5" fill="#fff" {...outline} />
        <ellipse cx="47" cy="12" rx="1.9" ry="5.5" fill="#ffb3c7" />
      </g>
    </>
  ),
  halloween: (
    <>
      <path d="M25 20c5-6 7-17 19-22-1 6 4 14 7 22Z" fill="#7a5fb0" {...outline} />
      <path d="M31 13c5 1.2 10 1.2 15 0l2 4.2H28Z" fill="#f58235" />
      <ellipse cx="38" cy="20.5" rx="25" ry="4.2" fill="#7a5fb0" {...outline} />
    </>
  ),
  christmas: (
    <>
      <path d="M22 20C23 8 34 3 45 5c9 1.6 14 7 16 14l-9 1Z" fill="#e2474d" {...outline} />
      <rect x="19" y="16" width="36" height="7.5" rx="3.7" fill="#fff" {...outline} />
      <circle cx="61" cy="20" r="4.2" fill="#fff" {...outline} />
    </>
  ),
};

const EYES = {
  open: (
    <g className={styles.eyes}>
      {[29, 46].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="37" rx="3.3" ry="4.2" fill={INK} />
          <circle cx={x + 1.2} cy="35.3" r="1.3" fill="#fff" />
        </g>
      ))}
    </g>
  ),
  happy: <path d="M25 38.5q4-5.5 8 0M42 38.5q4-5.5 8 0" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />,
  asleep: <path d="M25 37q4 4 8 0M42 37q4 4 8 0" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />,
} as const;

const MOUTHS = {
  smile: <path d="M33 45q4.5 4.5 9 0" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />,
  laugh: <path d="M32 44h11c0 8-11 8-11 0Z" fill="#b5383d" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />,
  small: <ellipse cx="37.5" cy="46.5" rx="2" ry="2.3" fill={INK} />,
  worried: <path d="M33 48q4.5-4.5 9 0" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />,
} as const;

const FACES: Readonly<Record<MangoPose, { eyes: keyof typeof EYES; mouth: keyof typeof MOUTHS }>> = {
  knock: { eyes: 'open', mouth: 'small' },
  wave: { eyes: 'open', mouth: 'laugh' },
  listen: { eyes: 'open', mouth: 'smile' },
  work: { eyes: 'open', mouth: 'smile' },
  cheer: { eyes: 'happy', mouth: 'laugh' },
  sleep: { eyes: 'asleep', mouth: 'small' },
  wake: { eyes: 'open', mouth: 'smile' },
  unplugged: { eyes: 'open', mouth: 'worried' },
};

interface MangoCharacterProps {
  pose: MangoPose;
  season: SeasonId | null;
  /** Width and height in CSS pixels. The picture is square, with room above the head for the season's hat. */
  size: number;
  className?: string;
}

/** Mango in the logo's style, for the chat assistant. Decorative: the words around it say the same. */
export const MangoCharacter: React.FC<MangoCharacterProps> = ({ pose, season, size, className }) => {
  const { eyes, mouth } = FACES[pose];
  return (
    <svg
      className={[styles.character, className].filter(Boolean).join(' ')}
      data-pose={pose}
      data-season={season ?? undefined}
      viewBox="0 -8 80 80"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <g className={styles.body}>
        {pose === 'cheer' && <Arm className={styles.armLeft} d="M17 44 8 34" />}
        <path d="M38 17c14 0 23 9 23 24 0 17-12 28-28 28-9 0-17-2.5-21-6-3-2.6-1.5-5.5 1-9 3-4 3.2-8 3.7-15C17.6 26 25 17 38 17Z" fill={DEEP} />
        <path d="M38 17c9 3 13 11 12 21-1.4 15-12 27-29 29-4-1-7-2.3-9-4-3-2.6-1.5-5.5 1-9 3-4 3.2-8 3.7-15C17.6 26 25 17 38 17Z" fill={LIGHT} />
        <path d="M38 17c14 0 23 9 23 24 0 17-12 28-28 28-9 0-17-2.5-21-6-3-2.6-1.5-5.5 1-9 3-4 3.2-8 3.7-15C17.6 26 25 17 38 17Z" fill="none" {...outline} strokeWidth="2.8" />
        <ellipse cx="23.5" cy="44.5" rx="3.4" ry="2.3" fill="#f2743c" opacity="0.55" />
        <ellipse cx="51.5" cy="44.5" rx="3.4" ry="2.3" fill="#f2743c" opacity="0.75" />

        {pose === 'work' && (
          <g>
            <path d="M17.5 35h41.5" stroke="#6d3fd6" strokeWidth="4" />
            {[29, 46].map((x) => <circle key={x} cx={x} cy="37" r="7.6" fill="#d3f5fd" stroke="#6d3fd6" strokeWidth="2.8" />)}
          </g>
        )}
        {EYES[eyes]}
        {MOUTHS[mouth]}
        {season ? SEASON_ITEMS[season] : <Leaf />}

        {(pose === 'wave' || pose === 'cheer') && <Arm className={styles.armRight} d="M59 45 69 34" />}
        {pose === 'knock' && <Arm className={styles.armRight} d="M59 47 69 43" />}
        {pose === 'unplugged' && (
          <g>
            <path d="M66 52c5 5 3 11-3 15" fill="none" stroke="#7a5fd0" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M68 40v-5M72 40v-5" stroke="#8a90a2" strokeWidth="2.2" strokeLinecap="round" />
            <rect x="65" y="39" width="10" height="8" rx="2" fill="#a7adbd" {...outline} strokeWidth="2" />
            <Arm d="M58 50 68 49" />
          </g>
        )}
      </g>
      {pose === 'sleep' && (
        <g className={styles.snore} fill="none" stroke="var(--lm-primary-fg)" strokeLinecap="round" strokeLinejoin="round">
          <path d="M61 27h5l-5 6h5" strokeWidth="2.2" />
          <path d="M67 14h6.5l-6.5 8h6.5" strokeWidth="2.4" />
        </g>
      )}
    </svg>
  );
};
