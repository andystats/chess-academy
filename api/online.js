// Vercel Serverless Function: `/api/online`
// Server-authoritative multiplayer backend powered by Upstash Redis (via Vercel Marketplace / Storage).
// Validates Standard Chess, Duck Chess, and Duck Chess Decay turns directly on the server using the
// shared rules engine (`src/online/rules.js`), so neither player's browser tab has to stay awake as
// the game host and zero `@supabase/supabase-js` database or anonymous-auth plumbing is required.

import { randomUUID } from 'node:crypto';
import { isSquare } from '../src/engine/duck/board.js';
import { VARIANTS, createVariantGame } from '../src/online/rules.js';

const GAME_TTL_SECONDS = 24 * 60 * 60; // 24 hours per active/recent match
const PRESENCE_TTL_SECONDS = 60 * 60; // 1 hour per presence hash
const WAITING_SHELF_LIFE_MS = 60 * 60 * 1000; // open lobby matches display for 1 hour
const PRESENCE_ACTIVE_MS = 18 * 1000; // peers seen within 18s count as live-present
const SEAT_RECLAIM_OFFLINE_MS = 25 * 1000; // allow invite-link tab re-seating if prior tab is gone >25s
const CHAT_MAX_MESSAGES = 200;
const CHAT_MAX_LENGTH = 2000;
const USERNAME_MAX = 20;

const LOBBY_KEY = 'chess:lobby:v1';
const gameKey = (id) => `chess:game:v1:${id}`;
const chatKey = (id) => `chess:chat:v1:${id}`;
const presKey = (id) => `chess:pres:v1:${id}`;

const oppositeColor = (color) => (color === 'white' ? 'black' : 'white');

function sanitizeId(raw, maxLen = 48) {
  if (typeof raw !== 'string') return '';
  const clean = raw.trim().slice(0, maxLen);
  return /^[a-zA-Z0-9_-]+$/.test(clean) ? clean : '';
}

function sanitizeUsername(raw) {
  if (typeof raw !== 'string') return 'Player';
  const trimmed = raw.trim().slice(0, USERNAME_MAX);
  return trimmed || 'Player';
}

function clampDecayNum(val, fallback) {
  const n = Number(val);
  if (!Number.isSafeInteger(n)) return fallback;
  return Math.min(9, Math.max(1, n));
}

function sanitizeVariantOptions(variant, raw) {
  if (variant !== 'duck-decay') return {};
  const defaults = VARIANTS['duck-decay'].defaults;
  const opts = raw && typeof raw === 'object' ? raw : {};
  return {
    decayTurns: clampDecayNum(opts.decayTurns, defaults.decayTurns),
    breakHits: clampDecayNum(opts.breakHits, defaults.breakHits),
    prime: Boolean(opts.prime),
    charges: clampDecayNum(opts.charges, defaults.charges),
  };
}

function parseJson(raw, fallback = null) {
  if (raw == null) return fallback;
  if (typeof raw === 'object') return raw;
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function parseBody(body) {
  return parseJson(body, {}) || {};
}

// --- Redis REST / In-Memory Store Abstraction ---

let storeOverride = null;

export function setOnlineStoreOverride(store) {
  storeOverride = store;
}

/**
 * Lightweight in-memory Redis-compatible store used for unit tests and optional local `vercel dev`
 * testing (`ONLINE_MEMORY_FALLBACK=true`) when Upstash credentials aren't set locally.
 */
export function createMemoryOnlineStore() {
  const strings = new Map();
  const zsets = new Map(); // key -> Map(member -> score)
  const lists = new Map(); // key -> Array<string>
  const hashes = new Map(); // key -> Map(field -> string)

  function execCommand([cmd, ...args]) {
    const upper = String(cmd).toUpperCase();
    switch (upper) {
      case 'GET':
        return strings.get(args[0]) ?? null;
      case 'SET':
        strings.set(args[0], String(args[1]));
        return 'OK';
      case 'DEL':
        strings.delete(args[0]);
        zsets.delete(args[0]);
        lists.delete(args[0]);
        hashes.delete(args[0]);
        return 1;
      case 'EXPIRE':
        return 1;
      case 'ZADD': {
        const [key, score, member] = args;
        if (!zsets.has(key)) zsets.set(key, new Map());
        zsets.get(key).set(String(member), Number(score));
        return 1;
      }
      case 'ZREM': {
        const [key, member] = args;
        return zsets.get(key)?.delete(String(member)) ? 1 : 0;
      }
      case 'ZREMRANGEBYSCORE': {
        const [key, minRaw, maxRaw] = args;
        const z = zsets.get(key);
        if (!z) return 0;
        const min = minRaw === '-inf' ? -Infinity : Number(minRaw);
        const max = maxRaw === '+inf' ? Infinity : Number(maxRaw);
        let removed = 0;
        for (const [member, score] of z.entries()) {
          if (score >= min && score <= max) {
            z.delete(member);
            removed += 1;
          }
        }
        return removed;
      }
      case 'ZRANGEBYSCORE': {
        const [key, minRaw, maxRaw] = args;
        const z = zsets.get(key);
        if (!z) return [];
        const min = minRaw === '-inf' ? -Infinity : Number(minRaw);
        const max = maxRaw === '+inf' ? Infinity : Number(maxRaw);
        return [...z.entries()]
          .filter(([, score]) => score >= min && score <= max)
          .sort((a, b) => a[1] - b[1])
          .map(([member]) => member);
      }
      case 'RPUSH': {
        const [key, value] = args;
        if (!lists.has(key)) lists.set(key, []);
        const list = lists.get(key);
        list.push(String(value));
        return list.length;
      }
      case 'LTRIM': {
        const [key, startRaw, stopRaw] = args;
        const list = lists.get(key);
        if (!list) return 'OK';
        const len = list.length;
        const start = Number(startRaw) < 0 ? Math.max(0, len + Number(startRaw)) : Number(startRaw);
        const stop = Number(stopRaw) < 0 ? len + Number(stopRaw) : Number(stopRaw);
        lists.set(key, list.slice(start, stop + 1));
        return 'OK';
      }
      case 'LRANGE': {
        const [key, startRaw, stopRaw] = args;
        const list = lists.get(key) ?? [];
        const len = list.length;
        const start = Number(startRaw) < 0 ? Math.max(0, len + Number(startRaw)) : Number(startRaw);
        const stop = Number(stopRaw) < 0 ? len + Number(stopRaw) : Number(stopRaw);
        return list.slice(start, stop + 1);
      }
      case 'HSET': {
        const [key, field, value] = args;
        if (!hashes.has(key)) hashes.set(key, new Map());
        hashes.get(key).set(String(field), String(value));
        return 1;
      }
      case 'HGETALL': {
        const [key] = args;
        const h = hashes.get(key);
        if (!h) return [];
        const flat = [];
        for (const [k, v] of h.entries()) {
          flat.push(k, v);
        }
        return flat;
      }
      default:
        throw new Error(`Unsupported command in memory store: ${upper}`);
    }
  }

  return {
    kind: 'memory',
    async pipeline(commands) {
      return commands.map((cmd) => execCommand(cmd));
    },
  };
}

function getRedisCredentials() {
  // Support both Vercel Marketplace naming conventions out of the box:
  // 1. UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN
  // 2. KV_REST_API_URL / KV_REST_API_TOKEN
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    ''
  ).trim();

  return url && token ? { url, token } : null;
}

function getStore() {
  if (storeOverride) return storeOverride;

  const creds = getRedisCredentials();
  if (creds) {
    return {
      kind: 'upstash-redis',
      async pipeline(commands) {
        const response = await fetch(`${creds.url}/pipeline`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${creds.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(commands),
        });
        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`Upstash Redis error (${response.status}): ${errText}`);
        }
        const results = await response.json();
        return results.map((entry) => {
          if (entry?.error) throw new Error(`Redis command failed: ${entry.error}`);
          return entry?.result ?? null;
        });
      },
    };
  }

  if (process.env.ONLINE_MEMORY_FALLBACK === 'true') {
    if (!globalThis.__CHESS_ACADEMY_MEMORY_STORE) {
      globalThis.__CHESS_ACADEMY_MEMORY_STORE = createMemoryOnlineStore();
    }
    return globalThis.__CHESS_ACADEMY_MEMORY_STORE;
  }

  return null;
}

function parsePresenceHash(rawHash, now) {
  const entries = new Map();
  if (Array.isArray(rawHash)) {
    for (let i = 0; i < rawHash.length; i += 2) {
      const key = rawHash[i];
      const meta = parseJson(rawHash[i + 1], null);
      if (key && meta) entries.set(key, meta);
    }
  } else if (rawHash && typeof rawHash === 'object') {
    for (const [key, val] of Object.entries(rawHash)) {
      const meta = parseJson(val, null);
      if (key && meta) entries.set(key, meta);
    }
  }

  const activePlayerIds = [];
  const hostActiveIds = [];
  let spectatorCount = 0;
  for (const [pid, meta] of entries.entries()) {
    if (now - (Number(meta.seenAt) || 0) <= PRESENCE_ACTIVE_MS) {
      if (meta.isSpectator) {
        spectatorCount += 1;
      } else {
        activePlayerIds.push(pid);
        if (meta.isHost) hostActiveIds.push(pid);
      }
    }
  }
  return { entries, activePlayerIds, hostActiveIds, spectatorCount };
}

function publicLobbyGameView(game) {
  if (!game) return null;
  const rest = { ...game };
  delete rest.inviteKey;
  return rest;
}

/**
 * Validate and apply a player's atomic turn (`pieceMove`, `duckSquare`, or `prime` lift/repair)
 * on the server's authoritative game record. Returns `{ applied: boolean, error?: string }`.
 */
function applyServerTurn(game, playerId, intent, presenceEntries, now) {
  if (game.result || game.status === 'completed') {
    return { applied: false, reason: 'Game is already over.' };
  }
  if (!intent || typeof intent !== 'object') {
    return { applied: false, reason: 'Invalid move payload.' };
  }

  const prime = intent.prime ?? null;
  const isRepair = prime?.action === 'repair';
  if (!isRepair && !intent.pieceMove) {
    return { applied: false, reason: 'Missing pieceMove.' };
  }
  if (intent.pieceMove != null) {
    const { from, to, promotion } = intent.pieceMove;
    if (!isSquare(from) || !isSquare(to)) {
      return { applied: false, reason: 'Invalid move squares.' };
    }
    if (promotion != null && !['q', 'r', 'b', 'n'].includes(promotion)) {
      return { applied: false, reason: 'Invalid promotion piece.' };
    }
  }
  if (intent.duckSquare != null && !isSquare(intent.duckSquare)) {
    return { applied: false, reason: 'Invalid duck square.' };
  }
  if (prime != null) {
    if (typeof prime !== 'object') return { applied: false, reason: 'Invalid prime payload.' };
    if (prime.action === 'repair') {
      if (!isSquare(prime.square)) return { applied: false, reason: 'Invalid repair square.' };
    } else if (prime.action !== 'lift') {
      return { applied: false, reason: 'Unknown prime action.' };
    }
  }

  const instance = createVariantGame(game.variant, game.state);
  const turnColor = instance.turnColor();
  const players = { white: game.players?.white ?? null, black: game.players?.black ?? null };

  // Seat claim / invite-link re-seat logic (mirrors useOnlineGame.js, enforced server-side)
  const currentClaimant = players[turnColor];
  if (currentClaimant == null) {
    if (turnColor !== game.host_color && playerId !== game.host_id) {
      if (game.noPublicJoin && game.inviteKey && intent.inviteKey !== game.inviteKey) {
        return { applied: false, reason: 'This match is invite-only.' };
      }
      players[turnColor] = playerId;
      game.joiner_id = game.joiner_id || playerId;
    }
  } else if (currentClaimant !== playerId && turnColor !== game.host_color && playerId !== game.host_id) {
    if (game.noPublicJoin && game.inviteKey && intent.inviteKey !== game.inviteKey) {
      return { applied: false, reason: 'This match is invite-only.' };
    }
    const prevMeta = presenceEntries.get(currentClaimant);
    const prevOffline = !prevMeta || now - (Number(prevMeta.seenAt) || 0) > SEAT_RECLAIM_OFFLINE_MS;
    if (prevOffline) {
      players[turnColor] = playerId;
      game.joiner_id = playerId;
    }
  }

  if (players[turnColor] !== playerId) {
    return { applied: false, reason: 'Not your seat or turn.' };
  }

  // Probe the full atomic turn on a clone first so a half-turn can never corrupt state
  const probe = createVariantGame(game.variant, game.state);
  if (isRepair) {
    if (!probe.repairSquare(prime.square).ok) {
      return { applied: false, reason: 'Illegal Duck Prime repair.' };
    }
    instance.repairSquare(prime.square);
  } else {
    if (!probe.movePiece(intent.pieceMove).ok) {
      return { applied: false, reason: 'Illegal piece move.' };
    }
    if (prime?.action === 'lift') {
      if (probe.phase() === 'duck' && !probe.result() && !probe.liftDuck().ok) {
        return { applied: false, reason: 'Illegal Duck Prime lift.' };
      }
      instance.movePiece(intent.pieceMove);
      if (instance.phase() === 'duck' && !instance.result()) instance.liftDuck();
    } else {
      if (probe.phase() === 'duck' && !probe.result()) {
        if (!intent.duckSquare || !probe.placeDuck(intent.duckSquare).ok) {
          return { applied: false, reason: 'Illegal or missing duck placement.' };
        }
      }
      instance.movePiece(intent.pieceMove);
      if (instance.phase() === 'duck' && !instance.result()) {
        instance.placeDuck(intent.duckSquare);
      }
    }
  }

  const engineResult = instance.result();
  game.players = players;
  game.state = instance.serialize();
  game.seq = (Number(game.seq) || 1) + 1;
  game.updated_at = new Date(now).toISOString();
  if (engineResult) {
    game.result = engineResult;
    game.status = 'completed';
  } else if (game.status === 'waiting' && game.joiner_id) {
    game.status = 'active';
  }

  return { applied: true };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const store = getStore();
  if (!store) {
    return res.status(200).json({
      ok: true,
      configured: false,
      backend: 'vercel-redis',
      games: [],
    });
  }

  const now = Date.now();

  try {
    // --- GET: Lobby listing or Live Game State + Presence Poll ---
    if (req.method === 'GET') {
      const urlObj = new URL(req.url || '/api/online', 'http://localhost');
      const action = urlObj.searchParams.get('action') || 'lobby';

      if (action === 'lobby') {
        const minScore = now - WAITING_SHELF_LIFE_MS;
        const [, ids] = await store.pipeline([
          ['ZREMRANGEBYSCORE', LOBBY_KEY, '-inf', minScore - 1],
          ['ZRANGEBYSCORE', LOBBY_KEY, minScore, '+inf'],
        ]);

        const lobbyIds = Array.isArray(ids) ? [...ids].reverse().slice(0, 30) : [];
        if (lobbyIds.length === 0) {
          return res.status(200).json({
            ok: true,
            configured: true,
            backend: store.kind,
            games: [],
          });
        }

        const rawGames = await store.pipeline(lobbyIds.map((id) => ['GET', gameKey(id)]));
        const games = [];
        const staleIds = [];

        for (let i = 0; i < lobbyIds.length; i += 1) {
          const parsed = parseJson(rawGames[i], null);
          const visibleInRoom =
            parsed &&
            parsed.allowSpectators !== false &&
            (parsed.status === 'waiting' || parsed.status === 'active') &&
            !parsed.result;
          if (visibleInRoom) {
            games.push(publicLobbyGameView(parsed));
          } else {
            staleIds.push(lobbyIds[i]);
          }
        }

        if (staleIds.length > 0) {
          await store.pipeline(staleIds.map((id) => ['ZREM', LOBBY_KEY, id]));
        }

        return res.status(200).json({
          ok: true,
          configured: true,
          backend: store.kind,
          games,
        });
      }

      if (action === 'state') {
        const id = sanitizeId(urlObj.searchParams.get('gameId'));
        const playerId = sanitizeId(urlObj.searchParams.get('playerId'));
        const isHostParam = urlObj.searchParams.get('isHost') === '1';
        const isSpectatorParam = urlObj.searchParams.get('watch') === '1';
        if (!id) {
          return res.status(400).json({ ok: false, error: 'Invalid gameId.' });
        }

        const commands = [
          ['GET', gameKey(id)],
          ['LRANGE', chatKey(id), 0, -1],
        ];
        if (playerId) {
          commands.push(
            [
              'HSET',
              presKey(id),
              playerId,
              JSON.stringify({
                isHost: isSpectatorParam ? false : isHostParam,
                isSpectator: isSpectatorParam,
                seenAt: now,
              }),
            ],
            ['EXPIRE', presKey(id), PRESENCE_TTL_SECONDS],
          );
        }
        commands.push(['HGETALL', presKey(id)]);

        const results = await store.pipeline(commands);
        const rawGame = results[0];
        const rawChat = results[1];
        const rawPres = results[results.length - 1];

        const game = parseJson(rawGame, null);
        if (!game) {
          return res.status(200).json({
            ok: true,
            configured: true,
            found: false,
          });
        }

        if (isSpectatorParam && game.allowSpectators === false && game.host_id !== playerId && game.joiner_id !== playerId) {
          return res.status(403).json({
            ok: false,
            error: 'This match is private and does not allow spectators.',
          });
        }

        const chat = Array.isArray(rawChat)
          ? rawChat.map((item) => parseJson(item, null)).filter(Boolean)
          : [];
        const { activePlayerIds, hostActiveIds, spectatorCount } = parsePresenceHash(rawPres, now);

        return res.status(200).json({
          ok: true,
          configured: true,
          found: true,
          game: publicLobbyGameView(game),
          chat,
          activePlayerIds,
          hostActiveIds,
          spectatorCount,
        });
      }

      return res.status(400).json({ ok: false, error: 'Unknown GET action.' });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ ok: false, error: 'Method not allowed.' });
    }

    // --- POST: Create, Join, Cancel, Move, Resign, New Game, Chat ---
    const body = parseBody(req.body);
    const action = body.action;

    if (action === 'create') {
      const playerId = sanitizeId(body.playerId);
      if (!playerId) return res.status(400).json({ ok: false, error: 'Missing playerId.' });

      const variant = Object.hasOwn(VARIANTS, body.variant) ? body.variant : null;
      if (!variant) return res.status(400).json({ ok: false, error: 'Invalid variant.' });

      const hostColor = body.hostColor === 'black' ? 'black' : 'white';
      const variantOptions = sanitizeVariantOptions(variant, body.variantOptions);
      const username = sanitizeUsername(body.username);
      const id = sanitizeId(body.gameId, 36) || randomUUID().replace(/-/g, '').slice(0, 16);
      const noPublicJoin = Boolean(body.noPublicJoin);
      const allowSpectators = body.allowSpectators !== false && body.listed !== false;
      const inviteKey = noPublicJoin ? randomUUID().replace(/-/g, '').slice(0, 12) : null;
      const initialState = createVariantGame(variant, undefined, variantOptions).serialize();

      const game = {
        id,
        variant,
        variantOptions,
        host_id: playerId,
        host: { username },
        joiner_id: null,
        joiner: null,
        host_color: hostColor,
        status: 'waiting',
        noPublicJoin,
        allowSpectators,
        inviteKey,
        epoch: now,
        seq: 1,
        players: {
          [hostColor]: playerId,
          [oppositeColor(hostColor)]: null,
        },
        state: initialState,
        result: null,
        created_at: new Date(now).toISOString(),
        updated_at: new Date(now).toISOString(),
      };

      const commands = [
        ['SET', gameKey(id), JSON.stringify(game), 'EX', GAME_TTL_SECONDS],
        ['HSET', presKey(id), playerId, JSON.stringify({ isHost: true, isSpectator: false, seenAt: now })],
        ['EXPIRE', presKey(id), PRESENCE_TTL_SECONDS],
      ];
      if (allowSpectators) {
        commands.push(['ZADD', LOBBY_KEY, now, id]);
      }
      await store.pipeline(commands);

      // Return full `game` (including `inviteKey`) to the host who created it so they can share the invite link
      return res.status(200).json({ ok: true, configured: true, game });
    }

    const id = sanitizeId(body.gameId);
    const playerId = sanitizeId(body.playerId);
    if (!id || !playerId) {
      return res.status(400).json({ ok: false, error: 'Missing gameId or playerId.' });
    }

    if (action === 'chat') {
      const text = typeof body.text === 'string' ? body.text.trim().slice(0, CHAT_MAX_LENGTH) : '';
      const by = body.by === 'black' ? 'black' : 'white';
      if (!text) return res.status(400).json({ ok: false, error: 'Empty chat message.' });

      const message = {
        id: sanitizeId(body.messageId, 36) || randomUUID().slice(0, 12),
        by,
        text,
        ts: now,
      };
      await store.pipeline([
        ['RPUSH', chatKey(id), JSON.stringify(message)],
        ['LTRIM', chatKey(id), -CHAT_MAX_MESSAGES, -1],
        ['EXPIRE', chatKey(id), GAME_TTL_SECONDS],
      ]);
      return res.status(200).json({ ok: true, message });
    }

    // Load authoritative game + presence for state-mutating actions
    const [rawGame, rawPres] = await store.pipeline([
      ['GET', gameKey(id)],
      ['HGETALL', presKey(id)],
    ]);
    const game = parseJson(rawGame, null);
    if (!game) {
      return res.status(404).json({ ok: false, error: 'Match not found or expired.' });
    }
    const { entries: presenceEntries } = parsePresenceHash(rawPres, now);

    if (action === 'join') {
      const username = sanitizeUsername(body.username);
      const providedInviteKey = typeof body.inviteKey === 'string' ? body.inviteKey.trim() : '';

      if (game.host_id === playerId) {
        await store.pipeline([
          ['HSET', presKey(id), playerId, JSON.stringify({ isHost: true, isSpectator: false, seenAt: now })],
          ['EXPIRE', presKey(id), PRESENCE_TTL_SECONDS],
        ]);
        return res.status(200).json({ ok: true, role: 'host', seatTaken: false, game });
      }

      const joinerColor = oppositeColor(game.host_color);
      const currentJoiner = game.players?.[joinerColor] ?? game.joiner_id ?? null;

      // Enforce invite-only opt-out when a stranger without the invite key tries to claim the seat
      if (
        game.noPublicJoin &&
        game.inviteKey &&
        currentJoiner !== playerId &&
        providedInviteKey !== game.inviteKey
      ) {
        if (game.allowSpectators !== false) {
          await store.pipeline([
            ['HSET', presKey(id), playerId, JSON.stringify({ isHost: false, isSpectator: true, seenAt: now })],
            ['EXPIRE', presKey(id), PRESENCE_TTL_SECONDS],
          ]);
          return res.status(200).json({
            ok: false,
            role: 'spectator',
            seatTaken: true,
            inviteRequired: true,
            game: publicLobbyGameView(game),
          });
        }
        return res.status(403).json({
          ok: false,
          inviteRequired: true,
          error: 'This match is invite-only — ask the host for their invite link.',
        });
      }

      let seatTaken = false;

      if (!currentJoiner) {
        game.joiner_id = playerId;
        game.joiner = { username };
        game.players = { ...game.players, [joinerColor]: playerId };
        if (game.status === 'waiting') game.status = 'active';
        game.updated_at = new Date(now).toISOString();
      } else if (currentJoiner !== playerId) {
        const prevMeta = presenceEntries.get(currentJoiner);
        const prevOffline = !prevMeta || now - (Number(prevMeta.seenAt) || 0) > SEAT_RECLAIM_OFFLINE_MS;
        if (prevOffline && (!game.noPublicJoin || providedInviteKey === game.inviteKey)) {
          game.joiner_id = playerId;
          game.joiner = { username };
          game.players = { ...game.players, [joinerColor]: playerId };
          game.updated_at = new Date(now).toISOString();
        } else {
          seatTaken = true;
        }
      }

      const commands = [
        [
          'HSET',
          presKey(id),
          playerId,
          JSON.stringify({ isHost: false, isSpectator: seatTaken, seenAt: now }),
        ],
        ['EXPIRE', presKey(id), PRESENCE_TTL_SECONDS],
      ];
      if (!seatTaken) {
        commands.push(['SET', gameKey(id), JSON.stringify(game), 'EX', GAME_TTL_SECONDS]);
        if (game.allowSpectators !== false) {
          // Keep active ongoing games in the room index so visitors can watch them live!
          commands.push(['ZADD', LOBBY_KEY, now, id]);
        }
      }
      await store.pipeline(commands);

      return res.status(200).json({
        ok: !seatTaken,
        role: seatTaken ? 'spectator' : 'joiner',
        seatTaken,
        game: publicLobbyGameView(game),
      });
    }

    if (action === 'cancel') {
      if (game.host_id !== playerId) {
        return res.status(403).json({ ok: false, error: 'Only the host can cancel this match.' });
      }
      game.status = 'completed';
      game.updated_at = new Date(now).toISOString();
      await store.pipeline([
        ['SET', gameKey(id), JSON.stringify(game), 'EX', 3600],
        ['ZREM', LOBBY_KEY, id],
      ]);
      return res.status(200).json({ ok: true, game });
    }

    if (action === 'move') {
      const outcome = applyServerTurn(game, playerId, body.intent, presenceEntries, now);
      const commands = [
        [
          'HSET',
          presKey(id),
          playerId,
          JSON.stringify({ isHost: game.host_id === playerId, isSpectator: false, seenAt: now }),
        ],
        ['EXPIRE', presKey(id), PRESENCE_TTL_SECONDS],
      ];
      if (outcome.applied) {
        commands.push(['SET', gameKey(id), JSON.stringify(game), 'EX', GAME_TTL_SECONDS]);
        if (game.status === 'completed' || game.result) {
          commands.push(['ZREM', LOBBY_KEY, id]);
        } else if (game.allowSpectators !== false) {
          commands.push(['ZADD', LOBBY_KEY, now, id]);
        }
      }
      await store.pipeline(commands);
      return res.status(200).json({
        ok: true,
        applied: outcome.applied,
        reason: outcome.reason ?? null,
        game: publicLobbyGameView(game),
      });
    }

    if (action === 'resign') {
      if (game.result || game.status === 'completed') {
        return res.status(200).json({ ok: true, game });
      }
      const seatColor = ['white', 'black'].find((c) => game.players?.[c] === playerId);
      if (!seatColor) {
        return res.status(403).json({ ok: false, error: 'Only seated players can resign.' });
      }
      game.result = { winner: oppositeColor(seatColor), reason: 'Resigned' };
      game.status = 'completed';
      game.seq = (Number(game.seq) || 1) + 1;
      game.updated_at = new Date(now).toISOString();

      await store.pipeline([
        ['SET', gameKey(id), JSON.stringify(game), 'EX', GAME_TTL_SECONDS],
        ['ZREM', LOBBY_KEY, id],
      ]);
      return res.status(200).json({ ok: true, game });
    }

    if (action === 'new-game') {
      if (game.host_id !== playerId) {
        return res.status(403).json({ ok: false, error: 'Only the host can start a new game.' });
      }
      const fresh = createVariantGame(game.variant, undefined, game.variantOptions);
      game.state = fresh.serialize();
      game.epoch = Math.max(now, (Number(game.epoch) || 0) + 1);
      game.seq = 1;
      game.result = null;
      game.status = game.joiner_id ? 'active' : 'waiting';
      game.updated_at = new Date(now).toISOString();

      const commands = [['SET', gameKey(id), JSON.stringify(game), 'EX', GAME_TTL_SECONDS]];
      if (game.allowSpectators !== false) {
        commands.push(['ZADD', LOBBY_KEY, now, id]);
      }
      await store.pipeline(commands);
      return res.status(200).json({ ok: true, game: publicLobbyGameView(game) });
    }

    return res.status(400).json({ ok: false, error: 'Unknown POST action.' });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
}
