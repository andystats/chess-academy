import duck from '../assets/duck.svg';

const COLORS = ['#38c6ff', '#5bfdb2', '#ffef45', '#e07020', '#1a1a1a'];

// Square confetti, spread by index so it needs no random state. Primes keep it from looking regular.
const CONFETTI = Array.from({ length: 48 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  width: 9 + ((i * 7) % 8),
  backgroundColor: COLORS[i % COLORS.length],
  animationDelay: `${((i * 53) % 90) / 100}s`,
  animationDuration: `${1.8 + ((i * 29) % 100) / 80}s`,
  '--spin': `${((i * 97) % 720) - 360}deg`,
  '--drift': `${((i * 41) % 80) - 40}px`,
}));

// A rough trace of src/assets/duck.svg, kept just inside its ink line.
const DUCK_OUTLINE = 'M97 46C112 18 140 12 165 13C190 14 214 28 216 38C223 70 224 115 191 166C262 200 280 245 398 294C412 320 402 340 370 362C320 382 270 374 235 366C160 345 95 305 62 262C38 225 33 185 48 158C62 136 85 130 110 127L98 108L8 109C2 95 20 62 78 50Z';

// The win: confetti over the board while the Duck Chess duck waddles in, hops, and waddles off.
// Purely decorative; the page announces the result in words.
export default function SudokuCelebration() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden" style={{ containerType: 'inline-size' }}>
      {CONFETTI.map((style, i) => <span key={i} className="sudoku-confetti" style={style} />)}
      <div className="sudoku-duck-path">
        <div className="sudoku-duck-waddle relative">
          {/* The drawing is translucent, so a white cutout behind it keeps the numbers from showing through. */}
          <svg viewBox="0 0 424 503" className="absolute inset-0 h-full w-full">
            <path d={DUCK_OUTLINE} fill="#ffffff" />
          </svg>
          <img src={duck} alt="" className="relative w-full" />
        </div>
      </div>
    </div>
  );
}
