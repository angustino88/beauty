/** A numbered fob and its key, shown alongside the selected slot. */
export function KeyArt({ number }: { number: number }) {
  return (
    <svg
      width="186"
      height="134"
      viewBox="-16 0 202 134"
      aria-hidden="true"
      className="key-art"
    >
      <defs>
        <linearGradient id="steel" x2=".3" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".48" stopColor="#dce3f6" />
          <stop offset=".7" stopColor="#a4b0cf" />
          <stop offset="1" stopColor="#eef3ff" />
        </linearGradient>
        <linearGradient id="fob" x2="1" y2="1">
          <stop stopColor="#a58cff" />
          <stop offset="1" stopColor="#5330da" />
        </linearGradient>
      </defs>
      <g transform="rotate(29 102 55)">
        <path
          d="M106 24a21 21 0 1 0 0 36h57l10-10-8-8h-9l-4 5-6-5-6 6-7-6h-17a21 21 0 0 0-10-18Z"
          fill="url(#steel)"
          stroke="#8b97ba"
          strokeWidth="2"
        />
        <circle
          cx="88"
          cy="42"
          r="6"
          fill="#8073b7"
          stroke="white"
          strokeWidth="2"
        />
        <path
          d="M119 55h41"
          stroke="#8696ba"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      <g transform="translate(64 36) rotate(34)">
        <rect x="-30" y="3" width="60" height="88" rx="19" fill="#4328ba" />
        <rect
          x="-30"
          width="60"
          height="88"
          rx="19"
          fill="url(#fob)"
          stroke="#d3caff"
          strokeWidth="1.5"
        />
        <circle cy="13" r="6" fill="#4328ba" stroke="#c1b0ff" strokeWidth="2" />
        <text
          y="61"
          textAnchor="middle"
          fill="white"
          fontSize="29"
          fontWeight="700"
        >
          {String(number).padStart(2, "0")}
        </text>
      </g>
      <path
        d="M57 47C33 7 86 -8 87 37"
        stroke="#8e9ab7"
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M56 46C33 6 86 -9 86 36"
        stroke="url(#steel)"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
