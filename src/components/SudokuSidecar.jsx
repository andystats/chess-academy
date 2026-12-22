import clsx from 'clsx';

const INK = '#191918';

// A knight on a motorbike with a Sudoku grid riding in the sidecar. Same hand-drawn "line boil" as
// the salon characters: an off-register color wash under a gently wobbling ink line.
export default function SudokuSidecar({ className }) {
  return (
    <svg viewBox="0 0 132 80" fill="none" aria-hidden="true" focusable="false" className={clsx('shrink-0 overflow-visible', className)}>
      <g className="salon-boil-wash">
        <path d="M70 40H121C122 53 114 61 97 61C80 61 71 53 70 40Z" fill="#38c6ff" opacity="0.55" />
        <path d="M22 45C32 38 45 39 57 44L52 56H29Z" fill="#ffef45" />
        <path d="M83 14H109V40H83Z" fill="#5bfdb2" opacity="0.6" />
      </g>
      <g className="salon-boil-ink" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {/* Bike: wheels, tank and seat, fork and handlebar */}
        <circle cx="20" cy="62" r="11.5" fill="#ffffff" />
        <circle cx="60" cy="62" r="11.5" fill="#ffffff" />
        <circle cx="20" cy="62" r="2" fill={INK} />
        <circle cx="60" cy="62" r="2" fill={INK} />
        <path d="M20 62L30 46C38 42 47 42 55 45L60 62M30 46L41 61H60" />
        <path d="M55 45L54 37L60 35" />
        {/* The driver: a chess knight in profile, mane streaming behind */}
        <path d="M30 45C27 33 29 21 37 14L38 8L43 13C49 15 53 20 59 26C60 29 58 32 55 31L48 28C46 32 47 38 49 44Z" fill="#ffffff" />
        <path d="M37 14C31 18 28 24 27.5 32M36 14C28 13 24 18 17 16M31 21C24 21 20 26 13 24M28.5 29C23 29 19 33 13 32" strokeWidth="1.6" />
        <circle cx="45" cy="19.5" r="3" fill="#ffffff" strokeWidth="1.6" />
        <path d="M42 19L34 17" strokeWidth="1.6" />
        {/* Sidecar */}
        <path d="M68 40H122C123 54 114 61 97 61C79 61 70 53 68 40Z" fill="none" />
        <path d="M60 54H71" />
        <circle cx="98" cy="64" r="9.5" fill="#ffffff" />
        <circle cx="98" cy="64" r="1.8" fill={INK} />
      </g>
      <g className="salon-boil-detail" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
        {/* The passenger */}
        <path d="M83 39V13H109V39" strokeWidth="2" />
        <path d="M91.7 13V39M100.3 13V39M83 21.7H109M83 30.4H109" strokeWidth="1.1" />
        <g fill={INK} stroke="none" fontFamily="'Work Sans', sans-serif" fontSize="7.5" fontWeight="700" textAnchor="middle">
          <text x="87.4" y="20.2">7</text>
          <text x="104.8" y="20.2">4</text>
          <text x="96" y="28.9">9</text>
          <text x="87.4" y="37.6">2</text>
        </g>
        <path d="M2 50H8M0 57H5M3 64H7" strokeWidth="1.5" />
      </g>
    </svg>
  );
}
