// Server-authoritative online game controller backed by Vercel Serverless Function `/api/online`
// + Upstash Redis. Exposes the exact same game-object contract as `useOnlineGame.js` so
// `EngineGameView` and `OnlineGamePanel` work identically across Standard, Duck Chess, and Duck Decay.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { opposite } from '../lesson/moves.js';
import { randomId } from '../lib/ids.js';
import { useBoardInput } from '../components/useBoardInput.js';
import { loadSnapshot, saveSnapshot } from './localSnapshot.js';
import { createVariantGame, lastMoveOf } from './rules.js';
import {
  createVercelMatch,
  fetchVercelGameState,
  postVercelChat,
  postVercelMove,
  postVercelNewGame,
  postVercelResign,
} from './vercelOnlineApi.js';

const WAIT_POLL_MS = 1300; // responsive turn polling while waiting for opponent
const OWN_TURN_POLL_MS = 3800; // relaxed heartbeat for chat & presence during own turn

function sanitizeResult(result) {
  if (!result || typeof result !== 'object') return null;
  if (!['white', 'black', 'draw'].includes(result.winner)) return null;
  return {
    winner: result.winner,
    reason: typeof result.reason === 'string' ? result.reason.slice(0, 60) : 'Resigned',
  };
}

function snapshotView(game) {
  const phase = game.phase();
  return {
    fen: game.boardFen(),
    currentTurn: game.turnColor(),
    phase,
    duckSquare: game.duckSquare(),
    history: game.history(),
    captured: game.captured(),
    result: game.result(),
    lastMove: lastMoveOf(game),
    decaySquares: game.decaySquares?.() ?? [],
    decayLevels: game.decayLevels?.() ?? {},
    breakHits: game.breakHitsValue?.() ?? null,
    brokenSquares: game.brokenSquares?.() ?? [],
    primeEnabled: game.primeEnabled?.() ?? false,
    charges: game.chargesLeft?.() ?? null,
    chargeAllotment: game.chargeAllotment?.() ?? null,
  };
}

function extractPlayersMeta(serverGame, fallbackHostColor = 'white') {
  if (!serverGame) return null;
  const hColor = serverGame.host_color || fallbackHostColor;
  const hostName = serverGame.host?.username || 'Host';
  const joinerName = serverGame.joiner?.username || (serverGame.joiner_id ? 'Challenger' : null);
  return {
    white: hColor === 'white' ? hostName : joinerName,
    black: hColor === 'black' ? hostName : joinerName,
    status: serverGame.status || 'waiting',
    noPublicJoin: Boolean(serverGame.noPublicJoin),
  };
}

export function useVercelOnlineGame({
  gameId,
  variant,
  variantOptions = {},
  selfColor,
  isHost,
  hostColor,
  selfId,
  initialServerGame = null,
  initialSeatTaken = false,
  isSpectator: initialIsSpectator = false,
  inviteRequired = false,
  inviteKey = '',
}) {
  const gameRef = useRef(null);
  const seqRef = useRef(0);
  const epochRef = useRef(0);
  const pendingPieceMoveRef = useRef(null);
  const resignedRef = useRef(null);
  const inFlightMoveRef = useRef(false);

  if (gameRef.current === null) {
    if (initialServerGame?.state) {
      try {
        gameRef.current = createVariantGame(
          initialServerGame.variant || variant,
          initialServerGame.state,
        );
        seqRef.current = Number(initialServerGame.seq) || 1;
        epochRef.current = Number(initialServerGame.epoch) || 0;
        resignedRef.current = sanitizeResult(initialServerGame.result);
      } catch {
        gameRef.current = null;
      }
    }
    if (gameRef.current === null) {
      const persisted = loadSnapshot(gameId);
      if (persisted?.state) {
        try {
          gameRef.current = createVariantGame(persisted.variant || variant, persisted.state);
          seqRef.current = Number(persisted.seq) || 0;
          epochRef.current = Number(persisted.epoch) || 0;
          resignedRef.current = sanitizeResult(persisted.result);
        } catch {
          gameRef.current = null;
        }
      }
    }
    if (gameRef.current === null) {
      gameRef.current = createVariantGame(variant, undefined, variantOptions);
    }
  }

  const composeView = useCallback(() => {
    const next = snapshotView(gameRef.current);
    if (!next.result && resignedRef.current) next.result = resignedRef.current;
    return next;
  }, []);

  const [view, setView] = useState(composeView);
  const [orientation, setOrientation] = useState(selfColor);
  const [connStatus, setConnStatus] = useState('connecting');
  const [synced, setSynced] = useState(Boolean(initialServerGame));
  const [seatTaken, setSeatTaken] = useState(initialSeatTaken);
  const [peerPresent, setPeerPresent] = useState(false);
  const [duplicateHostTab, setDuplicateHostTab] = useState(false);
  const [repairMode, setRepairMode] = useState(false);
  const [messages, setMessages] = useState([]);
  const [spectatorCount, setSpectatorCount] = useState(0);
  const [playersMeta, setPlayersMeta] = useState(() =>
    extractPlayersMeta(initialServerGame, hostColor),
  );

  const effectiveSpectator = Boolean(initialIsSpectator || seatTaken);

  const syncView = useCallback(() => {
    setView(composeView());
  }, [composeView]);

  const adoptServerGame = useCallback(
    (serverGame, { force = false } = {}) => {
      if (!serverGame || typeof serverGame.state !== 'string' || !serverGame.state) return;
      setPlayersMeta(extractPlayersMeta(serverGame, hostColor));

      const epoch = Number(serverGame.epoch) || 0;
      const seq = Number(serverGame.seq) || 0;
      const isNewer =
        force ||
        epoch > epochRef.current ||
        (epoch === epochRef.current && seq > seqRef.current) ||
        !synced;

      if (initialIsSpectator) {
        setSeatTaken(false);
      } else if (serverGame.players && typeof serverGame.players === 'object') {
        const claimed = serverGame.players[selfColor];
        setSeatTaken(claimed != null && claimed !== selfId);
      }

      if (!isNewer) return;

      let parsed;
      try {
        parsed = createVariantGame(serverGame.variant || variant, serverGame.state);
      } catch {
        return;
      }

      epochRef.current = epoch;
      seqRef.current = seq;
      pendingPieceMoveRef.current = null;
      setRepairMode(false);
      resignedRef.current = sanitizeResult(serverGame.result);
      gameRef.current = parsed;
      saveSnapshot(gameId, {
        epoch,
        seq,
        variant: serverGame.variant || variant,
        hostColor: serverGame.host_color || hostColor,
        players: serverGame.players || {},
        state: serverGame.state,
        result: resignedRef.current,
      });
      setSynced(true);
      syncView();
    },
    [variant, hostColor, selfColor, selfId, gameId, synced, syncView, initialIsSpectator],
  );

  const pullState = useCallback(async () => {
    try {
      const data = await fetchVercelGameState({
        gameId,
        playerId: selfId,
        isHost: isHost && !effectiveSpectator,
        isSpectator: effectiveSpectator,
      });
      if (!data.configured) {
        setConnStatus('unconfigured');
        return;
      }
      if (data.forbidden) {
        setConnStatus('error');
        return;
      }
      if (!data.found) {
        // Direct invite-only game created locally: initialize on server if we are host
        if (isHost && !effectiveSpectator) {
          const created = await createVercelMatch({
            playerId: selfId,
            username: 'Host',
            variant,
            hostColor,
            variantOptions,
            gameId,
            listed: false,
          });
          adoptServerGame(created, { force: true });
          setConnStatus('connected');
        } else {
          setConnStatus('connecting');
        }
        return;
      }

      setConnStatus('connected');
      if (!inFlightMoveRef.current) {
        adoptServerGame(data.game);
      }
      if (Array.isArray(data.chat)) {
        setMessages(data.chat);
      }
      setSpectatorCount(Number(data.spectatorCount) || 0);
      const activePeers = (data.activePlayerIds || []).filter((id) => id !== selfId);
      setPeerPresent(activePeers.length > 0);
      const otherHosts = (data.hostActiveIds || []).filter((id) => id !== selfId);
      setDuplicateHostTab(isHost && !effectiveSpectator && otherHosts.length > 0);
    } catch {
      setConnStatus((prev) => (prev === 'connected' ? 'reconnecting' : 'error'));
    }
  }, [
    gameId,
    selfId,
    isHost,
    effectiveSpectator,
    variant,
    hostColor,
    variantOptions,
    adoptServerGame,
  ]);

  const isMyTurn = view.currentTurn === selfColor;

  useEffect(() => {
    let cancelled = false;
    let timerId = null;

    const tick = async () => {
      if (cancelled) return;
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        await pullState();
      }
      if (cancelled) return;
      const delay =
        effectiveSpectator || !isMyTurn || !peerPresent ? WAIT_POLL_MS : OWN_TURN_POLL_MS;
      timerId = setTimeout(tick, delay);
    };

    tick();

    const onWake = () => {
      if (document.visibilityState === 'visible') {
        pullState();
      }
    };
    const onOnline = () => pullState();

    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('online', onOnline);
    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('online', onOnline);
    };
  }, [pullState, isMyTurn, peerPresent, effectiveSpectator]);

  const canMovePiece =
    !effectiveSpectator &&
    connStatus === 'connected' &&
    synced &&
    !seatTaken &&
    isMyTurn &&
    view.phase === 'piece' &&
    !view.result;

  const canLiftDuck =
    !effectiveSpectator &&
    view.phase === 'duck' &&
    isMyTurn &&
    !view.result &&
    view.primeEnabled &&
    view.charges?.[selfColor] > 0 &&
    Boolean(view.duckSquare);

  const repairTargets = useMemo(
    () =>
      !effectiveSpectator &&
      view.primeEnabled &&
      isMyTurn &&
      view.phase === 'piece' &&
      !view.result &&
      view.charges?.[selfColor] > 0
        ? [...view.decaySquares, ...view.brokenSquares]
        : [],
    [
      effectiveSpectator,
      view.primeEnabled,
      isMyTurn,
      view.phase,
      view.result,
      view.charges,
      view.decaySquares,
      view.brokenSquares,
      selfColor,
    ],
  );

  const submitIntent = useCallback(
    async (intent) => {
      inFlightMoveRef.current = true;
      try {
        const payload = inviteKey ? { ...intent, inviteKey } : intent;
        const res = await postVercelMove({ gameId, playerId: selfId, intent: payload });
        if (res?.game) {
          adoptServerGame(res.game, { force: true });
        }
      } catch {
        // Pull authoritative server board to heal optimistic state if network failed
        await pullState();
      } finally {
        inFlightMoveRef.current = false;
      }
    },
    [gameId, selfId, inviteKey, adoptServerGame, pullState],
  );

  const commitTurn = useCallback(
    (duckSquare) => {
      const pieceMove = pendingPieceMoveRef.current;
      pendingPieceMoveRef.current = null;
      syncView();
      submitIntent({ by: selfId, pieceMove, duckSquare });
    },
    [selfId, syncView, submitIntent],
  );

  const playPieceMove = useCallback(
    (move) => {
      if (!canMovePiece) return false;
      const game = gameRef.current;
      const res = game.movePiece(move);
      if (!res.ok) return false;
      pendingPieceMoveRef.current = move;
      if (game.phase() === 'duck' && !game.result()) {
        syncView();
        return true;
      }
      commitTurn(null);
      return true;
    },
    [canMovePiece, syncView, commitTurn],
  );

  const liftDuck = useCallback(() => {
    if (!canLiftDuck || !gameRef.current.liftDuck().ok) return;
    const pieceMove = pendingPieceMoveRef.current;
    pendingPieceMoveRef.current = null;
    syncView();
    submitIntent({ by: selfId, pieceMove, duckSquare: null, prime: { action: 'lift' } });
  }, [canLiftDuck, selfId, syncView, submitIntent]);

  const repairSquare = useCallback(
    (square) => {
      if (!repairTargets.includes(square) || !gameRef.current.repairSquare(square).ok) return;
      pendingPieceMoveRef.current = null;
      setRepairMode(false);
      syncView();
      submitIntent({
        by: selfId,
        pieceMove: null,
        duckSquare: null,
        prime: { action: 'repair', square },
      });
    },
    [repairTargets, selfId, syncView, submitIntent],
  );

  const toggleRepairMode = useCallback(() => setRepairMode((on) => !on), []);

  const {
    selectedSquare,
    legalTargets,
    promotionTarget,
    onPieceDrop,
    onPromotionPieceSelect,
    onSquareClick: onBaseSquareClick,
  } = useBoardInput({
    fen: view.fen,
    canMove: canMovePiece,
    attemptMove: playPieceMove,
    listTargets: (square) => gameRef.current.legalPieceTargets(square),
  });

  const onSquareClick = useCallback(
    (square) => {
      if (effectiveSpectator) return;
      const game = gameRef.current;
      if (repairMode && repairTargets.includes(square)) {
        repairSquare(square);
        return;
      }
      if (view.phase === 'duck' && isMyTurn && !view.result) {
        if (game.legalDuckTargets().includes(square) && game.placeDuck(square).ok) {
          commitTurn(square);
        }
        return;
      }
      onBaseSquareClick(square);
    },
    [
      effectiveSpectator,
      repairMode,
      repairTargets,
      repairSquare,
      view.phase,
      view.result,
      isMyTurn,
      commitTurn,
      onBaseSquareClick,
    ],
  );

  const resign = useCallback(async () => {
    if (effectiveSpectator || resignedRef.current || gameRef.current.result()) return;
    try {
      const updated = await postVercelResign({ gameId, playerId: selfId });
      adoptServerGame(updated, { force: true });
    } catch {
      await pullState();
    }
  }, [effectiveSpectator, gameId, selfId, adoptServerGame, pullState]);

  const newGame = useCallback(async () => {
    if (!isHost || effectiveSpectator) return;
    try {
      const updated = await postVercelNewGame({ gameId, playerId: selfId });
      setOrientation(selfColor);
      adoptServerGame(updated, { force: true });
    } catch {
      await pullState();
    }
  }, [isHost, effectiveSpectator, gameId, selfId, selfColor, adoptServerGame, pullState]);

  const flipBoard = useCallback(() => setOrientation(opposite), []);

  const resync = useCallback(() => {
    pullState();
  }, [pullState]);

  const sendChat = useCallback(
    async (text) => {
      if (effectiveSpectator) return;
      const trimmed = (text || '').trim();
      if (!trimmed) return;
      const messageId = randomId().slice(0, 12);
      const optimistic = { id: messageId, by: selfColor, text: trimmed };
      setMessages((prev) => [...prev.slice(-199), optimistic]);
      try {
        await postVercelChat({
          gameId,
          playerId: selfId,
          by: selfColor,
          text: trimmed,
          messageId,
        });
      } catch {
        // Next poll will reconcile chat state
      }
    },
    [effectiveSpectator, gameId, selfId, selfColor],
  );

  const duckTargets =
    !effectiveSpectator && view.phase === 'duck' && isMyTurn && !view.result
      ? gameRef.current.legalDuckTargets()
      : [];

  return {
    fen: view.fen,
    orientation,
    playerSide: selfColor,
    currentTurn: view.currentTurn,
    status: view.result ? 'over' : 'player-turn',
    result: view.result,
    history: view.history,
    lastMove: view.lastMove,
    captured: view.captured,
    selectedSquare,
    legalTargets,
    promotionTarget,
    arePiecesDraggable: canMovePiece,
    onPieceDrop,
    onPromotionPieceSelect,
    onSquareClick,
    newGame,
    resign,
    takeBack: () => {},
    flipBoard,
    variant,
    isHost,
    isSpectator: initialIsSpectator,
    inviteRequired,
    inviteKey,
    spectatorCount,
    playersMeta,
    serverAuthoritative: true,
    phase: view.phase,
    duckSquare: view.duckSquare,
    duckTargets,
    decaySquares: view.decaySquares,
    decayLevels: view.decayLevels,
    breakHits: view.breakHits,
    brokenSquares: view.brokenSquares,
    primeEnabled: view.primeEnabled,
    charges: view.charges,
    chargeAllotment: view.chargeAllotment,
    canLiftDuck,
    liftDuck,
    repairTargets,
    repairMode,
    repairSquare,
    toggleRepairMode,
    selfColor,
    resync,
    messages,
    sendChat,
    connection: {
      status: connStatus,
      peerPresent,
      hostPresent: duplicateHostTab,
      synced,
      liveSynced: synced,
      seatTaken,
    },
  };
}
