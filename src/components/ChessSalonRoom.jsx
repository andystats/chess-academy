import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowRight, Eye, Lock, Plus } from 'lucide-react';
import { VARIANTS } from '../online/rules.js';

const ROLE_STYLES = {
  coach: {
    fill: '#d97757', // Warm terracotta spot accent
    soft: '#fff5f0',
    stroke: '#1a1a1a',
    dotClass: 'bg-[#d97757]',
    label: 'Coach',
  },
  robot: {
    fill: '#0077a8', // Brand slate-cyan spot accent
    soft: '#f0f8fc',
    stroke: '#1a1a1a',
    dotClass: 'bg-[#0077a8]',
    label: 'AI Robot',
  },
  human: {
    fill: '#2f7a57', // Clean sage spot accent
    soft: '#f1f8f4',
    stroke: '#1a1a1a',
    dotClass: 'bg-[#2f7a57]',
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
 * Clean ink-on-white editorial character token used in the Room Key and at tables.
 */
export function SalonAvatarToken({ kind, size = 28, className = '' }) {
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
        fill="#ffffff"
        stroke={palette.stroke}
        strokeWidth="1.6"
      />
      {kind === 'coach' && (
        <g stroke={palette.stroke} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 33.2C11.7 27.8 15.2 25.6 20 25.6C24.8 25.6 28.3 27.8 30 33.2" fill={palette.fill} />
          <circle cx="20" cy="15.8" r="6" fill="#ffffff" />
          <circle cx="17.8" cy="15.8" r="1.8" fill="#ffffff" />
          <circle cx="22.2" cy="15.8" r="1.8" fill="#ffffff" />
          <path d="M19.6 15.8H20.4" />
          <path d="M13.6 12.4C15.4 9.7 24.6 9.7 26.4 12.4Z" fill={palette.fill} />
        </g>
      )}
      {kind === 'robot' && (
        <g stroke={palette.stroke} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10.5 33.2C12 28.2 15.3 26 20 26C24.7 26 28 28.2 29.5 33.2" fill={palette.fill} />
          <line x1="20" y1="7" x2="20" y2="10.6" />
          <circle cx="20" cy="6" r="1.5" fill={palette.fill} />
          <rect x="13.2" y="10.6" width="13.6" height="11.2" rx="3" fill="#ffffff" />
          <circle cx="17.3" cy="16" r="1.3" fill={palette.fill} />
          <circle cx="22.7" cy="16" r="1.3" fill={palette.fill} />
          <line x1="17.2" y1="19" x2="22.8" y2="19" />
        </g>
      )}
      {kind === 'human' && (
        <g stroke={palette.stroke} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10.2 33.2C12 28 15.4 25.6 20 25.6C24.6 25.6 28 28 29.8 33.2" fill={palette.fill} />
          <circle cx="20" cy="15.6" r="5.9" fill="#ffffff" />
          <path d="M14.5 14.3C15.7 10.9 22.7 10.1 25.4 13.6" />
          <circle cx="18" cy="16" r="0.75" fill={palette.stroke} />
          <circle cx="22" cy="16" r="0.75" fill={palette.stroke} />
        </g>
      )}
    </svg>
  );
}

/**
 * Single overhead chair + optional seated avatar on pure white.
 */
function OverheadSeat({ side, seat }) {
  const isLeft = side === 'left';
  const chairX = isLeft ? 20 : 186;
  const backX = isLeft ? 15 : 219;
  const avatarCx = isLeft ? 38 : 202;
  const pipCx = isLeft ? 55 : 185;

  if (seat.state === 'open') {
    return (
      <g>
        <rect
          x={chairX}
          y="38"
          width="34"
          height="44"
          rx="8"
          fill="#ffffff"
          stroke="#9ca3af"
          strokeWidth="1.4"
          strokeDasharray="3.5 3"
        />
        <line
          x1={backX}
          y1="44"
          x2={backX}
          y2="76"
          stroke="#9ca3af"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line x1={avatarCx - 3.5} y1="60" x2={avatarCx + 3.5} y2="60" stroke="#9ca3af" strokeWidth="1.4" strokeLinecap="round" />
        <line x1={avatarCx} y1="56.5" x2={avatarCx} y2="63.5" stroke="#9ca3af" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    );
  }

  if (seat.state === 'reserved') {
    return (
      <g>
        <rect
          x={chairX}
          y="38"
          width="34"
          height="44"
          rx="8"
          fill="#f9fafb"
          stroke="#9ca3af"
          strokeWidth="1.4"
          strokeDasharray="2 2.5"
        />
        <rect
          x={avatarCx - 5.5}
          y="57.5"
          width="11"
          height="8.5"
          rx="1.8"
          fill="#ffffff"
          stroke="#4b5563"
          strokeWidth="1.35"
        />
        <path
          d={`M${avatarCx - 3.2} 57.5V55.2C${avatarCx - 3.2} 53.3 ${avatarCx + 3.2} 53.3 ${avatarCx + 3.2} 55.2V57.5`}
          stroke="#4b5563"
          strokeWidth="1.35"
          fill="none"
        />
      </g>
    );
  }

  const palette = ROLE_STYLES[seat.kind] || ROLE_STYLES.human;

  return (
    <g>
      <rect
        x={chairX}
        y="36"
        width="36"
        height="48"
        rx="9"
        fill="#f9fafb"
        stroke="#1a1a1a"
        strokeWidth="1.5"
      />
      <line
        x1={backX}
        y1="42"
        x2={backX}
        y2="78"
        stroke="#1a1a1a"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle
        cx={avatarCx}
        cy="60"
        r="14.5"
        fill={palette.fill}
        stroke="#1a1a1a"
        strokeWidth="1.55"
      />
      {seat.kind === 'coach' && (
        <g stroke="#1a1a1a" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx={avatarCx} cy="60" r="6.8" fill="#ffffff" />
          <circle cx={avatarCx - 2.3} cy="60" r="1.9" fill="#ffffff" />
          <circle cx={avatarCx + 2.3} cy="60" r="1.9" fill="#ffffff" />
          <line x1={avatarCx - 0.4} y1="60" x2={avatarCx + 0.4} y2="60" />
        </g>
      )}
      {seat.kind === 'robot' && (
        <g stroke="#1a1a1a" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <rect x={avatarCx - 6} y="54.2" width="12" height="11" rx="2.6" fill="#ffffff" />
          <circle cx={avatarCx - 2.3} cy="59.5" r="1.2" fill={palette.fill} />
          <circle cx={avatarCx + 2.3} cy="59.5" r="1.2" fill={palette.fill} />
          <line x1={avatarCx} y1="50.5" x2={avatarCx} y2="54.2" />
        </g>
      )}
      {seat.kind === 'human' && (
        <g stroke="#1a1a1a" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx={avatarCx} cy="60" r="6.5" fill="#ffffff" />
          <path d={`M${avatarCx - 4.6} 58.2C${avatarCx - 2.6} 55 ${avatarCx + 2.8} 54.8 ${avatarCx + 4.8} 57.8`} />
          <circle cx={avatarCx - 1.9} cy="60.4" r="0.75" fill="#1a1a1a" />
          <circle cx={avatarCx + 1.9} cy="60.4" r="0.75" fill="#1a1a1a" />
        </g>
      )}
      {seat.pieceColor && (
        <circle
          cx={pipCx}
          cy="60"
          r="3.8"
          fill={seat.pieceColor === 'white' ? '#ffffff' : '#1a1a1a'}
          stroke="#1a1a1a"
          strokeWidth="1.3"
        />
      )}
    </g>
  );
}

/**
 * Clean architectural ink line-drawing of an overhead chess table on pure white.
 */
function OverheadTableIllustration({ leftSeat, rightSeat, accent = 'human', isLive = false, isDuck = false }) {
  return (
    <svg
      viewBox="0 0 240 118"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="h-24 w-full select-none"
    >
      <OverheadSeat side="left" seat={leftSeat} />
      <OverheadSeat side="right" seat={rightSeat} />

      {/* Crisp white editorial table surface */}
      <rect
        x="74"
        y="16"
        width="92"
        height="88"
        rx="14"
        fill="#ffffff"
        stroke="#1a1a1a"
        strokeWidth="1.65"
      />
      <rect
        x="79"
        y="21"
        width="82"
        height="78"
        rx="10"
        fill="#ffffff"
        stroke="#e5e7eb"
        strokeWidth="1"
      />

      {/* Minimalist 4x4 inlaid chessboard */}
      <g transform="translate(94, 34)">
        <rect x="0" y="0" width="52" height="52" fill="#ffffff" stroke="#1a1a1a" strokeWidth="1.4" />
        {[0, 1, 2, 3].map((row) =>
          [0, 1, 2, 3].map((col) =>
            (row + col) % 2 === 1 ? (
              <rect
                key={`${row}-${col}`}
                x={2 + col * 12}
                y={2 + row * 12}
                width="12"
                height="12"
                fill="#e5e7eb"
              />
            ) : null,
          ),
        )}
        <circle cx="14" cy="38" r="3" fill="#ffffff" stroke="#1a1a1a" strokeWidth="1.25" />
        <circle cx="26" cy="26" r="3" fill="#ffffff" stroke="#1a1a1a" strokeWidth="1.25" />
        <circle cx="26" cy="14" r="3" fill="#1a1a1a" />
        <circle cx="38" cy="26" r="3" fill="#1a1a1a" />
        {isDuck && (
          <circle cx="38" cy="38" r="3.2" fill="#f59e0b" stroke="#1a1a1a" strokeWidth="1.15" />
        )}
      </g>

      {/* Subtle line-art tabletop cue */}
      {accent === 'coach' && (
        <rect x="83" y="24" width="8" height="10" rx="1" fill="#fff5f0" stroke="#1a1a1a" strokeWidth="1.15" />
      )}
      {(accent === 'robot' || isLive) && (
        <g stroke="#1a1a1a" strokeWidth="1.15">
          <rect x="110" y="23" width="20" height="6.5" rx="1.5" fill="#ffffff" />
          <line x1="120" y1="23" x2="120" y2="29.5" />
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
      {/* Clean Single Header + Inline Room Key on Pure White */}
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
              <SalonAvatarToken kind="coach" size={24} />
              <span className="font-semibold text-foreground">Coach</span>
            </li>
            <li className="flex items-center gap-1.5">
              <SalonAvatarToken kind="robot" size={24} />
              <span className="font-semibold text-foreground">AI Robot</span>
            </li>
            <li className="flex items-center gap-1.5">
              <SalonAvatarToken kind="human" size={24} />
              <span className="font-semibold text-foreground">Human</span>
            </li>
            <li className="flex items-center gap-1.5 text-gray-500">
              <span
                aria-hidden="true"
                className="inline-block h-3.5 w-3.5 rounded-sm border border-dashed border-gray-400 bg-white"
              />
              <span>Open chair</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Quiet, clean solo-visitor line when no humans are seated */}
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
        {/* TABLE 01: Coach */}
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

        {/* TABLE 02: AI Robot */}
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

        {/* TABLES 03+: Human Tables */}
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
              className="flex flex-col justify-between border-2 border-gray-200 bg-white p-4 transition-colors hover:border-foreground"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    Table {tableNum} · {variantMeta.pickerLabel || game.variant}
                  </span>

                  {isActive ? (
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#2f7a57]">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#2f7a57]" />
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
                    isDuck={isDuck}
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

        {/* Clean Empty Table Card */}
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
