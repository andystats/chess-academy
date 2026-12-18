import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowRight, Eye, Lock, Plus, Sparkles } from 'lucide-react';
import { VARIANTS } from '../online/rules.js';

const ROLE_STYLES = {
  coach: {
    fill: '#d97757', // Anthropic warm terracotta
    soft: '#faece6',
    stroke: '#191918',
    badgeClass: 'bg-[#faece6] text-[#8c3b20] ring-[#d97757]/30',
    label: 'Coach',
  },
  robot: {
    fill: '#1f6f8b', // Slate cyan
    soft: '#e4f1f6',
    stroke: '#191918',
    badgeClass: 'bg-[#e4f1f6] text-[#134e63] ring-[#1f6f8b]/30',
    label: 'AI Robot',
  },
  human: {
    fill: '#3b7a57', // Botanical sage
    soft: '#e6f2eb',
    stroke: '#191918',
    badgeClass: 'bg-[#e6f2eb] text-[#215237] ring-[#3b7a57]/30',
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
 * Editorial ink-and-wash avatar token used both in the Room Key and seated at tables.
 */
export function SalonAvatarToken({ kind, size = 34, className = '' }) {
  const palette = ROLE_STYLES[kind] || ROLE_STYLES.human;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={clsx('shrink-0', className)}
    >
      <circle
        cx="20"
        cy="20"
        r="18"
        fill={palette.soft}
        stroke={palette.stroke}
        strokeWidth="1.75"
      />
      {kind === 'coach' && (
        <g stroke={palette.stroke} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
          {/* Warm terracotta coat shoulders */}
          <path d="M9.5 33.5C11.2 27.8 15 25.5 20 25.5C25 25.5 28.8 27.8 30.5 33.5" fill={palette.fill} />
          {/* Head */}
          <circle cx="20" cy="15.5" r="6.2" fill="#fbf8f2" />
          {/* Editorial spectacles */}
          <circle cx="17.7" cy="15.5" r="1.9" fill="#fbf8f2" />
          <circle cx="22.3" cy="15.5" r="1.9" fill="#fbf8f2" />
          <path d="M19.6 15.5H20.4" />
          {/* Mortarboard / Grandmaster beret */}
          <path d="M13.2 12.2C15 9.3 25 9.3 26.8 12.2Z" fill={palette.fill} />
        </g>
      )}
      {kind === 'robot' && (
        <g stroke={palette.stroke} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
          {/* Automaton chassis */}
          <path d="M10.5 33.5C11.8 28.2 15.2 26 20 26C24.8 26 28.2 28.2 29.5 33.5" fill={palette.fill} />
          {/* Antenna */}
          <line x1="20" y1="6.8" x2="20" y2="10.5" />
          <circle cx="20" cy="5.8" r="1.6" fill={palette.fill} />
          {/* Rounded robot head */}
          <rect x="13" y="10.5" width="14" height="11.5" rx="3.5" fill="#fbf8f2" />
          {/* Visor eyes */}
          <circle cx="17.2" cy="16" r="1.35" fill={palette.fill} />
          <circle cx="22.8" cy="16" r="1.35" fill={palette.fill} />
          <line x1="17" y1="19.2" x2="23" y2="19.2" />
        </g>
      )}
      {kind === 'human' && (
        <g stroke={palette.stroke} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
          {/* Human shoulders */}
          <path d="M10 33.5C11.8 28 15.3 25.6 20 25.6C24.7 25.6 28.2 28 30 33.5" fill={palette.fill} />
          {/* Head */}
          <circle cx="20" cy="15.5" r="6" fill="#fbf8f2" />
          {/* Warm minimal hair sweep */}
          <path d="M14.3 14.2C15.5 10.6 22.8 9.8 25.6 13.5" />
          <circle cx="18" cy="16" r="0.8" fill={palette.stroke} />
          <circle cx="22" cy="16" r="0.8" fill={palette.stroke} />
        </g>
      )}
    </svg>
  );
}

/**
 * Renders a single overhead seat at `cx, cy` on the table illustration.
 * `seat` has `{ state: 'occupied' | 'open' | 'reserved', kind?: 'coach'|'robot'|'human', pieceColor?: 'white'|'black' }`
 */
function OverheadSeat({ side, seat }) {
  const isLeft = side === 'left';
  const chairX = isLeft ? 16 : 190;
  const backX = isLeft ? 12 : 220;
  const avatarCx = isLeft ? 36 : 204;
  const pipCx = isLeft ? 52 : 188;

  if (seat.state === 'open') {
    return (
      <g>
        {/* Dashed open café chair */}
        <rect
          x={chairX}
          y="42"
          width="34"
          height="44"
          rx="10"
          fill="#fbf8f2"
          stroke="#6b665e"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <line
          x1={backX}
          y1="47"
          x2={backX}
          y2="81"
          stroke="#6b665e"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Subtle plus invitation */}
        <line x1={avatarCx - 4} y1="64" x2={avatarCx + 4} y2="64" stroke="#6b665e" strokeWidth="1.5" strokeLinecap="round" />
        <line x1={avatarCx} y1="60" x2={avatarCx} y2="68" stroke="#6b665e" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    );
  }

  if (seat.state === 'reserved') {
    return (
      <g>
        <rect
          x={chairX}
          y="42"
          width="34"
          height="44"
          rx="10"
          fill="#f2ece1"
          stroke="#8a7f6d"
          strokeWidth="1.5"
          strokeDasharray="2 2.5"
        />
        <rect
          x={avatarCx - 6}
          y="61"
          width="12"
          height="9"
          rx="2"
          fill="#e5dac7"
          stroke="#191918"
          strokeWidth="1.4"
        />
        <path
          d={`M${avatarCx - 3.5} 61V58.5C${avatarCx - 3.5} 56.6 ${avatarCx + 3.5} 56.6 ${avatarCx + 3.5} 58.5V61`}
          stroke="#191918"
          strokeWidth="1.4"
          fill="none"
        />
      </g>
    );
  }

  const palette = ROLE_STYLES[seat.kind] || ROLE_STYLES.human;

  return (
    <g>
      {/* Solid occupied wooden chair back & seat */}
      <rect
        x={chairX}
        y="40"
        width="36"
        height="48"
        rx="11"
        fill="#e5dac7"
        stroke="#191918"
        strokeWidth="1.6"
      />
      <line
        x1={backX}
        y1="45"
        x2={backX}
        y2="83"
        stroke="#191918"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      {/* Seated character token */}
      <circle
        cx={avatarCx}
        cy="64"
        r="15.5"
        fill={palette.fill}
        stroke="#191918"
        strokeWidth="1.75"
      />
      {seat.kind === 'coach' && (
        <g stroke="#191918" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx={avatarCx} cy="63.5" r="7.2" fill="#fbf8f2" />
          <circle cx={avatarCx - 2.4} cy="63.5" r="2" fill="#fbf8f2" />
          <circle cx={avatarCx + 2.4} cy="63.5" r="2" fill="#fbf8f2" />
          <line x1={avatarCx - 0.4} y1="63.5" x2={avatarCx + 0.4} y2="63.5" />
          <path d={`M${avatarCx - 6} 59.5C${avatarCx - 3} 56.5 ${avatarCx + 3} 56.5 ${avatarCx + 6} 59.5`} />
        </g>
      )}
      {seat.kind === 'robot' && (
        <g stroke="#191918" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x={avatarCx - 6.5} y="57.5" width="13" height="12" rx="3" fill="#fbf8f2" />
          <circle cx={avatarCx - 2.5} cy="63" r="1.3" fill={palette.fill} />
          <circle cx={avatarCx + 2.5} cy="63" r="1.3" fill={palette.fill} />
          <line x1={avatarCx} y1="53.5" x2={avatarCx} y2="57.5" />
        </g>
      )}
      {seat.kind === 'human' && (
        <g stroke="#191918" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx={avatarCx} cy="64" r="6.8" fill="#fbf8f2" />
          <path d={`M${avatarCx - 5} 62C${avatarCx - 3} 58.5 ${avatarCx + 3} 58.2 ${avatarCx + 5.2} 61.5`} />
          <circle cx={avatarCx - 2} cy="64.5" r="0.8" fill="#191918" />
          <circle cx={avatarCx + 2} cy="64.5" r="0.8" fill="#191918" />
        </g>
      )}
      {/* White / Black side pip on table edge */}
      {seat.pieceColor && (
        <circle
          cx={pipCx}
          cy="64"
          r="4.2"
          fill={seat.pieceColor === 'white' ? '#ffffff' : '#191918'}
          stroke="#191918"
          strokeWidth="1.4"
        />
      )}
    </g>
  );
}

/**
 * Overhead Anthropic-style editorial illustration of a chess salon table with two chairs,
 * chessboard, and subtle tabletop props (notebook for Coach, clock/gears for Robot, duck for Duck variants).
 */
function OverheadTableIllustration({ leftSeat, rightSeat, accent = 'human', isLive = false, isDuck = false }) {
  return (
    <svg
      viewBox="0 0 240 128"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="h-28 w-full select-none"
    >
      {/* Subtle woven rug shadow under table */}
      <ellipse cx="120" cy="66" rx="92" ry="48" fill="#ebe3d3" />

      <OverheadSeat side="left" seat={leftSeat} />
      <OverheadSeat side="right" seat={rightSeat} />

      {/* Warm oak salon table */}
      <rect
        x="72"
        y="18"
        width="96"
        height="92"
        rx="20"
        fill="#dfcfb6"
        stroke="#191918"
        strokeWidth="1.85"
      />
      <rect
        x="77"
        y="23"
        width="86"
        height="82"
        rx="16"
        fill="#efe5d4"
        stroke="#bda98c"
        strokeWidth="1"
      />

      {/* Center 4x4 inlaid chessboard */}
      <g transform="translate(94, 38)">
        <rect x="0" y="0" width="52" height="52" rx="3" fill="#fbf8f2" stroke="#191918" strokeWidth="1.6" />
        {[0, 1, 2, 3].map((row) =>
          [0, 1, 2, 3].map((col) =>
            (row + col) % 2 === 1 ? (
              <rect
                key={`${row}-${col}`}
                x={2 + col * 12}
                y={2 + row * 12}
                width="12"
                height="12"
                fill="#c7b293"
              />
            ) : null,
          ),
        )}
        {/* Piece tokens on the mini-board */}
        <circle cx="14" cy="38" r="3.2" fill="#ffffff" stroke="#191918" strokeWidth="1.3" />
        <circle cx="26" cy="26" r="3.2" fill="#ffffff" stroke="#191918" strokeWidth="1.3" />
        <circle cx="26" cy="14" r="3.2" fill="#191918" />
        <circle cx="38" cy="26" r="3.2" fill="#191918" />
        {isDuck && (
          <circle cx="38" cy="38" r="3.5" fill="#e6a817" stroke="#191918" strokeWidth="1.2" />
        )}
      </g>

      {/* Editorial tabletop prop accents */}
      {accent === 'coach' && (
        <g stroke="#191918" strokeWidth="1.3">
          {/* Coach's study notebook & teacup */}
          <rect x="81" y="26" width="10" height="13" rx="1.5" fill="#faece6" />
          <circle cx="154" cy="94" r="4.5" fill="#fbf8f2" />
        </g>
      )}
      {accent === 'robot' && (
        <g stroke="#191918" strokeWidth="1.3">
          {/* Chess clock */}
          <rect x="108" y="25" width="24" height="8" rx="2" fill="#e4f1f6" />
          <line x1="120" y1="25" x2="120" y2="33" />
        </g>
      )}
      {isLive && (
        <g>
          {/* Live match clock indicator */}
          <rect x="108" y="25" width="24" height="8" rx="2" fill="#e6f2eb" stroke="#191918" strokeWidth="1.3" />
          <circle cx="114" cy="29" r="1.6" fill="#2e7d5b" />
          <circle cx="126" cy="29" r="1.6" fill="#191918" />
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
      className="relative overflow-hidden rounded-[28px] border-2 border-[#191918] bg-[#f6f1e7] p-5 shadow-[6px_6px_0px_#191918] sm:p-7"
    >
      {/* Subtle architectural salon alcove motif along top edge */}
      <svg
        viewBox="0 0 800 36"
        fill="none"
        aria-hidden="true"
        focusable="false"
        className="pointer-events-none mb-4 h-6 w-full opacity-55"
      >
        <line x1="0" y1="28" x2="800" y2="28" stroke="#cfc4b0" strokeWidth="1.5" />
        {/* Minimalist editorial bookshelf & warm lamp silhouette */}
        <rect x="16" y="6" width="8" height="22" rx="1" fill="#e3d7c3" stroke="#191918" strokeWidth="1.2" />
        <rect x="26" y="10" width="7" height="18" rx="1" fill="#d97757" fillOpacity="0.35" stroke="#191918" strokeWidth="1.2" />
        <rect x="35" y="8" width="9" height="20" rx="1" fill="#1f6f8b" fillOpacity="0.25" stroke="#191918" strokeWidth="1.2" />
        <path d="M754 28V14M745 14H763L759 6H749L745 14Z" fill="#faece6" stroke="#191918" strokeWidth="1.2" />
      </svg>

      {/* Salon Header */}
      <div className="flex flex-col gap-3 border-b-2 border-[#191918]/15 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#7a6f5d]">
            The Chess Salon · Live Floorplan
          </p>
          <h2
            id="salon-floor-heading"
            className="mt-1 font-book text-2xl font-semibold tracking-tight text-[#191918] sm:text-3xl"
          >
            Pull up a chair or watch a board
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[#5c5346]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#191918]/20 bg-[#fbf8f2] px-3 py-1">
            <span className="h-2 w-2 rounded-full bg-[#3b7a57]" />
            {openHumanSeats} open {openHumanSeats === 1 ? 'seat' : 'seats'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#191918]/20 bg-[#fbf8f2] px-3 py-1">
            <Eye size={12} className="text-[#191918]" />
            {liveHumanMatches} ongoing
          </span>
        </div>
      </div>

      {/* Room Key / Legend for Coach, AI Robot, and Human */}
      <div
        aria-label="Room key for players available in the salon"
        className="mt-5 rounded-2xl border-[1.5px] border-[#191918]/25 bg-[#fbf8f2] p-3.5 sm:px-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#7a6f5d]">
            Room Key
          </span>
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#191918]">
            <li className="flex items-center gap-2">
              <SalonAvatarToken kind="coach" size={26} />
              <span>
                <strong className="font-display font-bold uppercase tracking-tight">Coach</strong>{' '}
                <span className="text-[#6b6255]">· Guided play</span>
              </span>
            </li>
            <li className="flex items-center gap-2">
              <SalonAvatarToken kind="robot" size={26} />
              <span>
                <strong className="font-display font-bold uppercase tracking-tight">AI Robot</strong>{' '}
                <span className="text-[#6b6255]">· Engine match</span>
              </span>
            </li>
            <li className="flex items-center gap-2">
              <SalonAvatarToken kind="human" size={26} />
              <span>
                <strong className="font-display font-bold uppercase tracking-tight">Human</strong>{' '}
                <span className="text-[#6b6255]">· Open or live</span>
              </span>
            </li>
            <li className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block h-4 w-4 rounded-md border-[1.5px] border-dashed border-[#6b665e] bg-[#fbf8f2]"
              />
              <span className="text-[#6b6255]">Open chair to join</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Solo-visitor steering banner when no humans are currently seated */}
      {noHumansPresent && (
        <div className="mt-5 flex flex-col gap-3 rounded-2xl border-2 border-[#d97757]/45 bg-[#fbf8f2] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#faece6] text-[#8c3b20]">
              <Sparkles size={16} />
            </div>
            <div>
              <p className="font-book text-base font-semibold text-[#191918]">
                Arrived solo? Two tables are already waiting for you.
              </p>
              <p className="mt-0.5 text-xs leading-5 text-[#5c5346]">
                No other humans are seated right now — grab the open chair across from the{' '}
                <strong className="text-[#8c3b20]">Coach (Table 01)</strong> for live move advice,
                play the <strong className="text-[#134e63]">Stockfish Robot (Table 02)</strong>, or
                host Table 03 to invite a friend.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Salon Floor Grid of Tables */}
      <ul className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
        {/* TABLE 01: Always-on Coach Study Table */}
        <li
          className={clsx(
            'group flex flex-col justify-between rounded-2xl border-2 border-[#191918] bg-[#fbf8f2] p-4 transition-all hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_#191918]',
            noHumansPresent && 'ring-2 ring-[#d97757]/50',
          )}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#7a6f5d]">
                Table 01 · Study Alcove
              </span>
              <span
                className={clsx(
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ring-1 ring-inset',
                  ROLE_STYLES.coach.badgeClass,
                )}
              >
                Coach · Open Seat
              </span>
            </div>

            <div className="my-2 rounded-xl bg-[#f3ede2] px-2 py-1">
              <OverheadTableIllustration
                accent="coach"
                leftSeat={{ state: 'occupied', kind: 'coach', pieceColor: 'black' }}
                rightSeat={{ state: 'open' }}
              />
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-base font-bold uppercase tracking-tight text-[#191918]">
                Grandmaster Coach
              </h3>
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8c3b20]">
                1 seat open
              </span>
            </div>
            <p className="mt-1 text-xs leading-5 text-[#5c5346]">
              Evaluates your position as you think, reviews your move, and waits until you trigger
              the opponent’s reply.
            </p>
          </div>

          <Link
            to="/coach"
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#191918] bg-[#d97757] px-4 py-2.5 font-display text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-[#c26344]"
          >
            Sit with Coach
            <ArrowRight size={15} />
          </Link>
        </li>

        {/* TABLE 02: Always-on AI Robot Automaton Table */}
        <li
          className={clsx(
            'group flex flex-col justify-between rounded-2xl border-2 border-[#191918] bg-[#fbf8f2] p-4 transition-all hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_#191918]',
            noHumansPresent && 'ring-2 ring-[#1f6f8b]/45',
          )}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#7a6f5d]">
                Table 02 · Automaton Corner
              </span>
              <span
                className={clsx(
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ring-1 ring-inset',
                  ROLE_STYLES.robot.badgeClass,
                )}
              >
                AI Robot · Open Seat
              </span>
            </div>

            <div className="my-2 rounded-xl bg-[#f3ede2] px-2 py-1">
              <OverheadTableIllustration
                accent="robot"
                leftSeat={{ state: 'occupied', kind: 'robot', pieceColor: 'black' }}
                rightSeat={{ state: 'open' }}
              />
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-base font-bold uppercase tracking-tight text-[#191918]">
                Stockfish Robot
              </h3>
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#134e63]">
                1 seat open
              </span>
            </div>
            <p className="mt-1 text-xs leading-5 text-[#5c5346]">
              Instant solo match at your chosen engine level — play Standard Chess, Duck Chess, or
              Duck Decay anytime.
            </p>
          </div>

          <Link
            to="/arena/free"
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#191918] bg-[#1f6f8b] px-4 py-2.5 font-display text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-[#17586f]"
          >
            Play the Robot
            <ArrowRight size={15} />
          </Link>
        </li>

        {/* TABLES 03+: Live & Open Human Tables */}
        {games.map((game, index) => {
          const tableNum = String(index + 3).padStart(2, '0');
          const hostName = game.host?.username || 'Anonymous';
          const joinerName = game.joiner?.username || (game.joiner_id ? 'Challenger' : null);
          const isActive = game.status === 'active' || Boolean(game.joiner_id);
          const isInviteOnly = Boolean(game.noPublicJoin);
          const isOwnTable = Boolean(currentUserId && game.host_id === currentUserId);
          const hostIsWhite = (game.host_color || 'white') === 'white';
          const variantMeta = VARIANTS[game.variant] || VARIANTS.standard;
          const isDuck = game.variant === 'duck' || game.variant === 'duck-decay';
          const moveCount = Math.max(1, Math.floor((Number(game.seq) || 1) / 2));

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

          return (
            <li
              key={game.id}
              className="group flex flex-col justify-between rounded-2xl border-2 border-[#191918] bg-[#fbf8f2] p-4 transition-all hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_#191918]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#7a6f5d]">
                    Table {tableNum} · {variantMeta.pickerLabel || game.variant}
                  </span>

                  {isActive ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f2eb] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#215237] ring-1 ring-inset ring-[#3b7a57]/30">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#2e7d5b]" />
                      Live · Move {moveCount}
                    </span>
                  ) : isInviteOnly ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/80 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-900 ring-1 ring-inset ring-amber-700/25">
                      <Lock size={10} />
                      Invite Only
                    </span>
                  ) : (
                    <span
                      className={clsx(
                        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ring-1 ring-inset',
                        ROLE_STYLES.human.badgeClass,
                      )}
                    >
                      Human · Open Seat
                    </span>
                  )}
                </div>

                <div className="my-2 rounded-xl bg-[#f3ede2] px-2 py-1">
                  <OverheadTableIllustration
                    accent="human"
                    leftSeat={leftSeat}
                    rightSeat={rightSeat}
                    isLive={isActive}
                    isDuck={isDuck}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#191918] bg-white" />
                    <span className="truncate font-display font-bold uppercase tracking-tight text-[#191918]">
                      {whiteLabel}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] font-bold uppercase text-[#8a7f6d]">vs</span>
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-display font-bold uppercase tracking-tight text-[#191918]">
                      {blackLabel}
                    </span>
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#191918]" />
                  </div>
                </div>

                <p className="mt-1.5 text-xs leading-5 text-[#5c5346]">
                  {isActive
                    ? 'Two humans playing live — pull up a spectator view to watch moves in real time.'
                    : isInviteOnly
                      ? `${hostName} reserved the opposite chair for an invite link, but spectators can watch.`
                      : `${hostName} is waiting at the board for a challenger — sit down to play or watch.`}
                </p>
              </div>

              <div className="mt-4 flex items-center gap-2">
                {isOwnTable ? (
                  <>
                    <Link
                      to={playHref}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#191918] bg-[#191918] px-3 py-2.5 font-display text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-[#3b7a57]"
                    >
                      Open Board
                    </Link>
                    {!isActive && onCancel && (
                      <button
                        type="button"
                        onClick={() => onCancel(game)}
                        className="inline-flex items-center justify-center rounded-xl border-2 border-red-300 bg-white px-3 py-2.5 font-display text-xs font-bold uppercase tracking-widest text-red-700 transition-colors hover:bg-red-50"
                      >
                        Close
                      </button>
                    )}
                  </>
                ) : isActive || isInviteOnly ? (
                  <Link
                    to={watchHref}
                    aria-label={`Watch ${hostName}'s ${variantMeta.pickerLabel || 'chess'} table`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#191918] bg-[#fbf8f2] px-4 py-2.5 font-display text-xs font-bold uppercase tracking-widest text-[#191918] transition-colors hover:bg-[#ebe3d3]"
                  >
                    <Eye size={15} />
                    {isActive ? 'Watch Live Match' : 'Watch Table'}
                  </Link>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onJoin?.(game)}
                      aria-label={`Sit and play against ${hostName}`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#191918] bg-[#3b7a57] px-3.5 py-2.5 font-display text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-[#2d6144]"
                    >
                      Sit & Play
                      <ArrowRight size={14} />
                    </button>
                    <Link
                      to={watchHref}
                      aria-label={`Watch ${hostName}'s open table`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#191918] bg-[#fbf8f2] px-3 py-2.5 font-display text-xs font-bold uppercase tracking-widest text-[#191918] transition-colors hover:bg-[#ebe3d3]"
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

        {/* Always-present Empty Club Table inviting visitors to host a new match */}
        <li className="flex flex-col justify-between rounded-2xl border-2 border-dashed border-[#8a7f6d] bg-[#fbf8f2]/70 p-4 transition-colors hover:border-[#191918] hover:bg-[#fbf8f2]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#7a6f5d]">
                Table {emptyClubTableNum} · Empty Board
              </span>
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#7a6f5d]">
                2 chairs free
              </span>
            </div>

            <div className="my-2 rounded-xl bg-[#f3ede2]/75 px-2 py-1">
              <OverheadTableIllustration
                accent="human"
                leftSeat={{ state: 'open' }}
                rightSeat={{ state: 'open' }}
              />
            </div>

            <h3 className="font-display text-base font-bold uppercase tracking-tight text-[#191918]">
              Open a Human Table
            </h3>
            <p className="mt-1 text-xs leading-5 text-[#5c5346]">
              Host a public board in the salon, or opt out of public joining so only a friend with
              your invite link can take the seat.
            </p>
          </div>

          <button
            type="button"
            onClick={onFocusHostForm}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#191918] bg-white px-4 py-2.5 font-display text-xs font-bold uppercase tracking-widest text-[#191918] transition-colors hover:bg-[#191918] hover:text-white"
          >
            <Plus size={15} />
            Host This Table
          </button>
        </li>
      </ul>
    </section>
  );
}
