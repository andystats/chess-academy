import { useState } from 'react';
import clsx from 'clsx';
import { Link2, RefreshCw, RotateCcw, Flag, ArrowUp, Wrench, Eye, Lock } from 'lucide-react';
import { CapturedPieces, MoveList, pairMoves, resultText } from './gamePanelParts.jsx';
import ChatBox from './ChatBox.jsx';
import { VARIANTS } from '../online/rules.js';

// Control panel for an online game: a compact header + connection/turn status, captured pieces, a
// move list, and the chat box.

// Each online history entry is one player's completed turn — an OBJECT {pieceMove, san, duck}, not
// a SAN string — so the move list always needs this formatter (rendering the raw entry crashes React).
function moveLabel(entry) {
  if (!entry) return '';
  if (entry.repair) return `⚒${entry.repair}`; // a Duck Prime repair turn (no piece move)
  if (entry.lift) return `${entry.san} 🦆⤴`; // duck lifted off the board instead of placed
  return entry.duck ? `${entry.san} 🦆${entry.duck}` : entry.san;
}

function statusText(game) {
  const {
    connection,
    result,
    currentTurn,
    selfColor,
    phase,
    isHost,
    repairMode,
    canLiftDuck,
    isSpectator,
    playersMeta,
  } = game;
  if (result) return resultText(result);
  if (connection.status === 'unconfigured') return 'Online play is not configured';
  if (connection.status === 'connecting') return 'Connecting…';
  if (connection.status === 'reconnecting') return 'Reconnecting…';
  if (connection.status === 'error') return 'Connection lost — try Resync';
  if (isSpectator) {
    if (playersMeta?.status === 'waiting') return 'Table open — waiting for challenger';
    return currentTurn === 'black' ? 'Black to move' : 'White to move';
  }
  if (isHost && connection.hostPresent) return 'Game already open in another tab';
  if (connection.seatTaken) return 'Seat taken — watching as spectator';
  if (!connection.synced || !connection.liveSynced) return 'Waiting for host…';
  if (!connection.peerPresent) return 'Waiting for opponent…';
  const myTurn = currentTurn === selfColor;
  if (repairMode && myTurn) return 'Pick a square to repair ⚒';
  if (phase === 'duck' && myTurn) return canLiftDuck ? 'Place the duck 🦆 or Lift it' : 'Place the duck 🦆';
  return myTurn ? 'Your move' : "Opponent's move";
}

function buildShareUrl(game) {
  try {
    const url = new URL(window.location.href);
    if (game.isSpectator) {
      url.searchParams.set('watch', '1');
      url.searchParams.delete('invite');
    } else {
      url.searchParams.delete('watch');
      if (game.inviteKey) {
        url.searchParams.set('invite', game.inviteKey);
      }
    }
    return url.toString();
  } catch {
    return window.location.href;
  }
}

export default function OnlineGamePanel({ game }) {
  const [showCopySuccess, setShowCopySuccess] = useState(false);

  const copyLink = () => {
    navigator.clipboard.writeText(buildShareUrl(game));
    setShowCopySuccess(true);
    setTimeout(() => setShowCopySuccess(false), 2000);
  };

  const status = game.connection.status;
  const pairs = pairMoves(game.history, moveLabel);
  const watchingReadOnly = Boolean(game.isSpectator || game.connection.seatTaken);

  let copyLabel = 'Copy Link';
  if (showCopySuccess) {
    copyLabel = 'Link Copied!';
  } else if (game.isSpectator) {
    copyLabel = 'Copy Watch Link';
  } else if (game.inviteKey) {
    copyLabel = 'Copy Invite Link';
  }

  return (
    <div className="flex h-full flex-col gap-6 p-4 lg:p-0">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold uppercase tracking-tight">
            {VARIANTS[game.variant]?.label}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest">
            <div
              className={clsx('h-2 w-2 rounded-full', {
                'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]': status === 'connected',
                'bg-yellow-500': status === 'connecting' || status === 'reconnecting',
                'bg-red-500': status === 'error' || status === 'unconfigured',
              })}
            />
            <span className="text-gray-500">{status}</span>
            {game.spectatorCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-inset ring-amber-700/20">
                <Eye size={11} />
                {game.spectatorCount} watching
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={copyLink}
          className="group flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-gray-400 transition-colors hover:text-brand-600"
        >
          {copyLabel}
          <Link2 size={14} className="transition-transform group-hover:rotate-12" />
        </button>
      </div>

      {game.playersMeta && (
        <div className="grid grid-cols-2 gap-2 rounded-xl border-2 border-gray-200 bg-accent-paper px-3 py-2.5 text-xs">
          <div className="flex items-center gap-2 truncate">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-gray-400 bg-white" />
            <span className="truncate font-display font-bold uppercase tracking-tight text-foreground">
              {game.playersMeta.white || 'Open seat'}
            </span>
          </div>
          <div className="flex items-center gap-2 truncate">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-gray-900" />
            <span className="truncate font-display font-bold uppercase tracking-tight text-foreground">
              {game.playersMeta.black || 'Open seat'}
            </span>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1 border-b-3 border-foreground pb-4">
        <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-gray-400">
          Turn status
        </p>
        <p className="font-display text-2xl font-bold uppercase tracking-tight">
          {statusText(game)}
        </p>
        {game.isSpectator && (
          <p className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-amber-900 ring-1 ring-inset ring-amber-700/20">
            {game.inviteRequired ? <Lock size={11} /> : <Eye size={11} />}
            {game.inviteRequired ? 'Invite-only table · Watching live' : 'Spectating live match'}
          </p>
        )}
        {!game.isSpectator && game.connection.seatTaken && (
          <p className="mt-1 text-xs font-bold text-red-500 underline decoration-red-500/30 underline-offset-2">
            SPECTATOR MODE (Seat Claimed)
          </p>
        )}
      </div>

      {game.primeEnabled && game.charges && (
        <div className="flex flex-col gap-2 border-b-3 border-foreground pb-4">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-gray-400">
            Prime charges (lift / repair)
          </p>
          <div className="flex items-center gap-5 font-display text-xl font-bold uppercase tracking-tight">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full border border-gray-300 bg-white" />
              {game.charges.white}
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-gray-900" />
              {game.charges.black}
            </span>
          </div>
        </div>
      )}

      <div className="flex-1 space-y-6 overflow-y-auto pr-1">
        {!game.isSpectator &&
          !game.result &&
          status === 'connected' &&
          game.connection.synced &&
          !game.connection.peerPresent && (
            <p className="text-xs leading-5 text-gray-500">
              {game.serverAuthoritative
                ? 'Your opponent isn’t active right now — turns are saved on the server so you can play your move anytime, or share the invite link above.'
                : 'Your opponent isn’t connected right now. Keep this tab open — the game resumes the moment they return — or re-send them the invite link above.'}
            </p>
          )}
        {game.isSpectator && !game.result && game.playersMeta?.status === 'waiting' && (
          <p className="text-xs leading-5 text-gray-500">
            You are watching an open table without claiming the seat. Moves will stream live as soon
            as a challenger sits down.
          </p>
        )}
        <CapturedPieces captured={game.captured} />
        <ChatBox
          messages={game.messages}
          onSend={game.sendChat}
          selfColor={game.selfColor}
          readOnly={watchingReadOnly}
        />
      </div>

      {pairs.length > 0 && (
        <details className="group border-t-3 border-foreground pt-4" open>
          <summary className="flex cursor-pointer list-none items-center justify-between font-mono text-[10px] font-bold uppercase tracking-widest text-gray-400 hover:text-foreground">
            Move history
            <span className="transition-transform group-open:rotate-180">↓</span>
          </summary>
          <MoveList pairs={pairs} className="max-h-40 px-3 pb-3" columnClassName="w-24" />
        </details>
      )}

      <div className="flex flex-wrap items-center gap-2 text-left">
        <button type="button" onClick={game.resync} className="tao-btn-ghost text-sm">
          <RefreshCw size={16} /> Resync
        </button>
        <button type="button" onClick={game.flipBoard} className="tao-btn-ghost text-sm">
          <RotateCcw size={16} /> Flip
        </button>
        {game.canLiftDuck && !watchingReadOnly && (
          <button type="button" onClick={game.liftDuck} className="tao-btn-ghost text-sm">
            <ArrowUp size={16} /> Lift duck
          </button>
        )}
        {!watchingReadOnly &&
          game.primeEnabled &&
          !game.result &&
          game.currentTurn === game.selfColor &&
          game.phase === 'piece' && (
            <button
              type="button"
              onClick={game.toggleRepairMode}
              disabled={!game.repairMode && game.repairTargets.length === 0}
              className={clsx(
                'tao-btn-ghost text-sm',
                game.repairMode && 'bg-brand-50 text-brand-700',
                !game.repairMode && game.repairTargets.length === 0 && 'opacity-40',
              )}
            >
              <Wrench size={16} /> {game.repairMode ? 'Cancel repair' : 'Repair square'}
            </button>
          )}
        {!watchingReadOnly && !game.result && (
          <button type="button" onClick={game.resign} className="tao-btn-ghost text-sm">
            <Flag size={16} /> Resign
          </button>
        )}
        {!watchingReadOnly && game.isHost && (
          <button type="button" onClick={game.newGame} className="tao-btn-ghost text-sm">
            New game
          </button>
        )}
      </div>
    </div>
  );
}
