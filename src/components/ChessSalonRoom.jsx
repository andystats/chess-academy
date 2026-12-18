import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowRight, Eye, Lock, Plus } from 'lucide-react';
import { VARIANTS, createVariantGame } from '../online/rules.js';

const START_PLACEMENT = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
// Classical openings for Coach (Italian Game) and AI Robot (Sicilian Defense)
const COACH_PLACEMENT = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R';
const ROBOT_PLACEMENT = 'r1bqkbnr/pp1ppppp/2n5/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R';

const ROLE_STYLES = {
  coach: {
    fill: '#d97757', // Terracotta coat accent
    wash: '#f6d5c9', // Soft off-register terracotta paper wash
    stroke: '#191918',
    dotClass: 'bg-[#d97757]',
    label: 'Coach',
  },
  robot: {
    fill: '#2b7a9b', // Slate-cyan automaton accent
    wash: '#cfe5f0', // Soft off-register sky wash
    stroke: '#191918',
    dotClass: 'bg-[#2b7a9b]',
    label: 'AI Robot',
  },
  human: {
    fill: '#3d825e', // Botanical sage accent
    wash: '#cfe6d8', // Soft off-register sage wash
    stroke: '#191918',
    dotClass: 'bg-[#3d825e]',
    label: 'Human',
  },
};

function buildGameParams(game, { watch = false } = {}) {
  const hostChar = (game.host_color || 'white')[0];
  const params = new URLSearchParams({
    v: game.variant || 'standard',
    host: hostChar,
  });
  const opts = game.variantOptions;
  if (game.variant === 'duck-decay' && opts && typeof opts === 'object') {
    if (opts.decayTurns) params.set('decay', String(opts.decayTurns));
    if (opts.breakHits) params.set('break', String(opts.breakHits));
    if (opts.prime) {
      params.set('prime', '1');
      if (opts.charges) params.set('charges', String(opts.charges));
    }
  }
  if (watch) {
    params.set('watch', '1');
  }
  return `/play/${game.id}?${params.toString()}`;
}

/**
 * Extract `{ placement, duckSquare }` for a salon table's overhead 8x8 board.
 */
function extractTableBoardPosition(game) {
  if (!game?.state) {
    return {
      placement: START_PLACEMENT,
      duckSquare: game?.variant === 'duck' || game?.variant === 'duck-decay' ? 'd5' : null,
    };
  }
  try {
    const instance = createVariantGame(game.variant || 'standard', game.state);
    const placement = (instance.boardFen() || START_PLACEMENT).split(' ')[0];
    return {
      placement,
      duckSquare: instance.duckSquare?.() || null,
    };
  } catch {
    return { placement: START_PLACEMENT, duckSquare: null };
  }
}

/**
 * Parse a FEN piece-placement field into piece records mapped onto the horizontal
 * overhead salon board (`col = 0..7` left-to-right, `row = 0..7` top-to-bottom).
 * When `whiteOnLeft` is true, White's rank 1 sits on `col = 0` (near the left chair)
 * and Black's rank 8 sits on `col = 7` (near the right chair), with `h1` and `a8`
 * landing on light squares (`(row + col) % 2 === 1`).
 */
function parseOverheadPieces(placement, { whiteOnLeft = true, duckSquare = null } = {}) {
  const ranks = (placement || START_PLACEMENT).split('/');
  if (ranks.length !== 8) return { pieces: [], duck: null };

  const toGrid = (fenRow, fenFile) =>
    whiteOnLeft
      ? { col: 7 - fenRow, row: fenFile }
      : { col: fenRow, row: 7 - fenFile };

  const pieces = [];
  for (let fenRow = 0; fenRow < 8; fenRow += 1) {
    let fenFile = 0;
    for (const ch of ranks[fenRow]) {
      if (ch >= '1' && ch <= '8') {
        fenFile += Number(ch);
      } else if (fenFile < 8) {
        const isWhite = ch === ch.toUpperCase();
        const lower = ch.toLowerCase();
        const kind = lower === 'p' ? 'pawn' : lower === 'k' ? 'king' : 'officer';
        const { col, row } = toGrid(fenRow, fenFile);
        pieces.push({
          key: `${fenRow}-${fenFile}-${ch}`,
          color: isWhite ? 'white' : 'black',
          kind,
          col,
          row,
        });
        fenFile += 1;
      }
    }
  }

  let duck = null;
  if (typeof duckSquare === 'string' && /^[a-h][1-8]$/.test(duckSquare)) {
    const fenFile = duckSquare.charCodeAt(0) - 97;
    const rankNum = Number(duckSquare[1]);
    const fenRow = 8 - rankNum;
    duck = toGrid(fenRow, fenFile);
  }

  return { pieces, duck };
}

/**
 * Shared 44x44 hand-drawn ink-and-wash character glyph rendered identically in BOTH
 * the Room Key and every occupied table chair, with gentle Anthropic-style cel line-boil.
 */
function SalonCharacterGlyph({ kind = 'human', delayClass = '' }) {
  const palette = ROLE_STYLES[kind] || ROLE_STYLES.human;

  return (
    <g data-salon-glyph={kind}>
      {/* Off-register hand-printed pastel wash behind the ink medallion */}
      <path
        d="M22.6 5.1C32.3 4.6 39.6 11.8 39.2 22.2C38.8 31.9 31.8 39.4 21.8 39.0C12.0 38.6 5.0 31.4 5.4 21.6C5.8 12.0 12.9 5.5 22.6 5.1Z"
        fill={palette.wash}
        className={clsx('salon-boil-wash', delayClass)}
      />

      {/* Main hand-inked character portrait */}
      <g
        stroke={palette.stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={clsx('salon-boil-ink', delayClass)}
      >
        {/* Crisp white paper backing inside the ink loop */}
        <path
          d="M21.8 3.8C31.8 3.3 39.5 10.8 39.2 21.6C38.9 31.8 31.2 39.5 21.2 39.2C11.2 38.9 3.6 31.4 3.9 21.2C4.2 11.3 11.6 4.2 21.8 3.8Z"
          fill="#ffffff"
          fillOpacity="0.72"
          stroke="none"
        />

        {kind === 'coach' && (
          <g strokeWidth="1.55">
            <path
              d="M10.4 35.8C12.3 29.7 16.2 27.2 21.6 27.3C27.1 27.4 30.9 30.0 32.7 35.9C29.4 38.1 25.6 39.1 21.4 39.1C17.2 39.1 13.4 37.9 10.4 35.8Z"
              fill={palette.fill}
            />
            <path d="M18.9 27.5L21.6 31.3L24.3 27.5" fill="#ffffff" />
            <path
              d="M21.5 10.5C25.5 10.3 28.2 13.1 28.0 17.5C27.8 21.9 25.0 24.6 21.4 24.5C17.7 24.4 15.0 21.7 15.2 17.3C15.4 13.0 17.8 10.7 21.5 10.5Z"
              fill="#ffffff"
            />
            <g className={clsx('salon-boil-detail', delayClass)} strokeWidth="1.45">
              <path
                d="M14.3 13.3C15.9 8.9 26.8 8.5 29.0 12.8C24.4 11.7 18.6 11.9 14.3 13.3Z"
                fill={palette.fill}
              />
              <path
                d="M18.8 15.3C20.0 15.2 20.8 16.1 20.7 17.3C20.6 18.5 19.8 19.3 18.6 19.2C17.4 19.1 16.7 18.3 16.8 17.1C16.9 16.0 17.7 15.4 18.8 15.3Z"
                fill="#ffffff"
              />
              <path
                d="M24.4 15.2C25.6 15.1 26.4 16.0 26.3 17.2C26.2 18.4 25.4 19.2 24.2 19.1C23.0 19.0 22.3 18.2 22.4 17.0C22.5 15.9 23.3 15.3 24.4 15.2Z"
                fill="#ffffff"
              />
              <path d="M20.8 17.1Q21.6 16.5 22.3 17.1" fill="none" />
              <path d="M19.6 21.3Q21.6 22.5 23.5 21.2" fill="none" />
            </g>
          </g>
        )}

        {kind === 'robot' && (
          <g strokeWidth="1.55">
            <path
              d="M10.8 35.8C12.5 30.3 16.2 28.0 21.6 28.0C27.0 28.0 30.6 30.4 32.3 35.9C29.1 38.0 25.5 39.1 21.5 39.1C17.4 39.1 13.8 38.0 10.8 35.8Z"
              fill={palette.fill}
            />
            <path
              d="M14.3 12.9C17.6 12.3 25.7 12.4 28.8 13.0C29.5 16.2 29.4 21.2 28.6 24.1C25.2 24.7 17.9 24.6 14.5 24.0C13.7 20.9 13.8 15.9 14.3 12.9Z"
              fill="#ffffff"
            />
            <path d="M12.1 17.4H13.7M29.4 17.4H31.0" />
            <g className={clsx('salon-boil-detail', delayClass)} strokeWidth="1.45">
              <path d="M21.6 12.3C21.3 10.4 22.0 9.0 21.7 7.6" fill="none" />
              <circle cx="21.7" cy="6.1" r="1.6" fill={palette.fill} />
              <path d="M17.8 5.5L16.6 4.4M25.6 5.6L26.8 4.5" strokeWidth="1.25" />
              <circle cx="18.5" cy="17.6" r="1.45" fill={palette.fill} />
              <circle cx="24.6" cy="17.5" r="1.45" fill={palette.fill} />
              <path d="M18.3 21.2Q21.6 22.3 24.8 21.1" fill="none" />
            </g>
          </g>
        )}

        {kind === 'human' && (
          <g strokeWidth="1.55">
            <path
              d="M10.5 35.8C12.4 29.9 16.2 27.4 21.6 27.4C27.1 27.4 30.8 30.0 32.6 35.9C29.4 38.0 25.6 39.1 21.5 39.1C17.3 39.1 13.6 38.0 10.5 35.8Z"
              fill={palette.fill}
            />
            <path d="M18.3 27.7Q21.6 30.0 24.9 27.7" fill="none" />
            <path
              d="M21.5 10.7C25.5 10.5 28.0 13.3 27.8 17.6C27.6 21.9 24.9 24.6 21.4 24.5C17.7 24.4 15.2 21.7 15.4 17.4C15.6 13.2 17.9 10.9 21.5 10.7Z"
              fill="#ffffff"
            />
            <g className={clsx('salon-boil-detail', delayClass)} strokeWidth="1.5">
              <path
                d="M15.3 15.5C15.9 11.2 20.1 9.3 24.5 10.5C26.5 11.0 27.9 12.5 28.1 14.5"
                fill="none"
              />
              <path d="M19.2 10.7C19.9 12.5 21.5 13.3 23.4 12.7" fill="none" />
              <circle cx="19.0" cy="17.6" r="0.9" fill={palette.stroke} stroke="none" />
              <circle cx="24.1" cy="17.5" r="0.9" fill={palette.stroke} stroke="none" />
              <path d="M19.5 20.9Q21.6 22.4 23.7 20.8" fill="none" />
            </g>
          </g>
        )}

        {/* Hand-sketched outer ink loop with slight organic pen overshoot */}
        <path
          d="M21.6 3.7C31.8 3.2 39.6 10.7 39.3 21.6C39.0 31.8 31.3 39.5 21.2 39.2C11.1 38.9 3.5 31.4 3.8 21.2C4.1 11.2 11.5 4.2 22.7 3.7"
          fill="none"
          strokeWidth="1.65"
        />
        <path
          d="M35.6 29.7C33.2 34.4 28.4 37.7 22.7 38.5"
          fill="none"
          strokeWidth="1.05"
          opacity="0.5"
        />
      </g>
    </g>
  );
}

/**
 * Shared 44x44 hand-drawn café chair glyph rendered identically in BOTH
 * the Room Key ("Open chair") and every open or invite-only table seat.
 */
function SalonChairGlyph({ variant = 'open', side = 'right', delayClass = '' }) {
  const isLeft = side === 'left';
  const backPath = isLeft
    ? 'M6.4 11.2C4.9 18.0 5.0 26.0 6.5 32.8'
    : 'M37.6 11.2C39.1 18.0 39.0 26.0 37.5 32.8';

  return (
    <g data-salon-chair={variant} className={clsx('salon-boil-ink', delayClass)}>
      <path
        d="M10.8 10.2C16.8 9.3 26.8 9.5 32.2 10.5C33.3 16.8 33.1 27.2 32.0 33.6C26.2 34.5 16.8 34.3 10.9 33.4C9.8 26.8 10.0 16.5 10.8 10.2Z"
        fill="#ffffff"
        stroke="#6b7280"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeDasharray={variant === 'reserved' ? '2.2 2.6' : '4 2.8'}
      />
      <path
        d={backPath}
        fill="none"
        stroke="#4b5563"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {variant === 'open' ? (
        <g
          stroke="#6b7280"
          strokeWidth="1.5"
          strokeLinecap="round"
          className={clsx('salon-boil-detail', delayClass)}
        >
          <path d="M18.1 22.0Q21.5 21.7 24.9 22.1" />
          <path d="M21.5 18.6Q21.8 22.0 21.4 25.4" />
        </g>
      ) : (
        <g
          stroke="#4b5563"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={clsx('salon-boil-detail', delayClass)}
        >
          <path
            d="M16.5 21.2C19.2 20.9 23.8 21.0 26.5 21.3C26.8 23.6 26.7 26.4 26.4 28.5C23.5 28.8 19.4 28.7 16.6 28.4C16.3 26.2 16.3 23.4 16.5 21.2Z"
            fill="#ffffff"
          />
          <path d="M18.5 21.0V18.6C18.5 16.2 24.5 16.2 24.5 18.6V21.0" fill="none" />
        </g>
      )}
    </g>
  );
}

export function SalonAvatarToken({ kind, size = 30, delayClass = '', className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={clsx('shrink-0 overflow-visible', className)}
    >
      <SalonCharacterGlyph kind={kind} delayClass={delayClass} />
    </svg>
  );
}

export function SalonChairToken({ variant = 'open', size = 28, delayClass = '', className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={clsx('shrink-0 overflow-visible', className)}
    >
      <SalonChairGlyph variant={variant} side="right" delayClass={delayClass} />
    </svg>
  );
}

function OverheadSeat({ side, seat, delayClass = '' }) {
  const isLeft = side === 'left';
  const glyphX = isLeft ? 15 : 181;
  const backArc = isLeft
    ? 'M12.5 41.5C10.8 53.5 10.9 65.5 12.7 77.5'
    : 'M227.5 41.5C229.2 53.5 229.1 65.5 227.3 77.5';
  const pipCx = isLeft ? 62 : 178;

  if (seat.state === 'open' || seat.state === 'reserved') {
    return (
      <svg x={glyphX} y="37" width="44" height="44" viewBox="0 0 44 44" className="overflow-visible">
        <SalonChairGlyph variant={seat.state} side={side} delayClass={delayClass} />
      </svg>
    );
  }

  return (
    <g>
      <path
        d={backArc}
        fill="none"
        stroke="#191918"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <svg x={glyphX} y="37" width="44" height="44" viewBox="0 0 44 44" className="overflow-visible">
        <SalonCharacterGlyph kind={seat.kind} delayClass={delayClass} />
      </svg>
      {seat.pieceColor && (
        <path
          d={`M${pipCx} 55.6C${pipCx + 2.3} 55.4 ${pipCx + 4.0} 57.1 ${pipCx + 3.9} 59.5C${pipCx + 3.8} 61.8 ${pipCx + 2.1} 63.4 ${pipCx - 0.1} 63.3C${pipCx - 2.3} 63.2 ${pipCx - 3.9} 61.6 ${pipCx - 3.8} 59.3C${pipCx - 3.7} 57.1 ${pipCx - 2.1} 55.7 ${pipCx} 55.6Z`}
          fill={seat.pieceColor === 'white' ? '#ffffff' : '#191918'}
          stroke="#191918"
          strokeWidth="1.35"
        />
      )}
    </g>
  );
}

/**
 * Renders a single simplified overhead Staunton chess piece strictly centered inside its 7x7 square:
 * - Pawns: small circular base (`r=1.65`)
 * - Officers (R/N/B/Q): wider base (`r=2.3`) with concentric top finial dot
 * - King: wider base (`r=2.45`) with tiny overhead cross finial (`+`)
 */
function OverheadChessPiece({ piece, cellSize = 7 }) {
  const cx = piece.col * cellSize + cellSize / 2;
  const cy = piece.row * cellSize + cellSize / 2;
  const isWhite = piece.color === 'white';
  const fill = isWhite ? '#ffffff' : '#191918';
  const finial = isWhite ? '#191918' : '#ffffff';

  if (piece.kind === 'pawn') {
    return (
      <circle
        cx={cx}
        cy={cy}
        r="1.65"
        fill={fill}
        stroke="#191918"
        strokeWidth="0.95"
      />
    );
  }

  if (piece.kind === 'king') {
    return (
      <g>
        <circle cx={cx} cy={cy} r="2.45" fill={fill} stroke="#191918" strokeWidth="1.05" />
        <line x1={cx - 1.1} y1={cy} x2={cx + 1.1} y2={cy} stroke={finial} strokeWidth="0.85" strokeLinecap="round" />
        <line x1={cx} y1={cy - 1.1} x2={cx} y2={cy + 1.1} stroke={finial} strokeWidth="0.85" strokeLinecap="round" />
      </g>
    );
  }

  return (
    <g>
      <circle cx={cx} cy={cy} r="2.28" fill={fill} stroke="#191918" strokeWidth="1.0" />
      <circle cx={cx} cy={cy} r="0.68" fill={finial} />
    </g>
  );
}

/**
 * Hand-sketched overhead chess table with an authentic 8x8 chessboard (every piece centered
 * squarely inside its 7x7 square, oriented to match the White and Black seats).
 */
function OverheadTableIllustration({
  leftSeat,
  rightSeat,
  accent = 'human',
  isLive = false,
  placement = START_PLACEMENT,
  duckSquare = null,
  whiteOnLeft = true,
  leftDelay = '',
  rightDelay = 'salon-delay-2',
}) {
  const cellSize = 7;
  const boardSize = cellSize * 8; // 56x56
  const { pieces, duck } = parseOverheadPieces(placement, { whiteOnLeft, duckSquare });

  return (
    <svg
      viewBox="0 0 240 118"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="h-24 w-full select-none overflow-visible"
    >
      <OverheadSeat side="left" seat={leftSeat} delayClass={leftDelay} />
      <OverheadSeat side="right" seat={rightSeat} delayClass={rightDelay} />

      {/* Hand-drawn organic tabletop contour on pure white */}
      <path
        d="M75.5 14.5C98.5 13.1 141.5 13.4 164.5 14.8C166.8 38.5 166.5 80.2 164.1 103.5C141.2 105.0 98.5 104.6 75.4 103.3C73.1 79.6 73.4 38.2 75.5 14.5Z"
        fill="#ffffff"
        stroke="#191918"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M80.2 19.2C101.0 18.1 139.0 18.3 159.8 19.4C161.6 40.8 161.3 77.8 159.5 98.8C138.6 99.9 101.0 99.6 80.1 98.6C78.4 77.5 78.6 40.5 80.2 19.2Z"
        fill="none"
        stroke="#e5e7eb"
        strokeWidth="1"
      />

      {/* Simplified 8x8 overhead chessboard (56x56 at x=92, y=31) */}
      <g transform="translate(92, 31)" data-salon-chessboard="8x8">
        <rect x="0" y="0" width={boardSize} height={boardSize} fill="#ffffff" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((row) =>
          [0, 1, 2, 3, 4, 5, 6, 7].map((col) =>
            (row + col) % 2 === 0 ? (
              <rect
                key={`${row}-${col}`}
                x={col * cellSize}
                y={row * cellSize}
                width={cellSize}
                height={cellSize}
                fill="#dfe4ea"
              />
            ) : null,
          ),
        )}

        {/* Overhead Staunton chess pieces centered inside their squares */}
        {pieces.map((piece) => (
          <OverheadChessPiece key={piece.key} piece={piece} cellSize={cellSize} />
        ))}

        {/* Duck token centered inside its square on Duck Chess boards */}
        {duck && (
          <g
            transform={`translate(${duck.col * cellSize + cellSize / 2}, ${duck.row * cellSize + cellSize / 2})`}
            className="salon-boil-detail"
          >
            <path
              d="M-2.3 0.7C-2.5 -1.1 -1.1 -2.3 0.5 -2.2C1.9 -2.1 2.8 -1.1 2.9 0.3C3.0 1.6 1.8 2.4 0.1 2.3C-1.4 2.2 -2.2 1.6 -2.3 0.7Z"
              fill="#f59e0b"
              stroke="#191918"
              strokeWidth="1.05"
            />
          </g>
        )}

        {/* Hand-inked outer board frame */}
        <path
          d={`M-0.4 -0.3C18.2 -1.0 37.8 -0.8 ${boardSize + 0.4} -0.2C${boardSize + 1.0} 18.4 ${boardSize + 0.8} 37.6 ${boardSize + 0.3} ${boardSize + 0.4}C37.5 ${boardSize + 1.0} 18.0 ${boardSize + 0.8} -0.3 ${boardSize + 0.3}C-0.9 37.5 -0.8 18.2 -0.4 -0.3Z`}
          fill="none"
          stroke="#191918"
          strokeWidth="1.45"
          strokeLinecap="round"
        />
      </g>

      {/* Subtle hand-drawn tabletop props above the board */}
      {accent === 'coach' && (
        <path
          d="M83.2 21.2L89.6 21.0L89.8 28.4L83.0 28.6Z"
          fill="#f6d5c9"
          stroke="#191918"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      )}
      {(accent === 'robot' || isLive) && (
        <g stroke="#191918" strokeWidth="1.1" strokeLinecap="round">
          <path d="M111.0 21.0C117.0 20.6 123.0 20.7 129.0 21.1L128.8 26.6L111.2 26.5Z" fill="#ffffff" />
          <line x1="120" y1="21.0" x2="120" y2="26.5" />
        </g>
      )}
    </svg>
  );
}

export default function ChessSalonRoom({
  games = [],
  currentUserId = null,
  onJoin,
  onCancel,
  onFocusHostForm,
}) {
  const noHumansPresent = games.length === 0;
  const openHumanSeats = games.filter((g) => g.status === 'waiting' && !g.noPublicJoin).length;
  const liveHumanMatches = games.filter((g) => g.status === 'active' || Boolean(g.joiner_id)).length;
  const emptyClubTableNum = String(games.length + 3).padStart(2, '0');

  return (
    <section
      aria-labelledby="salon-floor-heading"
      className="border-3 border-foreground bg-white p-5 sm:p-6"
    >
      {/* Clean Single Header + 1:1 Matching Hand-Drawn Room Key */}
      <div className="flex flex-col gap-4 border-b border-gray-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="salon-floor-heading"
            className="font-display text-xl font-bold uppercase tracking-tight text-foreground"
          >
            Salon Tables
          </h2>
          <p className="mt-0.5 font-mono text-[11px] uppercase tracking-wider text-gray-500">
            {openHumanSeats} open {openHumanSeats === 1 ? 'seat' : 'seats'} · {liveHumanMatches} live{' '}
            {liveHumanMatches === 1 ? 'game' : 'games'}
          </p>
        </div>

        <div aria-label="Room key for players available in the salon">
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-700">
            <li className="flex items-center gap-1.5">
              <SalonAvatarToken kind="coach" size={30} />
              <span className="font-semibold text-foreground">Coach</span>
            </li>
            <li className="flex items-center gap-1.5">
              <SalonAvatarToken kind="robot" size={30} delayClass="salon-delay-1" />
              <span className="font-semibold text-foreground">AI Robot</span>
            </li>
            <li className="flex items-center gap-1.5">
              <SalonAvatarToken kind="human" size={30} delayClass="salon-delay-2" />
              <span className="font-semibold text-foreground">Human</span>
            </li>
            <li className="flex items-center gap-1.5 text-gray-500">
              <SalonChairToken variant="open" size={26} delayClass="salon-delay-3" />
              <span>Open chair</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Quiet solo-visitor note when no humans are seated */}
      {noHumansPresent && (
        <p className="border-b border-gray-100 py-3 text-sm leading-6 text-gray-600">
          <strong className="font-semibold text-foreground">
            Arrived solo? Two tables are already waiting for you.
          </strong>{' '}
          Pull up a chair across from the Coach or Stockfish Robot below, or open Table 03 to invite
          a friend.
        </p>
      )}

      {/* Clean White Floorplan Grid */}
      <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* TABLE 01: Coach (plays Black on left, open White chair for visitor on right) */}
        <li className="flex flex-col justify-between border-2 border-gray-200 bg-white p-4 transition-colors hover:border-foreground">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-gray-400">
                Table 01
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-gray-700">
                <span className={clsx('h-2 w-2 rounded-full', ROLE_STYLES.coach.dotClass)} />
                Coach · Open
              </span>
            </div>

            <div className="my-2">
              <OverheadTableIllustration
                accent="coach"
                leftSeat={{ state: 'occupied', kind: 'coach', pieceColor: 'black' }}
                rightSeat={{ state: 'open' }}
                placement={COACH_PLACEMENT}
                whiteOnLeft={false}
                leftDelay="salon-delay-1"
                rightDelay="salon-delay-3"
              />
            </div>

            <h3 className="font-display text-base font-bold uppercase tracking-tight text-foreground">
              Grandmaster Coach
            </h3>
            <p className="mt-1 text-xs leading-5 text-gray-600">
              Live position guidance while you think and move review before the AI replies.
            </p>
          </div>

          <Link
            to="/coach"
            className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 border-2 border-foreground bg-white px-4 font-display text-xs font-bold uppercase tracking-wider text-foreground transition-colors hover:bg-foreground hover:text-white"
          >
            Sit with Coach
            <ArrowRight size={14} />
          </Link>
        </li>

        {/* TABLE 02: AI Robot (plays Black on left, open White chair for visitor on right) */}
        <li className="flex flex-col justify-between border-2 border-gray-200 bg-white p-4 transition-colors hover:border-foreground">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-gray-400">
                Table 02
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-gray-700">
                <span className={clsx('h-2 w-2 rounded-full', ROLE_STYLES.robot.dotClass)} />
                AI Robot · Open
              </span>
            </div>

            <div className="my-2">
              <OverheadTableIllustration
                accent="robot"
                leftSeat={{ state: 'occupied', kind: 'robot', pieceColor: 'black' }}
                rightSeat={{ state: 'open' }}
                placement={ROBOT_PLACEMENT}
                whiteOnLeft={false}
                leftDelay="salon-delay-2"
                rightDelay="salon-delay-1"
              />
            </div>

            <h3 className="font-display text-base font-bold uppercase tracking-tight text-foreground">
              Stockfish Robot
            </h3>
            <p className="mt-1 text-xs leading-5 text-gray-600">
              Unassisted solo game at your chosen strength in Standard or Duck variants.
            </p>
          </div>

          <Link
            to="/arena/free"
            className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 border-2 border-foreground bg-white px-4 font-display text-xs font-bold uppercase tracking-wider text-foreground transition-colors hover:bg-foreground hover:text-white"
          >
            Play the Robot
            <ArrowRight size={14} />
          </Link>
        </li>

        {/* TABLES 03+: Human Tables (renders live FEN & duckSquare on 8x8 overhead board!) */}
        {games.map((game, index) => {
          const tableNum = String(index + 3).padStart(2, '0');
          const hostName = game.host?.username || 'Anonymous';
          const joinerName = game.joiner?.username || (game.joiner_id ? 'Challenger' : null);
          const isActive = game.status === 'active' || Boolean(game.joiner_id);
          const isInviteOnly = Boolean(game.noPublicJoin);
          const isOwnTable = Boolean(currentUserId && game.host_id === currentUserId);
          const hostIsWhite = (game.host_color || 'white') === 'white';
          const variantMeta = VARIANTS[game.variant] || VARIANTS.standard;
          const moveCount = Math.max(1, Math.floor((Number(game.seq) || 1) / 2));
          const { placement, duckSquare } = extractTableBoardPosition(game);

          const unoccupiedSeat = isInviteOnly ? { state: 'reserved' } : { state: 'open' };
          const leftSeat = hostIsWhite
            ? { state: 'occupied', kind: 'human', pieceColor: 'white' }
            : isActive
              ? { state: 'occupied', kind: 'human', pieceColor: 'white' }
              : unoccupiedSeat;

          const rightSeat = !hostIsWhite
            ? { state: 'occupied', kind: 'human', pieceColor: 'black' }
            : isActive
              ? { state: 'occupied', kind: 'human', pieceColor: 'black' }
              : unoccupiedSeat;

          const whiteLabel = hostIsWhite ? hostName : isActive ? joinerName : isInviteOnly ? 'Invite only' : 'Open seat';
          const blackLabel = !hostIsWhite ? hostName : isActive ? joinerName : isInviteOnly ? 'Invite only' : 'Open seat';

          const watchHref = buildGameParams(game, { watch: true });
          const playHref = buildGameParams(game, { watch: false });
          const delayA = index % 2 === 0 ? 'salon-delay-3' : 'salon-delay-1';
          const delayB = index % 2 === 0 ? 'salon-delay-1' : 'salon-delay-2';

          return (
            <li
              key={game.id}
              className="flex flex-col justify-between border-2 border-gray-200 bg-white p-4 transition-colors hover:border-foreground"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    Table {tableNum} · {variantMeta.pickerLabel || game.variant}
                  </span>

                  {isActive ? (
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#3d825e]">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#3d825e]" />
                      Live · Move {moveCount}
                    </span>
                  ) : isInviteOnly ? (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      <Lock size={11} />
                      Invite Only
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-gray-700">
                      <span className={clsx('h-2 w-2 rounded-full', ROLE_STYLES.human.dotClass)} />
                      Human · Open
                    </span>
                  )}
                </div>

                <div className="my-2">
                  <OverheadTableIllustration
                    accent="human"
                    leftSeat={leftSeat}
                    rightSeat={rightSeat}
                    isLive={isActive}
                    placement={placement}
                    duckSquare={duckSquare}
                    whiteOnLeft
                    leftDelay={delayA}
                    rightDelay={delayB}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-foreground bg-white" />
                    <span className="truncate font-display font-bold uppercase tracking-tight text-foreground">
                      {whiteLabel}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] uppercase text-gray-400">vs</span>
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-display font-bold uppercase tracking-tight text-foreground">
                      {blackLabel}
                    </span>
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-foreground" />
                  </div>
                </div>

                <p className="mt-1 text-xs leading-5 text-gray-600">
                  {isActive
                    ? 'Match in progress — watch moves live.'
                    : isInviteOnly
                      ? 'Seat reserved for invite link · open to spectators.'
                      : 'Waiting for a challenger to sit or watch.'}
                </p>
              </div>

              <div className="mt-4 flex items-center gap-2">
                {isOwnTable ? (
                  <>
                    <Link
                      to={playHref}
                      className="inline-flex min-h-10 flex-1 items-center justify-center border-2 border-foreground bg-foreground px-3 font-display text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-brand-600"
                    >
                      Open Board
                    </Link>
                    {!isActive && onCancel && (
                      <button
                        type="button"
                        onClick={() => onCancel(game)}
                        className="inline-flex min-h-10 items-center justify-center border-2 border-gray-300 bg-white px-3 font-display text-xs font-bold uppercase tracking-wider text-gray-600 transition-colors hover:border-red-600 hover:text-red-600"
                      >
                        Close
                      </button>
                    )}
                  </>
                ) : isActive || isInviteOnly ? (
                  <Link
                    to={watchHref}
                    aria-label={`Watch ${hostName}'s ${variantMeta.pickerLabel || 'chess'} table`}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-2 border-2 border-foreground bg-white px-4 font-display text-xs font-bold uppercase tracking-wider text-foreground transition-colors hover:bg-gray-50"
                  >
                    <Eye size={14} />
                    {isActive ? 'Watch Live Match' : 'Watch Table'}
                  </Link>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onJoin?.(game)}
                      aria-label={`Sit and play against ${hostName}`}
                      className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 border-2 border-foreground bg-foreground px-3.5 font-display text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-brand-600"
                    >
                      Sit & Play
                      <ArrowRight size={14} />
                    </button>
                    <Link
                      to={watchHref}
                      aria-label={`Watch ${hostName}'s open table`}
                      className="inline-flex min-h-10 items-center justify-center gap-1.5 border-2 border-gray-300 bg-white px-3 font-display text-xs font-bold uppercase tracking-wider text-gray-700 transition-colors hover:border-foreground hover:text-foreground"
                    >
                      <Eye size={14} />
                      Watch
                    </Link>
                  </>
                )}
              </div>
            </li>
          );
        })}

        {/* Clean Empty Table Card (full starting 32-piece 8x8 setup waiting for two players) */}
        <li className="flex flex-col justify-between border-2 border-dashed border-gray-300 bg-white p-4 transition-colors hover:border-foreground">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-gray-400">
                Table {emptyClubTableNum}
              </span>
              <span className="font-mono text-[11px] uppercase tracking-wider text-gray-400">
                Empty board
              </span>
            </div>

            <div className="my-2">
              <OverheadTableIllustration
                accent="human"
                leftSeat={{ state: 'open' }}
                rightSeat={{ state: 'open' }}
                placement={START_PLACEMENT}
                whiteOnLeft
                leftDelay="salon-delay-2"
                rightDelay="salon-delay-3"
              />
            </div>

            <h3 className="font-display text-base font-bold uppercase tracking-tight text-foreground">
              Open a Human Table
            </h3>
            <p className="mt-1 text-xs leading-5 text-gray-500">
              Set up a public board or lock the opponent seat to a private invite link.
            </p>
          </div>

          <button
            type="button"
            onClick={onFocusHostForm}
            className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-1.5 border-2 border-gray-300 bg-white px-4 font-display text-xs font-bold uppercase tracking-wider text-gray-700 transition-colors hover:border-foreground hover:text-foreground"
          >
            <Plus size={14} />
            Host This Table
          </button>
        </li>
      </ul>
    </section>
  );
}
